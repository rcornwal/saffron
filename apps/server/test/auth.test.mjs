import 'reflect-metadata';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ConfigService } from '@nestjs/config';
import { NestFactory, APP_GUARD } from '@nestjs/core';
import { betterAuth } from 'better-auth/minimal';
import { memoryAdapter } from 'better-auth/adapters/memory';
import { makeSignature } from 'better-auth/crypto';
import { generateKeyPairSync } from 'node:crypto';
import { importSPKI, jwtVerify } from 'jose';
import { authOptions } from '../dist/auth/auth-options.js';
import { authSettings } from '../dist/auth/auth-settings.js';
import { AuthController } from '../dist/auth/auth.controller.js';
import { AuthService } from '../dist/auth/auth.service.js';
import { SessionGuard } from '../dist/auth/session.guard.js';
import { HealthController } from '../dist/health/health.controller.js';
import { configureApp } from '../dist/configure-app.js';

const secret = 'test-only-secret-32-characters-minimum-unique';
const webOrigin = 'http://localhost:8081';
const config = {
  MONGODB_URI: 'mongodb://unused/test',
  BETTER_AUTH_SECRET: secret,
  BETTER_AUTH_URL: 'http://localhost:3000',
  WEB_ORIGIN: webOrigin,
  CORS_ORIGINS: webOrigin,
  GOOGLE_CLIENT_ID: 'test-client',
  GOOGLE_CLIENT_SECRET: 'test-secret',
};

async function fixture(t, enabled = true) {
  const settings = authSettings(config);
  const auth = betterAuth({
    ...authOptions(settings),
    database: memoryAdapter({
      auth_user: [],
      auth_session: [],
      auth_account: [],
      auth_verification: [],
      auth_rate_limit: [],
    }),
  });
  const service = new AuthService(new ConfigService(config));
  if (enabled) service.instance = auth;
  const app = await NestFactory.create(
    {
      module: class TestApp {},
      controllers: [AuthController, HealthController],
      providers: [
        { provide: ConfigService, useValue: new ConfigService(config) },
        { provide: AuthService, useValue: service },
        { provide: APP_GUARD, useClass: SessionGuard },
      ],
    },
    { logger: false, bodyParser: false },
  );
  configureApp(app);
  // This fixture uses only the in-memory adapter, never the configured real DB.
  await app.listen(0, '127.0.0.1');
  t.after(() => app.close());
  return { app, auth, base: await app.getUrl() };
}

async function sessionCookie(auth, expiresAt) {
  const context = await auth.$context;
  const user = await context.internalAdapter.createUser({
    name: 'Saffron Tester',
    email: 'tester@example.com',
    emailVerified: true,
  });
  const session = await context.internalAdapter.createSession(
    user.id,
    false,
    expiresAt ? { expiresAt } : undefined,
    true,
  );
  const signature = await makeSignature(session.token, secret);
  return {
    cookie: `saffron.session_token=${encodeURIComponent(`${session.token}.${signature}`)}`,
    user,
  };
}

test('anonymous access is rejected while health and provider configuration stay public', async (t) => {
  const { base } = await fixture(t);
  assert.equal((await fetch(`${base}/api/me`)).status, 401);
  assert.equal((await fetch(`${base}/api/health`)).status, 200);
  const response = await fetch(`${base}/api/auth-config`, { headers: { Origin: webOrigin } });
  assert.deepEqual(await response.json(), { providers: { google: true, apple: false } });
  assert.equal(response.headers.get('access-control-allow-origin'), webOrigin);
  assert.equal(response.headers.get('access-control-allow-credentials'), 'true');
});

test('valid sessions authorize a safe profile response; sign-out revokes the session', async (t) => {
  const { base, auth } = await fixture(t);
  const { cookie, user } = await sessionCookie(auth);
  const response = await fetch(`${base}/api/me`, { headers: { Cookie: cookie } });
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('cache-control'), 'no-store');
  assert.deepEqual(await response.json(), {
    user: { id: user.id, name: user.name, email: user.email, emailVerified: true },
  });
  const signout = await fetch(`${base}/api/auth/sign-out`, {
    method: 'POST',
    headers: { Cookie: cookie, Origin: webOrigin, 'Content-Type': 'application/json' },
    body: '{}',
  });
  assert.equal(signout.status, 200);
  assert.match(signout.headers.get('set-cookie'), /saffron.session_token=/);
  assert.equal((await fetch(`${base}/api/me`, { headers: { Cookie: cookie } })).status, 401);
});

