import type {
  BullDart,
  BullRoundsExercise,
  Exercise,
  ResultInput,
  ResultSummary,
  SequenceThrow,
  SessionResult,
  TargetSequenceExercise,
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

export function summarize(exercise: Exercise, input: ResultInput): ResultSummary {
  if (input.kind === 'bull_rounds' && exercise.kind === 'bull_rounds') {
    return scoreBullRounds(input.details.rounds, exercise.config);
  }
  if (input.kind === 'target_sequence' && exercise.kind === 'target_sequence') {
    const { index: _index, missesByTarget: _misses, ...summary } = replaySequence(input.details.throws, exercise.config);
    return summary;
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
