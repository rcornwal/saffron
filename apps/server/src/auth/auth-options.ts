import type { BetterAuthOptions } from 'better-auth';
import { importPKCS8, SignJWT } from 'jose';
import type { AuthSettings } from './auth-settings.js';

export function authOptions(settings: AuthSettings): BetterAuthOptions {
  return {
    appName: 'Saffron',
    baseURL: settings.baseURL,
    basePath: '/api/auth',
    secret: settings.secret,
    trustedOrigins: [settings.webOrigin, ...(settings.apple ? ['https://appleid.apple.com'] : [])],
    emailAndPassword: { enabled: false },
    socialProviders: {
      ...(settings.google
        ? { google: { ...settings.google, prompt: 'select_account' as const } }
        : {}),
      ...(settings.apple
        ? {
            apple: async () => {
              const apple = settings.apple!;
              const key = await importPKCS8(apple.privateKey, 'ES256');
              const clientSecret = await new SignJWT({})
                .setProtectedHeader({ alg: 'ES256', kid: apple.keyId })
                .setIssuer(apple.teamId)
                .setSubject(apple.clientId)
                .setAudience('https://appleid.apple.com')
                .setIssuedAt()
                .setExpirationTime('1h')
                .sign(key);
              return { clientId: apple.clientId, clientSecret };
            },
          }
        : {}),
    },
    user: { modelName: 'auth_user' },
    account: {
      modelName: 'auth_account',
      accountLinking: { enabled: false },
      encryptOAuthTokens: true,
    },
    session: {
      modelName: 'auth_session',
      expiresIn: 60 * 60 * 24 * 7,
      updateAge: 60 * 60 * 24,
      cookieCache: { enabled: false },
    },
    verification: { modelName: 'auth_verification' },
    rateLimit: { enabled: true, storage: 'database', modelName: 'auth_rate_limit' },
    advanced: {
      cookiePrefix: 'saffron',
      disableOriginCheck: false,
      disableCSRFCheck: false,
      // Apple's form_post callback is cross-site; only its short-lived state
      // cookie needs SameSite=None. Session cookies retain the default Lax.
      ...(settings.apple
        ? { cookies: { state: { attributes: { sameSite: 'none' as const, secure: true } } } }
        : {}),
      ipAddress: { ipAddressHeaders: ['x-saffron-client-ip'] },
    },
  };
}