test('forged and expired sessions cannot authorize API access', async (t) => {
  const { base, auth } = await fixture(t);
  const { cookie } = await sessionCookie(auth, new Date(Date.now() - 60000));
  assert.equal((await fetch(`${base}/api/me`, { headers: { Cookie: cookie } })).status, 401);
  assert.equal(
    (await fetch(`${base}/api/me`, { headers: { Cookie: 'saffron.session_token=forged' } })).status,
    401,
  );
});

test('OAuth starts with a state and rejects untrusted origins and callback URLs', async (t) => {
  const { base } = await fixture(t);
  const signIn = (origin, callbackURL) =>
    fetch(`${base}/api/auth/sign-in/social`, {
      method: 'POST',
      headers: { Origin: origin, 'Content-Type': 'application/json' },
      body: JSON.stringify({ provider: 'google', callbackURL, disableRedirect: true }),
    });
  const response = await signIn(webOrigin, `${webOrigin}/home`);
  assert.equal(response.status, 200);
  const { url } = await response.json();
  const oauth = new URL(url);
  assert.equal(oauth.origin, 'https://accounts.google.com');
  assert.ok(oauth.searchParams.get('state'));
  assert.equal(
    oauth.searchParams.get('redirect_uri'),
    'http://localhost:3000/api/auth/callback/google',
  );
  assert.notEqual((await signIn('https://untrusted.example', `${webOrigin}/home`)).status, 200);
  assert.notEqual((await signIn(webOrigin, 'https://untrusted.example/home')).status, 200);
  assert.notEqual(
    (
      await fetch(`${base}/api/auth/callback/google?code=forged&state=forged`, {
        redirect: 'manual',
      })
    ).status,
    200,
  );
});

test('disabled auth exposes no providers and leaves private endpoints locked', async (t) => {
  const { base } = await fixture(t, false);
  assert.deepEqual(await (await fetch(`${base}/api/auth-config`)).json(), {
    providers: { google: false, apple: false },
  });
  assert.equal(await (await fetch(`${base}/api/auth/get-session`)).json(), null);
  assert.equal((await fetch(`${base}/api/me`)).status, 401);
  assert.equal((await fetch(`${base}/api/auth/sign-in/social`, { method: 'POST' })).status, 503);
});

test('Apple client secrets are signed with the configured key and use short expiries', async () => {
  const { privateKey, publicKey } = generateKeyPairSync('ec', {
    namedCurve: 'P-256',
    privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
    publicKeyEncoding: { type: 'spki', format: 'pem' },
  });
  const options = authOptions(
    authSettings({
      ...config,
      BETTER_AUTH_URL: 'https://api.example.com',
      APPLE_CLIENT_ID: 'com.example.saffron.web',
      APPLE_TEAM_ID: 'TESTTEAM',
      APPLE_KEY_ID: 'TESTKEY',
      APPLE_PRIVATE_KEY: privateKey,
    }),
  );
  const provider = await options.socialProviders.apple();
  const { payload, protectedHeader } = await jwtVerify(
    provider.clientSecret,
    await importSPKI(publicKey, 'ES256'),
    {
      issuer: 'TESTTEAM',
      audience: 'https://appleid.apple.com',
      subject: 'com.example.saffron.web',
    },
  );
  assert.equal(protectedHeader.kid, 'TESTKEY');
  assert.ok(payload.exp - payload.iat <= 3600);
  assert.equal(options.advanced.cookies.state.attributes.sameSite, 'none');
  assert.equal(options.advanced.cookies.state.attributes.secure, true);
  assert.equal(options.advanced.cookies.session_token, undefined);
});
