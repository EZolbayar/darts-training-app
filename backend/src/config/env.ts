import { z } from 'zod';

const duration = z.string().regex(/^\d+(ms|s|m|h|d|w)$/, 'a duration such as 15m, 12h or 30d');

export const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(3000),
  /** `postgres://user:password@host:5432/database`; add `?sslmode=require` for a hosted server. */
  DATABASE_URL: z
    .string()
    .regex(/^(postgres(ql)?:\/\/|pglite:)/, 'a PostgreSQL URL: postgres://user:password@localhost:5432/darts'),
  /** HS256 secret, 32+ bytes: `openssl rand -base64 32`. */
  JWT_SECRET: z.string().min(32, 'JWT_SECRET must be at least 32 characters (openssl rand -base64 32)'),
  /** Access token lifetime. The app has no refresh tokens, so users sign in again after this. */
  JWT_TTL: duration.default('30d'),
  THROTTLE_LIMIT: z.coerce.number().int().positive().default(120),
});

export type Env = z.infer<typeof envSchema>;
