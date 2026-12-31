import { randomUUID } from 'node:crypto';
import { ConflictException, Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, asc, eq, inArray, like, ne } from 'drizzle-orm';
import type { Database } from '../db/database.js';
import { isUniqueViolation } from '../db/errors.js';
import { users, type UserRow } from '../db/schema.js';

/** What the rest of the app sees: never the password hash. */
export interface User {
  id: string;
  email: string;
  username: string | null;
  name: string | null;
  createdAt: Date;
}

/** What other players see of an account: no email. */
export interface PublicUser {
  id: string;
  username: string | null;
  name: string | null;
}

function toUser({ passwordHash: _hash, ...user }: UserRow): User {
  return user;
}

export function toPublicUser({ id, username, name }: Pick<UserRow, 'id' | 'username' | 'name'>): PublicUser {
  return { id, username, name };
}

const publicColumns = { id: users.id, username: users.username, name: users.name };

/** Which unique column a failed insert or update hit (the driver's constraint or detail), for the app to show. */
type DriverError = { constraint?: string; detail?: string; cause?: unknown };

function conflictMessage(error: unknown): string {
  for (let e = error as DriverError | undefined; e; e = e.cause as DriverError | undefined) {
    if (`${e.constraint ?? ''} ${e.detail ?? ''}`.includes('username')) return 'Энэ хэрэглэгчийн нэр бүртгэлтэй байна';
  }
  return 'Энэ имэйл бүртгэлтэй байна';
}

@Injectable()
export class UsersRepository {
  constructor(@InjectDrizzle() private readonly db: Database) {}

  async create(email: string, username: string, name: string | undefined, passwordHash: string): Promise<User> {
    try {
      const [row] = await this.db
        .insert(users)
        .values({ id: randomUUID(), email, username, name: name ?? null, passwordHash })
        .returning();
      return toUser(row);
    } catch (error) {
      if (isUniqueViolation(error)) throw new ConflictException(conflictMessage(error));
      throw error;
    }
  }

  async findById(id: string): Promise<User | null> {
    const row = await this.db.query.users.findFirst({ where: { id } });
    return row ? toUser(row) : null;
  }

  async findByUsername(username: string): Promise<User | null> {
    const row = await this.db.query.users.findFirst({ where: { username } });
    return row ? toUser(row) : null;
  }

  /** By email, or by username when `login` has no @ in it. */
  async findCredentials(login: string): Promise<{ user: User; passwordHash: string } | null> {
    const row = await this.db.query.users.findFirst({
      where: login.includes('@') ? { email: login } : { username: login },
    });
    return row ? { user: toUser(row), passwordHash: row.passwordHash } : null;
  }

  async findPasswordHash(id: string): Promise<string | null> {
    const row = await this.db.query.users.findFirst({ where: { id }, columns: { passwordHash: true } });
    return row?.passwordHash ?? null;
  }

  async updateProfile(id: string, changes: { name?: string | null; username?: string }): Promise<User> {
    try {
      const [row] = await this.db.update(users).set(changes).where(eq(users.id, id)).returning();
      return toUser(row);
    } catch (error) {
      if (isUniqueViolation(error)) throw new ConflictException(conflictMessage(error));
      throw error;
    }
  }

  async updatePasswordHash(id: string, passwordHash: string): Promise<void> {
    await this.db.update(users).set({ passwordHash }).where(eq(users.id, id));
  }

  /** Accounts whose username starts with `prefix` (already lowercase), the caller left out. */
  search(prefix: string, excludeId: string, limit = 10): Promise<PublicUser[]> {
    const pattern = `${prefix.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
    return this.db
      .select(publicColumns)
      .from(users)
      .where(and(like(users.username, pattern), ne(users.id, excludeId)))
      .orderBy(asc(users.username))
      .limit(limit) as Promise<PublicUser[]>;
  }

  async publicUsers(ids: string[]): Promise<Map<string, PublicUser>> {
    if (!ids.length) return new Map();
    const rows = await this.db.select(publicColumns).from(users).where(inArray(users.id, [...new Set(ids)]));
    return new Map(rows.map((row) => [row.id, row]));
  }
}
