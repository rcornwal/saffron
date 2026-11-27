import { ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { NestExpressApplication } from '@nestjs/platform-express';
import type { Request, Response } from 'express';
import { toNodeHandler } from 'better-auth/node';
import helmet from 'helmet';
import { AuthService } from './auth/auth.service.js';

export function configureApp(app: NestExpressApplication) {
  const config = app.get(ConfigService);
  app.use(helmet());
  app.setGlobalPrefix('api');
  app.enableCors({
    credentials: true,
    origin: config
      .getOrThrow<string>('CORS_ORIGINS')
      .split(',')
      .map((origin) => origin.trim())
      .filter(Boolean),
  });
  // Better Auth must receive the original request stream, before JSON parsing.
  app.use('/api/auth', (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    // Overwrite any caller-supplied value. Express trusts no proxies by default.
    req.headers['x-saffron-client-ip'] = req.ip ?? req.socket.remoteAddress;
    const service = app.get(AuthService);
    if (req.headers.origin && !service.isTrustedOrigin(req.headers.origin)) {
      res.status(403).json({ message: 'Origin is not allowed' });
      return;
    }
    const auth = service.instance;
    if (!auth && req.method === 'GET' && req.path === '/get-session') {
      res.json(null);
      return;
    }
    if (!auth) {
      res.status(503).json({ message: 'Authentication is not configured' });
      return;
    }
    return toNodeHandler(auth)(req, res);
  });
  app.useBodyParser('json');
  app.useBodyParser('urlencoded', { extended: true });
  app.useGlobalPipes(
    new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }),
  );
}
