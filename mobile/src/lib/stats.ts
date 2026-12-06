import { dayKey } from '@/lib/format';
import { replayVisits } from '@/lib/scoring';
import type { ExerciseKind, LocalSession, SessionResult, VisitSequenceExercise } from '@/lib/types';

/** Consecutive days with a session, ending today (or yesterday: today's can still happen). */
export function computeStreak(sessions: Pick<LocalSession, 'startedAt'>[], now = new Date()): number {
  const days = new Set(sessions.map((s) => dayKey(s.startedAt)));
  const cursor = new Date(now);
  if (!days.has(dayKey(cursor.toISOString()))) cursor.setDate(cursor.getDate() - 1);
  let streak = 0;
  while (days.has(dayKey(cursor.toISOString()))) {
    streak++;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

export interface TrendPoint {
  sessionId: string;
  date: string;
  dartsThrown: number;
  hits: number;
  misses: number;
  completed: boolean;
  goalMet: boolean;
}

export interface ExerciseTrend {
  exerciseId: string;
  attempts: number;
  goalMetCount: number;
  completedCount: number;
  totalDarts: number;
  totalHits: number;
  bestHitRate: number | null;
  /** Fewest misses in a completed attempt. */
  fewestMisses: number | null;
  /** Fewest darts in a completed attempt. */
  fewestDarts: number | null;
  /** Oldest first, at most `limit`. */
  recent: TrendPoint[];
}

/**
 * Sessions newest first, as the app keeps them. Results of another kind (saved before the
 * exercise's rules changed) are left out.
 */
export function exerciseTrend(
  sessions: LocalSession[],
  exerciseId: string,
  kind: ExerciseKind,
  limit = 12,
): ExerciseTrend {
  const points: (TrendPoint & { result: SessionResult })[] = [];
  for (const session of sessions) {
    const result = session.results.find((r) => r.exerciseId === exerciseId);
    if (!result || result.kind !== kind || result.dartsThrown === 0) continue;
    points.push({
      sessionId: session.clientId,
      date: session.startedAt,
      dartsThrown: result.dartsThrown,
      hits: result.hits,
      misses: result.misses,
      completed: result.completed,
      goalMet: result.goalMet,
      result,
    });
  }
  const completed = points.filter((p) => p.completed);
  const rates = points.map((p) => p.hits / p.dartsThrown);
  return {
    exerciseId,
    attempts: points.length,
    goalMetCount: points.filter((p) => p.goalMet).length,
    completedCount: completed.length,
    totalDarts: points.reduce((n, p) => n + p.dartsThrown, 0),
    totalHits: points.reduce((n, p) => n + p.hits, 0),
    bestHitRate: rates.length ? Math.max(...rates) : null,
    fewestMisses: completed.length ? Math.min(...completed.map((p) => p.misses)) : null,
    fewestDarts: completed.length ? Math.min(...completed.map((p) => p.dartsThrown)) : null,
    recent: points
      .slice(0, limit)
      .reverse()
      .map(({ result: _result, ...p }) => p),
  };
}

export interface VisitPoint {
  sessionId: string;
  date: string;
  /** Most sectors cleared in one run. */
  bestIndex: number;
  restarts: number;
  completed: boolean;
}

/** Progress per session for a visit-sequence exercise, oldest first, at most `limit`. */
export function visitTrend(sessions: LocalSession[], exercise: VisitSequenceExercise, limit = 12): VisitPoint[] {
  const points: VisitPoint[] = [];
  for (const session of sessions) {
    const result = session.results.find((r) => r.exerciseId === exercise.id);
    if (result?.kind !== 'visit_sequence' || result.dartsThrown === 0) continue;
    const progress = replayVisits(result.details.throws, exercise.config, result.details.missLimit);
    points.push({
      sessionId: session.clientId,
      date: session.startedAt,
      bestIndex: progress.bestIndex,
      restarts: progress.restarts,
      completed: progress.completed,
    });
    if (points.length === limit) break;
  }
  return points.reverse();
}

export function totalTrainingSec(sessions: LocalSession[]): number {
  return sessions.reduce((sum, s) => {
    if (!s.finishedAt) return sum;
    return sum + Math.max(0, (Date.parse(s.finishedAt) - Date.parse(s.startedAt)) / 1000);
  }, 0);
}
