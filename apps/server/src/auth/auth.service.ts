import { Injectable, OnModuleInit, Optional, Inject } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { getConnectionToken } from '@nestjs/mongoose';
import { mongodbAdapter } from '@better-auth/mongo-adapter';
import { betterAuth } from 'better-auth/minimal';
import type { BetterAuthOptions } from 'better-auth';
import { fromNodeHeaders } from 'better-auth/node';
import type { IncomingHttpHeaders } from 'node:http';
import type { Connection } from 'mongoose';
import type { AuthCapabilities } from '@saffron/contracts';
import { authSettings } from './auth-settings.js';
import { authOptions } from './auth-options.js';

type Auth = ReturnType<typeof betterAuth>;
export type AuthSession = Auth['$Infer']['Session'];

@Injectable()
export class AuthService implements OnModuleInit {
  instance?: Auth;
  private settings: ReturnType<typeof authSettings>;

  constructor(
    @Inject(ConfigService) config: ConfigService,
    @Optional() @Inject(getConnectionToken()) private readonly connection?: Connection,
  ) {
    this.settings = authSettings(
      Object.fromEntries(
        [
          'NODE_ENV',
          'PORT',
          'MONGODB_URI',
          'BETTER_AUTH_URL',
          'WEB_ORIGIN',
          'BETTER_AUTH_SECRET',
          'GOOGLE_CLIENT_ID',
          'GOOGLE_CLIENT_SECRET',
          'APPLE_CLIENT_ID',
          'APPLE_TEAM_ID',
          'APPLE_KEY_ID',
          'APPLE_PRIVATE_KEY',
        ].map((key) => [key, config.get(key)]),
      ),
    );
  }

  onModuleInit() {
    const db = this.connection?.db;
    if (!db || !this.settings.secret) return;
    const options: BetterAuthOptions = {
      ...authOptions(this.settings),
      // Reuse Mongoose's connection. Standalone MongoDB is supported too.
      database: mongodbAdapter(db, { transaction: false }),
    };
    this.instance = betterAuth(options);
  }

  capabilities(): AuthCapabilities {
    return {
      providers: {
        google: !!this.instance && !!this.settings.google,
        apple: !!this.instance && !!this.settings.apple,
      },
    };
  }

  isTrustedOrigin(origin: string): boolean {
    return (
      origin === this.settings.webOrigin ||
      origin === this.settings.baseURL ||
      (!!this.settings.apple && origin === 'https://appleid.apple.com')
    );
  }

  async getSession(headers: IncomingHttpHeaders): Promise<AuthSession | null> {
    if (!this.instance) return null;
    return this.instance.api.getSession({ headers: fromNodeHeaders(headers) });
  }
}
