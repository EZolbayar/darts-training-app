import { defineConfig } from 'drizzle-kit';

// `npm run db:studio` connects with the DATABASE_URL in .env; `db:generate` needs no database.
try {
  process.loadEnvFile();
} catch {
  // No .env file: DATABASE_URL may come from the environment.
}

export default defineConfig({
  dialect: 'postgresql',
  schema: './src/db/schema.ts',
  out: './drizzle',
  dbCredentials: { url: process.env.DATABASE_URL ?? '' },
});
