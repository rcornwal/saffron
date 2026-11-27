import { test } from 'node:test';
import assert from 'node:assert/strict';
import { authSettings } from '../src/auth/auth-settings';

const configured = {
  MONGODB_URI: 'mongodb://localhost/saffron',
  BETTER_AUTH_SECRET: 'local-test-only-secret-with-32-characters-minimum',
  GOOGLE_CLIENT_ID: 'test-google-id',
  GOOGLE_CLIENT_SECRET: 'test-google-secret',
};

test('unconfigured development keeps both providers unavailable', () => {
  const settings = authSettings({});
  assert.equal(settings.google, undefined);
  assert.equal(settings.apple, undefined);
});
test('Google requires complete credentials, a database, and a strong session secret', () => {
  assert.throws(() => authSettings({ GOOGLE_CLIENT_ID: 'only-id' }), /Configure all/);
  assert.throws(() => authSettings({ ...configured, BETTER_AUTH_SECRET: '' }), /SECRET/);
  assert.throws(() => authSettings({ ...configured, BETTER_AUTH_SECRET: 'short' }), /32/);
  assert.throws(() => authSettings({ ...configured, MONGODB_URI: '' }), /MONGODB_URI/);
  assert.equal(authSettings(configured).google?.clientId, 'test-google-id');
});
test('production requires HTTPS URLs and a configured provider', () => {
  assert.throws(() => authSettings({ ...configured, NODE_ENV: 'production' }), /HTTPS/);
  assert.throws(
    () => authSettings({ ...configured, WEB_ORIGIN: 'https://app.example.com/path' }),
    /origin/,
  );
  assert.equal(
    authSettings({
      ...configured,
      NODE_ENV: 'production',
      BETTER_AUTH_URL: 'https://api.example.com',
      WEB_ORIGIN: 'https://app.example.com',
    }).baseURL,
    'https://api.example.com',
  );
});
test('Apple requires an HTTPS callback domain and expands escaped PEM newlines', () => {
  const apple = {
    ...configured,
    APPLE_CLIENT_ID: 'service.id',
    APPLE_TEAM_ID: 'team',
    APPLE_KEY_ID: 'key',
    APPLE_PRIVATE_KEY: 'line1\\nline2',
  };
  assert.throws(() => authSettings(apple), /real domain/);
  assert.equal(
    authSettings({ ...apple, BETTER_AUTH_URL: 'https://auth.example.com' }).apple?.privateKey,
    'line1\nline2',
  );
});
