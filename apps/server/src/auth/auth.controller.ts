import { Controller, Get, Inject, Req } from '@nestjs/common';
import type { AuthCapabilities, CurrentUserResponse } from '@saffron/contracts';
import { AuthService } from './auth.service.js';
import type { AuthenticatedRequest } from './session.guard.js';
import { Public } from './public.decorator.js';

@Controller()
export class AuthController {
  constructor(@Inject(AuthService) private readonly auth: AuthService) {}

  @Public()
  @Get('auth-config')
  capabilities(): AuthCapabilities {
    return this.auth.capabilities();
  }

  @Get('me')
  me(@Req() request: AuthenticatedRequest): CurrentUserResponse {
    const { id, name, email, emailVerified } = request.authSession.user;
    return { user: { id, name, email, emailVerified } };
  }
}
