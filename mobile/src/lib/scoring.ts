import { replayCheckout } from '@/lib/checkout';
import { replaySetupDoubles } from '@/lib/setup-doubles';
import type {
  BullDart,
  BullRoundsExercise,
  Exercise,
  ResultInput,
  ResultSummary,
  SequenceThrow,
  SessionResult,
  TargetSequenceExercise,
  VisitSequenceExercise,
} from '@/lib/types';

/** Same rules as backend/src/sessions/scoring.ts; the server scores again on upload. */
export function scoreBullRounds(rounds: BullDart[][], config: BullRoundsExercise['config']): ResultSummary {
  const darts = rounds.flat();
  const hits = darts.filter((d) => d !== 'miss').length;
  return {
    dartsThrown: darts.length,
    hits,
    misses: darts.length - hits,
    completed: rounds.length === config.rounds && rounds.every((r) => r.length === config.dartsPerRound),
    goalMet: hits >= config.goalHits,
  };
}

export interface SequenceProgress extends ResultSummary {
  /** Index into `config.targets` of the target to throw at next; `targets.length` once finished. */
  index: number;
  /** Misses per target, keyed by target number. */
  missesByTarget: Record<number, number>;
}

export function replaySequence(throws: SequenceThrow[], config: TargetSequenceExercise['config']): SequenceProgress {
  let index = 0;
  let hits = 0;
  let misses = 0;
  const missesByTarget: Record<number, number> = {};
  for (const t of throws) {
    if (index >= config.targets.length) break;
    if (t.hit) {
      hits++;
      index++;
    } else {
      misses++;
      missesByTarget[t.target] = (missesByTarget[t.target] ?? 0) + 1;
    }
  }
  const completed = index === config.targets.length;
  return {
    index,
    missesByTarget,
    dartsThrown: hits + misses,
    hits,
    misses,
    completed,
    goalMet: completed && (config.maxMisses === undefined || misses <= config.maxMisses),
  };
}

export interface VisitProgress extends ResultSummary {
  /** Index into `config.targets` of the target to throw at next; `targets.length` once finished. */
  index: number;
  /** Darts of the visit in progress: fewer than `dartsPerVisit`. */
  visit: SequenceThrow[];
  /** The last visit that ran its full length, while no dart of the next one is in. */
  lastVisit: { target: number; darts: SequenceThrow[]; cleared: boolean } | null;
  /** Misses since the run (re)started: reaching the limit starts over. */
  runMisses: number;
  restarts: number;
  /** The last dart used up the miss limit and started the run over. */
  justRestarted: boolean;
  /** Most targets cleared in any one run. */
  bestIndex: number;
  /** Misses per target over every run, keyed by target number. */
  missesByTarget: Record<number, number>;
}

/** Same rules as `scoreVisitSequence` on the server, with the state the scorer screen shows. */
export function replayVisits(
  throws: SequenceThrow[],
  config: VisitSequenceExercise['config'],
  missLimit: number,
): VisitProgress {
  let index = 0;
  let visit: SequenceThrow[] = [];
  let lastVisit: VisitProgress['lastVisit'] = null;
  let runMisses = 0;
  let restarts = 0;
  let justRestarted = false;
  let bestIndex = 0;
  let hits = 0;
  let misses = 0;
  const missesByTarget: Record<number, number> = {};

  for (const t of throws) {
    if (index >= config.targets.length) break;
    justRestarted = false;
    visit = [...visit, t];
    if (t.hit) {
      hits++;
    } else {
      misses++;
      runMisses++;
      missesByTarget[t.target] = (missesByTarget[t.target] ?? 0) + 1;
      if (runMisses >= missLimit) {
        restarts++;
        index = 0;
        runMisses = 0;
        visit = [];
        lastVisit = null;
        justRestarted = true;
        continue;
      }
    }
    if (visit.length === config.dartsPerVisit) {
      const cleared = visit.every((d) => d.hit);
      lastVisit = { target: t.target, darts: visit, cleared };
      if (cleared) {
        index++;
        bestIndex = Math.max(bestIndex, index);
      }
      visit = [];
    } else {
      lastVisit = null;
    }
  }

  const completed = index === config.targets.length;
  return {
    index,
    visit,
    lastVisit,
    runMisses,
    restarts,
    justRestarted,
    bestIndex,
    missesByTarget,
    dartsThrown: hits + misses,
    hits,
    misses,
    completed,
    goalMet: completed,
  };
}

export function summarize(exercise: Exercise, input: ResultInput): ResultSummary {
  if (input.kind === 'bull_rounds' && exercise.kind === 'bull_rounds') {
    return scoreBullRounds(input.details.rounds, exercise.config);
  }
  if (input.kind === 'target_sequence' && exercise.kind === 'target_sequence') {
    const { index: _index, missesByTarget: _misses, ...summary } = replaySequence(input.details.throws, exercise.config);
    return summary;
  }
  if (input.kind === 'visit_sequence' && exercise.kind === 'visit_sequence') {
    const { dartsThrown, hits, misses, completed, goalMet } = replayVisits(
      input.details.throws,
      exercise.config,
      input.details.missLimit,
    );
    return { dartsThrown, hits, misses, completed, goalMet };
  }
  if (input.kind === 'checkout' && exercise.kind === 'checkout') {
    const { dartsThrown, hits, misses, completed, goalMet } = replayCheckout(
      input.details.visits,
      exercise.config,
      input.details.finish,
    );
    return { dartsThrown, hits, misses, completed, goalMet };
  }
  if (input.kind === 'setup_doubles' && exercise.kind === 'setup_doubles') {
    const { dartsThrown, hits, misses, completed, goalMet } = replaySetupDoubles(
      input.details.darts,
      input.details.targets,
    );
    return { dartsThrown, hits, misses, completed, goalMet };
  }
  const completed = input.kind === 'routine' ? input.details.completed : true;
  return { dartsThrown: 0, hits: 0, misses: 0, completed, goalMet: completed };
}

export function toSessionResult(exercise: Exercise, input: ResultInput): SessionResult {
  return { ...input, ...summarize(exercise, input) } as SessionResult;
}

export function hitRate(result: Pick<ResultSummary, 'hits' | 'dartsThrown'>): number | null {
  return result.dartsThrown > 0 ? result.hits / result.dartsThrown : null;
}

/** The scored exercise with the highest share of misses: what to work on next time. */
export function weakestResult<T extends ResultSummary & { exerciseId: string }>(results: T[]): T | undefined {
  return results
    .filter((r) => r.dartsThrown > 0)
    .reduce<T | undefined>((worst, r) => {
      if (!worst) return r;
      return r.misses / r.dartsThrown > worst.misses / worst.dartsThrown ? r : worst;
    }, undefined);
}

export function targetLabel(target: number, ring: TargetSequenceExercise['config']['ring']): string {
  if (ring === 'double') return `D${target}`;
  if (ring === 'treble') return `T${target}`;
  return String(target);
}
