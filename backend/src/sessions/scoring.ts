import type {
  BullRoundsExercise,
  CheckoutExercise,
  TargetSequenceExercise,
  VisitSequenceExercise,
} from '../program/program.types.js';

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
  const { index: _index, ...summary } = replayVisitSequence(details, config);
  return summary;
}

/** `scoreVisitSequence` plus `index`: the targets cleared when the throws ran out. */
export function replayVisitSequence(
  details: VisitSequenceDetails,
  config: VisitSequenceExercise['config'],
): ResultSummary & { index: number } {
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
  return { dartsThrown: details.throws.length, hits, misses, completed, goalMet: completed, index };
}

export interface CheckoutDetails {
  /** The last total the player picked. */
  finish: number;
  /** One entry per visit: 0 when it did not finish the total, else the darts it took. */
  visits: number[];
}

const numbered = Array.from({ length: 20 }, (_, i) => [i + 1, 2 * (i + 1), 3 * (i + 1)]).flat();
const DART_SCORES = [...new Set([25, 50, ...numbered])];
const DOUBLE_FINISHES = new Set([50, ...Array.from({ length: 20 }, (_, i) => 2 * (i + 1))]);
const fewest = new Map<number, number>();

/** Fewest darts that finish `total` with the last on a double; Infinity when three cannot. */
export function fewestCheckoutDarts(total: number): number {
  let darts = fewest.get(total);
  if (darts === undefined) {
    if (DOUBLE_FINISHES.has(total)) darts = 1;
    else if (DART_SCORES.some((a) => DOUBLE_FINISHES.has(total - a))) darts = 2;
    else if (DART_SCORES.some((a) => DART_SCORES.some((b) => DOUBLE_FINISHES.has(total - a - b)))) darts = 3;
    else darts = Infinity;
    fewest.set(total, darts);
  }
  return darts;
}

/** The totals to finish, in order: `start` to `finish`, leaving out those three darts cannot finish. */
export function checkoutTargets(start: number, finish: number): number[] {
  const targets: number[] = [];
  for (let n = start; n <= finish; n++) if (fewestCheckoutDarts(n) <= 3) targets.push(n);
  return targets;
}

/**
 * Replays the visits at each total in turn: a finished visit moves on to the next total, any
 * other repeats it and counts as a full visit of darts. Hits are finished totals, misses
 * visits that did not finish. A finish in fewer darts than the total allows is rejected.
 */
export function scoreCheckout(details: CheckoutDetails, config: CheckoutExercise['config']): ResultSummary {
  const { min, max } = config.finish;
  if (details.finish < min || details.finish > max) {
    throw new ScoringError(`Finish must be between ${min} and ${max}`);
  }
  const targets = checkoutTargets(config.start, details.finish);
  let index = 0;
  let checkouts = 0;
  let failed = 0;
  let darts = 0;
  details.visits.forEach((visit, i) => {
    const target = targets[index];
    if (target === undefined) throw new ScoringError(`Visit ${i + 1} comes after the last checkout`);
    if (visit > config.dartsPerVisit) {
      throw new ScoringError(`Visit ${i + 1} has ${visit} darts; at most ${config.dartsPerVisit} allowed`);
    }
    if (visit === 0) {
      failed++;
      darts += config.dartsPerVisit;
      return;
    }
    if (visit < fewestCheckoutDarts(target)) {
      throw new ScoringError(`Visit ${i + 1}: ${target} cannot be finished in ${visit} darts`);
    }
    checkouts++;
    darts += visit;
    index++;
  });
  const completed = index === targets.length;
  return { dartsThrown: darts, hits: checkouts, misses: failed, completed, goalMet: completed };
}

/** T: treble 20, S: single 20, O: anything else (the two setup darts); H, M: the double hit or missed. */
export type SetupDart = 'T' | 'S' | 'O' | 'H' | 'M';

export interface SetupDoublesDetails {
  /** The doubles the player picked, in order. */
  targets: number[];
  darts: SetupDart[];
}

/** The two setup darts make 80: one treble 20 and one single 20. */
export const makesEighty = (a: SetupDart, b: SetupDart) => (a === 'T' && b === 'S') || (a === 'S' && b === 'T');

/**
 * Replays the visits: two setup darts, then, only when they made 80, one dart at the double in
 * play. A hit moves on to the next double; a missed double or a setup short of 80 repeats it.
 * Hits are doubles hit, misses visits that did not move on.
 */
export function scoreSetupDoubles(details: SetupDoublesDetails): ResultSummary {
  const { targets, darts } = details;
  if (new Set(targets).size !== targets.length) throw new ScoringError('Each double may be picked once');
  let index = 0;
  let setup: SetupDart[] = [];
  let hits = 0;
  let misses = 0;
  darts.forEach((dart, i) => {
    if (index >= targets.length) throw new ScoringError(`Dart ${i + 1} comes after the last double`);
    const atDouble = setup.length === 2;
    if (atDouble !== (dart === 'H' || dart === 'M')) {
      throw new ScoringError(`Dart ${i + 1} is ${dart}; expected ${atDouble ? 'H or M' : 'T, S or O'}`);
    }
    if (!atDouble) {
      setup.push(dart);
      if (setup.length === 2 && !makesEighty(setup[0], setup[1])) {
        misses++;
        setup = [];
      }
      return;
    }
    setup = [];
    if (dart === 'H') {
      hits++;
      index++;
    } else {
      misses++;
    }
  });
  const completed = index === targets.length;
  return { dartsThrown: darts.length, hits, misses, completed, goalMet: completed };
}
