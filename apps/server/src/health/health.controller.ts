import { Public } from '../auth/public.decorator.js';
import { Controller, Get, Inject, Optional } from '@nestjs/common';
import { getConnectionToken } from '@nestjs/mongoose';
import type { Connection } from 'mongoose';
import type { HealthResponse } from '@saffron/contracts';

@Public()
@Controller('health')
export class HealthController {
  constructor(@Optional() @Inject(getConnectionToken()) private readonly connection?: Connection) {}

  @Get()
  check(): HealthResponse {
    return {
      status: 'ok',
      service: 'saffron-api',
      database: !this.connection
        ? 'disabled'
        : this.connection.readyState === 1
          ? 'connected'
          : 'disconnected',
    };
  }
}
