import { randomUUID } from 'node:crypto';
import { ConflictException, Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { eq } from 'drizzle-orm';
import type { Database } from '../db/database.js';
import { isUniqueViolation } from '../db/errors.js';
import { users, type UserRow } from '../db/schema.js';

/** What the rest of the app sees: never the password hash. */
export interface User {
  id: string;
  email: string;
  name: string | null;
  createdAt: Date;
}

function toUser({ passwordHash: _hash, ...user }: UserRow): User {
  return user;
}

@Injectable()
export class UsersRepository {
  constructor(@InjectDrizzle() private readonly db: Database) {}

  async create(email: string, name: string | undefined, passwordHash: string): Promise<User> {
    try {
      const [row] = await this.db
        .insert(users)
        .values({ id: randomUUID(), email, name: name ?? null, passwordHash })
        .returning();
      return toUser(row);
    } catch (error) {
      if (isUniqueViolation(error)) throw new ConflictException('Энэ имэйл бүртгэлтэй байна');
      throw error;
    }
  }

  async findById(id: string): Promise<User | null> {
    const row = await this.db.query.users.findFirst({ where: { id } });
    return row ? toUser(row) : null;
  }

  async findCredentials(email: string): Promise<{ user: User; passwordHash: string } | null> {
    const row = await this.db.query.users.findFirst({ where: { email } });
    return row ? { user: toUser(row), passwordHash: row.passwordHash } : null;
  }

  async updatePasswordHash(id: string, passwordHash: string): Promise<void> {
    await this.db.update(users).set({ passwordHash }).where(eq(users.id, id));
  }
}
