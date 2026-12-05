import { Injectable } from '@nestjs/common';
import { SessionsRepository } from '../sessions/sessions.repository.js';

type ResultRow = Awaited<ReturnType<SessionsRepository['allResults']>>[number];

const RECENT = 10;

export interface ExerciseStats {
  exerciseId: string;
  kind: string;
  attempts: number;
  completedCount: number;
  goalMetCount: number;
  totalDarts: number;
  totalHits: number;
  /** Hits / darts over every attempt, 0..1; null for exercises without darts. */
  hitRate: number | null;
  bestHitRate: number | null;
  /** Fewest misses in a completed attempt (around-the-clock style exercises). */
  fewestMisses: number | null;
  recent: {
    sessionId: string;
    date: Date;
    dartsThrown: number;
    hits: number;
    misses: number;
    completed: boolean;
    goalMet: boolean;
  }[];
}

export function buildExerciseStats(rows: ResultRow[]): ExerciseStats[] {
  const byExercise = new Map<string, ResultRow[]>();
  for (const row of rows) {
    const list = byExercise.get(row.exerciseId) ?? [];
    list.push(row);
    byExercise.set(row.exerciseId, list);
  }
  return [...byExercise.entries()].map(([exerciseId, list]) => {
    const totalDarts = sum(list.map((r) => r.dartsThrown));
    const totalHits = sum(list.map((r) => r.hits));
    const rates = list.filter((r) => r.dartsThrown > 0).map((r) => r.hits / r.dartsThrown);
    const completedMisses = list.filter((r) => r.completed && r.dartsThrown > 0).map((r) => r.misses);
    return {
      exerciseId,
      kind: list[0].kind,
      attempts: list.length,
      completedCount: list.filter((r) => r.completed).length,
      goalMetCount: list.filter((r) => r.goalMet).length,
      totalDarts,
      totalHits,
      hitRate: totalDarts > 0 ? totalHits / totalDarts : null,
      bestHitRate: rates.length ? Math.max(...rates) : null,
      fewestMisses: completedMisses.length ? Math.min(...completedMisses) : null,
      recent: list.slice(-RECENT).map((r) => ({
        sessionId: r.sessionId,
        date: r.startedAt,
        dartsThrown: r.dartsThrown,
        hits: r.hits,
        misses: r.misses,
        completed: r.completed,
        goalMet: r.goalMet,
      })),
    };
  });
}

function sum(values: number[]) {
  return values.reduce((a, b) => a + b, 0);
}

@Injectable()
export class StatsService {
  constructor(private readonly sessions: SessionsRepository) {}

  async summary(userId: string) {
    const [sessions, results] = await Promise.all([
      this.sessions.allSessions(userId),
      this.sessions.allResults(userId),
    ]);
    const trainingSec = sum(
      sessions.map((s) => (s.finishedAt ? Math.round((s.finishedAt.getTime() - s.startedAt.getTime()) / 1000) : 0)),
    );
    return {
      totalSessions: sessions.length,
      totalDarts: sum(results.map((r) => r.dartsThrown)),
      totalTrainingSec: trainingSec,
      firstSessionAt: sessions[0]?.startedAt ?? null,
      lastSessionAt: sessions.at(-1)?.startedAt ?? null,
      exercises: buildExerciseStats(results),
    };
  }
}
