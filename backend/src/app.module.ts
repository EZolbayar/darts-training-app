import { Module } from '@nestjs/common';
import { AuthenticationModule } from '@nestjs/authentication';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { DrizzleModule } from '@nestjs/drizzle';
import { AuthModule } from './auth/auth.module.js';
import { envSchema, type Env } from './config/env.js';
import { createDatabase } from './db/database.js';
import { HealthController } from './health/health.controller.js';
import { ProgramModule } from './program/program.module.js';
import { RateLimitModule } from './rate-limit.module.js';
import { SessionsModule } from './sessions/sessions.module.js';
import { SocialModule } from './social/social.module.js';
import { StatsModule } from './stats/stats.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, validationSchema: envSchema }),
    DrizzleModule.forRootAsync({
      inject: [ConfigService],
      useFactory: async (config: ConfigService<Env, true>) => ({
        db: await createDatabase(config.get('DATABASE_URL')),
      }),
    }),
    AuthenticationModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>) => ({
        accessToken: {
          key: config.get('JWT_SECRET'),
          ttl: config.get('JWT_TTL') as `${number}d`,
        },
        // Bearer tokens only: the mobile app signs in again when its token expires.
        refreshToken: false,
      }),
    }),
    RateLimitModule,
    AuthModule,
    ProgramModule,
    SessionsModule,
    StatsModule,
    SocialModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}
