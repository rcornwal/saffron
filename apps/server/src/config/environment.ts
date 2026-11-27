import { resolve } from 'node:path';

export function envFiles(environment = process.env.NODE_ENV): string[] {
  const root = resolve(import.meta.dirname, '../../..', '..');
  return [
    resolve(root, environment === 'production' ? 'env.production' : 'env.local'),
    resolve(root, environment === 'production' ? '.env.production' : '.env.local'),
  ];
}

export function validateEnvironment(config: Record<string, unknown>) {
  const environment = String(config.NODE_ENV ?? 'development');
  if (!['development', 'test', 'production'].includes(environment))
    throw new Error('Invalid NODE_ENV');
  const port = Number(config.PORT ?? 3000);
  if (!Number.isInteger(port) || port < 1 || port > 65535)
    throw new Error('PORT must be between 1 and 65535');
  const uri = typeof config.MONGODB_URI === 'string' ? config.MONGODB_URI.trim() : '';
  if (uri && !/^mongodb(?:\+srv)?:\/\//.test(uri))
    throw new Error('MONGODB_URI must use mongodb:// or mongodb+srv://');
  if (environment === 'production' && !uri)
    throw new Error('MONGODB_URI is required in production');
  const origins = String(
    config.CORS_ORIGINS ??
      (environment === 'production' ? '' : 'http://localhost:8081,http://127.0.0.1:8081'),
  );
  if (environment === 'production' && !origins.trim())
    throw new Error('CORS_ORIGINS is required in production');
  for (const origin of origins
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean)) {
    const url = new URL(origin);
    if (!['http:', 'https:'].includes(url.protocol) || url.origin !== origin)
      throw new Error('CORS_ORIGINS must contain comma-separated HTTP origins');
  }
  return { ...config, NODE_ENV: environment, PORT: port, MONGODB_URI: uri, CORS_ORIGINS: origins };
}
