import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { sql } from 'drizzle-orm';
import { drizzle, type LibSQLDatabase } from 'drizzle-orm/libsql';
import { migrate } from 'drizzle-orm/libsql/migrator';
import { relations } from './relations.js';

export type Database = LibSQLDatabase<typeof relations>;

export const MIGRATIONS_FOLDER = './drizzle';

/** `file:data/app.db` for a local SQLite file, or a `libsql://` URL (Turso) in production. */
export async function createDatabase(url: string, authToken?: string): Promise<Database> {
  if (url.startsWith('file:') && !url.includes(':memory:')) {
    mkdirSync(dirname(url.slice('file:'.length)), { recursive: true });
  }
  const db = drizzle({ connection: { url, authToken }, relations });
  await db.run(sql`PRAGMA foreign_keys = ON`);
  await migrate(db, { migrationsFolder: MIGRATIONS_FOLDER });
  return db;
}
