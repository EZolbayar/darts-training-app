import { randomUUID } from 'node:crypto';
import { ConflictException, Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { eq } from 'drizzle-orm';
import type { Database } from '../db/database.js';
import { isUniqueViolation } from '../db/errors.js';
import { friendships, type FriendshipRow } from '../db/schema.js';

@Injectable()
export class FriendsRepository {
  constructor(@InjectDrizzle() private readonly db: Database) {}

  findById(id: string): Promise<FriendshipRow | undefined> {
    return this.db.query.friendships.findFirst({ where: { id } });
  }

  /** The request or friendship between the two, whoever asked. */
  between(a: string, b: string): Promise<FriendshipRow | undefined> {
    return this.db.query.friendships.findFirst({
      where: {
        OR: [
          { requesterId: a, addresseeId: b },
          { requesterId: b, addresseeId: a },
        ],
      },
    });
  }

  /** Every request and friendship the user is part of, newest first. */
  forUser(userId: string): Promise<FriendshipRow[]> {
    return this.db.query.friendships.findMany({
      where: { OR: [{ requesterId: userId }, { addresseeId: userId }] },
      orderBy: { createdAt: 'desc' },
    });
  }

  async create(requesterId: string, addresseeId: string): Promise<FriendshipRow> {
    try {
      const [row] = await this.db
        .insert(friendships)
        .values({ id: randomUUID(), requesterId, addresseeId, status: 'pending' })
        .returning();
      return row;
    } catch (error) {
      if (isUniqueViolation(error)) throw new ConflictException('Хүсэлт аль хэдийн илгээгдсэн');
      throw error;
    }
  }

  async accept(id: string): Promise<void> {
    await this.db
      .update(friendships)
      .set({ status: 'accepted', respondedAt: new Date() })
      .where(eq(friendships.id, id));
  }

  async delete(id: string): Promise<void> {
    await this.db.delete(friendships).where(eq(friendships.id, id));
  }
}
