import type { ResultSummary, SetupDart } from '@/lib/types';

/**
 * Doubles after a setup of 80, the same rules as `scoreSetupDoubles` in
 * backend/src/sessions/scoring.ts (the server scores again on upload): two darts at 20 that
 * make 80 (one treble, one single), then, only after 80, one dart at the double in play.
 */

/** The two setup darts make 80: one treble 20 and one single 20. */
export const makesEighty = (a: SetupDart, b: SetupDart) => (a === 'T' && b === 'S') || (a === 'S' && b === 'T');

export const setupLabel = (dart: SetupDart) => (dart === 'T' ? 'T20' : dart === 'S' ? '20' : '—');

export type SetupVisitOutcome = 'hit' | 'miss' | 'short';

export interface SetupVisit {
  target: number;
  darts: SetupDart[];
  /** The double hit, the double missed, or no 80 to throw at it. */
  outcome: SetupVisitOutcome;
}

export interface DoubleTally {
  /** Darts thrown at this double, each after an 80. */
  attempts: number;
  hits: number;
}

export interface SetupDoublesProgress extends ResultSummary {
  targets: number[];
  /** Index into `targets` of the double in play; `targets.length` once all are hit. */
  index: number;
  /** Darts of the visit in progress. */
  visit: SetupDart[];
  /** The two setup darts made 80: the next dart goes at the double. */
  atDouble: boolean;
  /** The last finished visit, while no dart of the next one is in. */
  lastVisit: SetupVisit | null;
  visits: number;
  /** Visits with both setup darts in, the one at the double included. */
  setupVisits: number;
  /** Of those, the setups that made 80. */
  setups: number;
  /** Setup darts, and how many of them were treble 20. */
  setupDarts: number;
  trebles: number;
  tally: Record<number, DoubleTally>;
}

export function replaySetupDoubles(darts: SetupDart[], targets: number[]): SetupDoublesProgress {
  const tally: Record<number, DoubleTally> = {};
  let index = 0;
  let visit: SetupDart[] = [];
  let lastVisit: SetupVisit | null = null;
  let visits = 0;
  let setups = 0;
  let setupDarts = 0;
  let trebles = 0;
  let hits = 0;
  let misses = 0;
  let thrown = 0;

  for (const dart of darts) {
    const target = targets[index];
    if (target === undefined) break;
    thrown++;
    visit = [...visit, dart];
    if (visit.length <= 2) {
      setupDarts++;
      if (dart === 'T') trebles++;
      if (visit.length === 1) {
        lastVisit = null;
        continue;
      }
      if (makesEighty(visit[0], visit[1])) {
        setups++;
        continue;
      }
      visits++;
      misses++;
      lastVisit = { target, darts: visit, outcome: 'short' };
      visit = [];
      continue;
    }
    const t = (tally[target] ??= { attempts: 0, hits: 0 });
    t.attempts++;
    visits++;
    if (dart === 'H') {
      t.hits++;
      hits++;
      index++;
    } else {
      misses++;
    }
    lastVisit = { target, darts: visit, outcome: dart === 'H' ? 'hit' : 'miss' };
    visit = [];
  }

  const completed = targets.length > 0 && index === targets.length;
  return {
    targets,
    index,
    visit,
    atDouble: visit.length === 2,
    lastVisit,
    visits,
    setupVisits: visits + (visit.length === 2 ? 1 : 0),
    setups,
    setupDarts,
    trebles,
    tally,
    dartsThrown: thrown,
    hits,
    misses,
    completed,
    goalMet: completed,
  };
}

/** Darts at the doubles, after an 80: how many and how many hit. */
export function doubleAttempts(progress: Pick<SetupDoublesProgress, 'tally'>): { attempts: number; hits: number } {
  return Object.values(progress.tally).reduce(
    (sum, t) => ({ attempts: sum.attempts + t.attempts, hits: sum.hits + t.hits }),
    { attempts: 0, hits: 0 },
  );
}
