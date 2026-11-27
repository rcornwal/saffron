export function authSettings(env: Record<string, unknown>) {
  const read = (key: string) => (typeof env[key] === 'string' ? env[key].trim() : '');
  const production = read('NODE_ENV') === 'production';
  const origin = (key: string, fallback: string) => {
    const value = read(key) || fallback;
    const url = new URL(value);
    if (
      !['http:', 'https:'].includes(url.protocol) ||
      value !== url.origin ||
      url.username ||
      url.password
    ) {
      throw new Error(`${key} must be an HTTP origin without a path`);
    }
    if (production && url.protocol !== 'https:')
      throw new Error(`${key} must use HTTPS in production`);
    return value;
  };
  const baseURL = origin('BETTER_AUTH_URL', `http://localhost:${read('PORT') || '3000'}`);
  const webOrigin = origin('WEB_ORIGIN', 'http://localhost:8081');
  const secret = read('BETTER_AUTH_SECRET');
  if (secret && secret.length < 32)
    throw new Error('BETTER_AUTH_SECRET must be at least 32 characters');
  function configured(keys: string[]) {
    const values = keys.map(read);
    if (values.some(Boolean) && !values.every(Boolean))
      throw new Error(`Configure all of: ${keys.join(', ')}`);
    return values.every(Boolean);
  }
  const google = configured(['GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET']);
  const apple = configured([
    'APPLE_CLIENT_ID',
    'APPLE_TEAM_ID',
    'APPLE_KEY_ID',
    'APPLE_PRIVATE_KEY',
  ]);
  if ((google || apple || production) && !secret)
    throw new Error('BETTER_AUTH_SECRET is required for authentication');
  if ((google || apple) && !read('MONGODB_URI'))
    throw new Error('MONGODB_URI is required for authentication');
  if (production && !(google || apple))
    throw new Error('Configure at least one sign-in provider in production');
  if (
    apple &&
    (new URL(baseURL).protocol !== 'https:' ||
      ['localhost', '127.0.0.1', '[::1]'].includes(new URL(baseURL).hostname))
  ) {
    throw new Error('Apple sign-in requires an HTTPS BETTER_AUTH_URL on a real domain');
  }
  return {
    baseURL,
    webOrigin,
    secret,
    google: google
      ? { clientId: read('GOOGLE_CLIENT_ID'), clientSecret: read('GOOGLE_CLIENT_SECRET') }
      : undefined,
    apple: apple
      ? {
          clientId: read('APPLE_CLIENT_ID'),
          teamId: read('APPLE_TEAM_ID'),
          keyId: read('APPLE_KEY_ID'),
          privateKey: read('APPLE_PRIVATE_KEY').replace(/\\n/g, '\n'),
        }
      : undefined,
  };
}
export type AuthSettings = ReturnType<typeof authSettings>;
