import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, asc, eq } from 'drizzle-orm';
import type { Database } from '../db/database.js';
import { isUniqueViolation } from '../db/errors.js';
import {
  exerciseResults,
  trainingSessions,
  type ExerciseResultRow,
  type TrainingSessionRow,
} from '../db/schema.js';

export type NewSession = Pick<
  TrainingSessionRow,
  'clientId' | 'programId' | 'startedAt' | 'finishedAt' | 'reflection'
>;
export type NewResult = Omit<ExerciseResultRow, 'id' | 'sessionId' | 'position'>;

export type SessionWithResults = TrainingSessionRow & { results: ExerciseResultRow[] };

interface Cursor {
  startedAt: Date;
  id: string;
}

export function encodeCursor(row: Pick<TrainingSessionRow, 'startedAt' | 'id'>): string {
  return Buffer.from(JSON.stringify([row.startedAt.getTime(), row.id])).toString('base64url');
}

export function decodeCursor(cursor: string): Cursor | null {
  try {
    const [time, id] = JSON.parse(Buffer.from(cursor, 'base64url').toString()) as unknown[];
    if (typeof time !== 'number' || typeof id !== 'string') return null;
    return { startedAt: new Date(time), id };
  } catch {
    return null;
  }
}

const withResults = { results: { orderBy: { position: 'asc' } } } as const;

@Injectable()
export class SessionsRepository {
  constructor(@InjectDrizzle() private readonly db: Database) {}

  /**
   * Inserts the session and its results in one transaction. The same
   * `clientId` again (a retried upload) returns the stored session instead.
   */
  async create(
    userId: string,
    session: NewSession,
    results: NewResult[],
  ): Promise<{ session: SessionWithResults; created: boolean }> {
    const id = randomUUID();
    try {
      await this.db.transaction(async (tx) => {
        await tx.insert(trainingSessions).values({ ...session, id, userId });
        await tx
          .insert(exerciseResults)
          .values(results.map((result, position) => ({ ...result, id: randomUUID(), sessionId: id, position })));
      });
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
      const existing = await this.db.query.trainingSessions.findFirst({
        where: { userId, clientId: session.clientId },
        with: withResults,
      });
      if (!existing) throw error;
      return { session: existing, created: false };
    }
    const created = await this.findById(userId, id);
    return { session: created!, created: true };
  }

  findById(userId: string, id: string): Promise<SessionWithResults | undefined> {
    return this.db.query.trainingSessions.findFirst({ where: { id, userId }, with: withResults });
  }

  /** Newest first. `limit + 1` rows: the extra one says there is a next page. */
  async page(userId: string, limit: number, after: Cursor | null) {
    const rows = await this.db.query.trainingSessions.findMany({
      where: after
        ? {
            userId,
            OR: [{ startedAt: { lt: after.startedAt } }, { startedAt: { eq: after.startedAt }, id: { lt: after.id } }],
          }
        : { userId },
      orderBy: { startedAt: 'desc', id: 'desc' },
      limit: limit + 1,
      with: withResults,
    });
    const items = rows.slice(0, limit);
    return { items, nextCursor: rows.length > limit ? encodeCursor(items[items.length - 1]) : null };
  }

  async delete(userId: string, id: string): Promise<boolean> {
    const deleted = await this.db
      .delete(trainingSessions)
      .where(and(eq(trainingSessions.id, id), eq(trainingSessions.userId, userId)))
      .returning({ id: trainingSessions.id });
    return deleted.length > 0;
  }

  /** Every session of the user, oldest first, for statistics. */
  allSessions(userId: string) {
    return this.db
      .select({
        id: trainingSessions.id,
        startedAt: trainingSessions.startedAt,
        finishedAt: trainingSessions.finishedAt,
      })
      .from(trainingSessions)
      .where(eq(trainingSessions.userId, userId))
      .orderBy(asc(trainingSessions.startedAt));
  }

  /** Every scored result of the user with its session's start, oldest first. */
  allResults(userId: string) {
    return this.db
      .select({
        sessionId: exerciseResults.sessionId,
        startedAt: trainingSessions.startedAt,
        exerciseId: exerciseResults.exerciseId,
        kind: exerciseResults.kind,
        dartsThrown: exerciseResults.dartsThrown,
        hits: exerciseResults.hits,
        misses: exerciseResults.misses,
        completed: exerciseResults.completed,
        goalMet: exerciseResults.goalMet,
        durationSec: exerciseResults.durationSec,
      })
      .from(exerciseResults)
      .innerJoin(trainingSessions, eq(exerciseResults.sessionId, trainingSessions.id))
      .where(eq(trainingSessions.userId, userId))
      .orderBy(asc(trainingSessions.startedAt), asc(exerciseResults.position));
  }
}
