import { test } from 'node:test';
import assert from 'node:assert/strict';
import { basename } from 'node:path';
import { validateEnvironment, envFiles } from '../src/config/environment';

test('development runs without a database and normalizes port', () => {
  const env = validateEnvironment({ PORT: '3001' });
  assert.equal(env.PORT, 3001);
  assert.equal(env.MONGODB_URI, '');
});
test('production requires database and explicit CORS', () => {
  assert.throws(() => validateEnvironment({ NODE_ENV: 'production' }), /MONGODB_URI/);
  assert.throws(
    () =>
      validateEnvironment({ NODE_ENV: 'production', MONGODB_URI: 'mongodb://localhost/saffron' }),
    /CORS_ORIGINS/,
  );
});
test('rejects invalid connection configuration', () => {
  for (const PORT of ['bad', 0, 65536]) assert.throws(() => validateEnvironment({ PORT }), /PORT/);
  assert.throws(() => validateEnvironment({ MONGODB_URI: 'https://example.com' }), /MONGODB_URI/);
  assert.throws(() => validateEnvironment({ CORS_ORIGINS: '*' }));
});
test('selects root local and production env files separately', () => {
  assert.equal(basename(envFiles('development')[0]!), 'env.local');
  assert.equal(basename(envFiles('production')[0]!), 'env.production');
});
