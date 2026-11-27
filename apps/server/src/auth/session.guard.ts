import {
  CanActivate,
  ExecutionContext,
  Inject,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import { AuthService, type AuthSession } from './auth.service.js';
import { IS_PUBLIC } from './public.decorator.js';

export type AuthenticatedRequest = Request & { authSession: AuthSession };

@Injectable()
export class SessionGuard implements CanActivate {
  constructor(
    @Inject(Reflector) private readonly reflector: Reflector,
    @Inject(AuthService) private readonly auth: AuthService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    if (
      this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, [
        context.getHandler(),
        context.getClass(),
      ])
    )
      return true;
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const session = await this.auth.getSession(request.headers);
    if (!session) throw new UnauthorizedException('Sign in to continue');
    context.switchToHttp().getResponse().setHeader('Cache-Control', 'no-store');
    request.authSession = session;
    return true;
  }
}
