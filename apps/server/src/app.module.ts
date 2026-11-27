import { DynamicModule, Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { AuthModule } from './auth/auth.module.js';
import { DatabaseModule } from './database/database.module.js';
import { HealthController } from './health/health.controller.js';
import { envFiles, validateEnvironment } from './config/environment.js';

@Module({})
export class AppModule {
  static async register(): Promise<DynamicModule> {
    const configModule = await ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: envFiles(),
      validate: validateEnvironment,
    });
    const config = new ConfigService(validateEnvironment(process.env));
    return {
      module: AppModule,
      imports: [configModule, DatabaseModule.register(config), AuthModule],
      controllers: [HealthController],
    };
  }
}
