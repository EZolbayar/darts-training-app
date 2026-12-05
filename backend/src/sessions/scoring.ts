import type { BullRoundsExercise, TargetSequenceExercise } from '../program/program.types.js';

export type BullDart = 'miss' | 'outer' | 'inner';

export interface BullRoundsDetails {
  rounds: BullDart[][];
}

export interface TargetSequenceDetails {
  throws: { target: number; hit: boolean }[];
}

export interface ResultSummary {
  dartsThrown: number;
  hits: number;
  misses: number;
  completed: boolean;
  goalMet: boolean;
}

export class ScoringError extends Error {}

export function scoreBullRounds(details: BullRoundsDetails, config: BullRoundsExercise['config']): ResultSummary {
  details.rounds.forEach((round, i) => {
    if (round.length > config.dartsPerRound) {
      throw new ScoringError(`Round ${i + 1} has ${round.length} darts; at most ${config.dartsPerRound} allowed`);
    }
  });
  if (details.rounds.length > config.rounds) {
    throw new ScoringError(`At most ${config.rounds} rounds allowed`);
  }
  const darts = details.rounds.flat();
  const hits = darts.filter((d) => d !== 'miss').length;
  return {
    dartsThrown: darts.length,
    hits,
    misses: darts.length - hits,
    completed: details.rounds.length === config.rounds && details.rounds.every((r) => r.length === config.dartsPerRound),
    goalMet: hits >= config.goalHits,
  };
}

/**
 * Replays the throws against the target order: a hit moves on to the next
 * target, a miss stays. Throws that don't follow the order are rejected.
 */
export function scoreTargetSequence(
  details: TargetSequenceDetails,
  config: TargetSequenceExercise['config'],
): ResultSummary {
  let index = 0;
  let hits = 0;
  let misses = 0;
  details.throws.forEach((t, i) => {
    const expected = config.targets[index];
    if (expected === undefined) throw new ScoringError(`Throw ${i + 1} comes after the last target`);
    if (t.target !== expected) throw new ScoringError(`Throw ${i + 1} is at ${t.target}; expected ${expected}`);
    if (t.hit) {
      hits++;
      index++;
    } else {
      misses++;
    }
  });
  const completed = index === config.targets.length;
  return {
    dartsThrown: details.throws.length,
    hits,
    misses,
    completed,
    goalMet: completed && (config.maxMisses === undefined || misses <= config.maxMisses),
  };
}
