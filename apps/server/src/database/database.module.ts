import { DynamicModule, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { MongooseModule } from '@nestjs/mongoose';

@Module({})
export class DatabaseModule {
  static register(config: ConfigService): DynamicModule {
    const uri = config.get<string>('MONGODB_URI');
    return {
      module: DatabaseModule,
      imports: uri
        ? [
            MongooseModule.forRoot(uri, {
              serverSelectionTimeoutMS: 5000,
              retryAttempts: 1,
              autoIndex: config.get('NODE_ENV') !== 'production',
            }),
          ]
        : [],
    };
  }
}
