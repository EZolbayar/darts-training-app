import type { BullRoundsExercise, TargetSequenceExercise, VisitSequenceExercise } from '../program/program.types.js';

export type BullDart = 'miss' | 'outer' | 'inner';

export interface BullRoundsDetails {
  rounds: BullDart[][];
}

export interface TargetSequenceDetails {
  throws: { target: number; hit: boolean }[];
}

export interface VisitSequenceDetails {
  /** The limit the player picked for this attempt. */
  missLimit: number;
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

/**
 * Replays visits of `dartsPerVisit` darts at the targets in order: a visit with every dart a
 * hit moves on to the next target, any other visit repeats it. The miss that reaches the
 * player's limit starts over from the first target, mid-visit included. Throws that don't
 * follow the order are rejected.
 */
export function scoreVisitSequence(details: VisitSequenceDetails, config: VisitSequenceExercise['config']): ResultSummary {
  const { min, max } = config.missLimit;
  if (details.missLimit < min || details.missLimit > max) {
    throw new ScoringError(`Miss limit must be between ${min} and ${max}`);
  }
  let index = 0;
  let runMisses = 0;
  let visitDarts = 0;
  let visitClean = true;
  let hits = 0;
  let misses = 0;
  details.throws.forEach((t, i) => {
    const expected = config.targets[index];
    if (expected === undefined) throw new ScoringError(`Throw ${i + 1} comes after the last target`);
    if (t.target !== expected) throw new ScoringError(`Throw ${i + 1} is at ${t.target}; expected ${expected}`);
    visitDarts++;
    if (t.hit) {
      hits++;
    } else {
      misses++;
      runMisses++;
      visitClean = false;
      if (runMisses >= details.missLimit) {
        index = 0;
        runMisses = 0;
        visitDarts = 0;
        visitClean = true;
        return;
      }
    }
    if (visitDarts === config.dartsPerVisit) {
      if (visitClean) index++;
      visitDarts = 0;
      visitClean = true;
    }
  });
  const completed = index === config.targets.length;
  return { dartsThrown: details.throws.length, hits, misses, completed, goalMet: completed };
}
