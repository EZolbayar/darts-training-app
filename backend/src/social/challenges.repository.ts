import { randomUUID } from 'node:crypto';
import { ConflictException, Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, eq, or } from 'drizzle-orm';
import type { Database } from '../db/database.js';
import { isUniqueViolation } from '../db/errors.js';
import { challengeEntries, challenges, type ChallengeEntryRow, type ChallengeRow } from '../db/schema.js';

export type ChallengeWithEntries = ChallengeRow & { entries: ChallengeEntryRow[] };
export type NewChallenge = Pick<ChallengeRow, 'challengerId' | 'opponentId' | 'programId' | 'exerciseId' | 'settings'>;
export type NewEntry = Omit<ChallengeEntryRow, 'id' | 'challengeId' | 'submittedAt'>;

export interface ChallengeRecord {
  wins: number;
  losses: number;
  draws: number;
}

const withEntries = { entries: { orderBy: { submittedAt: 'asc' } } } as const;

@Injectable()
export class ChallengesRepository {
  constructor(@InjectDrizzle() private readonly db: Database) {}

  async create(challenge: NewChallenge): Promise<ChallengeWithEntries> {
    const [row] = await this.db
      .insert(challenges)
      .values({ ...challenge, id: randomUUID(), status: 'open' })
      .returning();
    return { ...row, entries: [] };
  }

  findById(id: string): Promise<ChallengeWithEntries | undefined> {
    return this.db.query.challenges.findFirst({ where: { id }, with: withEntries });
  }

  /** The user's challenges, sent or received, newest first. */
  forUser(userId: string, limit = 50): Promise<ChallengeWithEntries[]> {
    return this.db.query.challenges.findMany({
      where: { OR: [{ challengerId: userId }, { opponentId: userId }] },
      orderBy: { createdAt: 'desc' },
      limit,
      with: withEntries,
    });
  }

  async setStatus(id: string, status: 'declined' | 'cancelled'): Promise<void> {
    await this.db.update(challenges).set({ status }).where(eq(challenges.id, id));
  }

  /**
   * Adds the player's entry and, when it is the second one, completes the challenge with
   * `decide`'s winner (null for a draw). The challenge row is locked meanwhile, so two
   * entries arriving together still complete it once.
   */
  async addEntry(
    challengeId: string,
    entry: NewEntry,
    decide: (challenge: ChallengeRow, entries: ChallengeEntryRow[]) => string | null,
  ): Promise<void> {
    try {
      await this.db.transaction(async (tx) => {
        const [challenge] = await tx.select().from(challenges).where(eq(challenges.id, challengeId)).for('update');
        if (challenge?.status !== 'open') throw new ConflictException('Энэ сорилт хаагдсан байна');
        await tx.insert(challengeEntries).values({ ...entry, id: randomUUID(), challengeId });
        const entries = await tx.select().from(challengeEntries).where(eq(challengeEntries.challengeId, challengeId));
        if (entries.length < 2) return;
        await tx
          .update(challenges)
          .set({ status: 'completed', winnerId: decide(challenge, entries), completedAt: new Date() })
          .where(eq(challenges.id, challengeId));
      });
    } catch (error) {
      if (isUniqueViolation(error)) throw new ConflictException('Та энэ сорилтыг аль хэдийн тоглосон');
      throw error;
    }
  }

  /** Completed challenges of the user: all of them, or only those against `opponentId`. */
  async record(userId: string, opponentId?: string): Promise<ChallengeRecord> {
    const rows = await this.db
      .select({
        winnerId: challenges.winnerId,
        challengerId: challenges.challengerId,
        opponentId: challenges.opponentId,
      })
      .from(challenges)
      .where(
        and(
          eq(challenges.status, 'completed'),
          or(eq(challenges.challengerId, userId), eq(challenges.opponentId, userId)),
        ),
      );
    const record = { wins: 0, losses: 0, draws: 0 };
    for (const row of rows) {
      if (opponentId && row.challengerId !== opponentId && row.opponentId !== opponentId) continue;
      if (row.winnerId === null) record.draws++;
      else if (row.winnerId === userId) record.wins++;
      else record.losses++;
    }
    return record;
  }
}
