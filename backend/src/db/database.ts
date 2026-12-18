import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import type { PgAsyncDatabase, PgQueryResultHKT } from 'drizzle-orm/pg-core';
import { relations } from './relations.js';

/** Any PostgreSQL driver: node-postgres in the app, PGlite in the e2e tests. */
export type Database = PgAsyncDatabase<PgQueryResultHKT, typeof relations>;

export const MIGRATIONS_FOLDER = './drizzle';

/**
 * `postgres://user:password@host:5432/db` connects to PostgreSQL through a
 * node-postgres pool. `pglite:memory` (or `pglite:<data dir>`) runs PostgreSQL
 * in-process instead, for tests; PGlite is a dev dependency.
 * Either way the migrations in `drizzle/` are applied before it's returned.
 */
export async function createDatabase(url: string): Promise<Database> {
  if (url.startsWith('pglite:')) return createPgliteDatabase(url.slice('pglite:'.length));
  const db = drizzle({ connection: url, relations });
  await migrate(db, { migrationsFolder: MIGRATIONS_FOLDER });
  return db;
}

async function createPgliteDatabase(dataDir: string): Promise<Database> {
  const [{ drizzle }, { migrate }] = await Promise.all([
    import('drizzle-orm/pglite'),
    import('drizzle-orm/pglite/migrator'),
  ]);
  const db = drizzle({ connection: dataDir === 'memory' ? undefined : { dataDir }, relations });
  await migrate(db, { migrationsFolder: MIGRATIONS_FOLDER });
  return db;
}
