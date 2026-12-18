import type { CheckoutExercise, ResultSummary } from '@/lib/types';

/**
 * Checkout rules, the same as backend/src/sessions/scoring.ts (the server scores again on
 * upload). A result keeps one entry per visit: 0 when it did not finish the total, else the
 * darts the finish took.
 */

/** A dart, for the suggested finishes: S1-S20, D1-D20, T1-T20, SB (25) or DB (50). */
export type Dart = string;

const NUMBERS = Array.from({ length: 20 }, (_, i) => 20 - i);
const DART_SCORES = [...new Set([25, 50, ...NUMBERS.flatMap((n) => [n, 2 * n, 3 * n])])];
const DOUBLE_FINISHES = new Set([50, ...NUMBERS.map((n) => 2 * n)]);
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

/** A total three darts cannot finish: 159, 162, 163, 165, 166, 168, 169. */
export const isBogey = (total: number) => fewestCheckoutDarts(total) > 3;

/** The totals to finish, in order: `start` to `finish`, the bogey numbers left out. */
export function checkoutTargets(start: number, finish: number): number[] {
  const targets: number[] = [];
  for (let n = start; n <= finish; n++) if (!isBogey(n)) targets.push(n);
  return targets;
}

export interface TargetTally {
  visits: number;
  checkouts: number;
  /** Darts of the visits that finished it. */
  checkoutDarts: number;
}

export interface CheckoutProgress extends ResultSummary {
  targets: number[];
  /** Index into `targets` of the total in play; `targets.length` once all are done. */
  index: number;
  /** The last visit: its total and the darts the finish took, 0 when it did not finish. */
  lastVisit: { target: number; darts: number } | null;
  visits: number;
  tally: Record<number, TargetTally>;
  /** Finishes by the darts they took. */
  byDarts: Record<number, number>;
}

/** Replays the visits the way `scoreCheckout` on the server does, with what the screens show. */
export function replayCheckout(
  visits: number[],
  config: CheckoutExercise['config'],
  finish: number,
): CheckoutProgress {
  const targets = checkoutTargets(config.start, finish);
  const tally: Record<number, TargetTally> = {};
  const byDarts: Record<number, number> = {};
  let index = 0;
  let lastVisit: CheckoutProgress['lastVisit'] = null;
  let checkouts = 0;
  let failed = 0;
  let darts = 0;

  // A training saved by a build that kept darts instead of visits has none: start it afresh.
  for (const visit of Array.isArray(visits) ? visits : []) {
    const target = targets[index];
    if (target === undefined) break;
    const t = (tally[target] ??= { visits: 0, checkouts: 0, checkoutDarts: 0 });
    t.visits++;
    lastVisit = { target, darts: visit };
    if (visit > 0) {
      t.checkouts++;
      t.checkoutDarts += visit;
      byDarts[visit] = (byDarts[visit] ?? 0) + 1;
      checkouts++;
      darts += visit;
      index++;
    } else {
      failed++;
      darts += config.dartsPerVisit;
    }
  }

  const completed = index === targets.length;
  return {
    targets,
    index,
    lastVisit,
    visits: checkouts + failed,
    tally,
    byDarts,
    dartsThrown: darts,
    hits: checkouts,
    misses: failed,
    completed,
    goalMet: completed,
  };
}

/** How a dart reads on screen: 20, D16, T19, 25, 50. */
export function dartLabel(dart: Dart): string {
  if (dart === 'SB') return '25';
  if (dart === 'DB') return '50';
  return dart[0] === 'S' ? dart.slice(1) : dart;
}

function dartScore(dart: Dart): number {
  if (dart === 'SB') return 25;
  if (dart === 'DB') return 50;
  const n = Number(dart.slice(1));
  return dart[0] === 'T' ? 3 * n : dart[0] === 'D' ? 2 * n : n;
}

/** Darts to set up a finish, easiest first: high trebles, singles, the bull, low trebles. */
const SETUP: { dart: Dart; cost: number }[] = [
  ...NUMBERS.map((n) => ({ dart: `T${n}`, cost: n >= 10 ? 20 - n : 22 - n })),
  ...NUMBERS.map((n) => ({ dart: `S${n}`, cost: 3 + (20 - n) * 0.3 })),
  { dart: 'SB', cost: 9 },
  ...NUMBERS.map((n) => ({ dart: `D${n}`, cost: 14 + (20 - n) * 0.3 })),
  { dart: 'DB', cost: 20 },
];
/** Doubles to finish on, best first. */
const FINISH_ORDER = ['D20', 'D16', 'D8', 'D18', 'D12', 'D10', 'D14', 'D4', 'D6', 'D2', 'DB'];
const FINISHES = new Map<number, { dart: Dart; cost: number }>();
[...FINISH_ORDER, ...NUMBERS.map((n) => `D${n}`)].forEach((dart) => {
  const score = dartScore(dart);
  if (!FINISHES.has(score)) FINISHES.set(score, { dart, cost: FINISHES.size * 2 });
});

const suggestions = new Map<string, Dart[] | null>();

/** A common way to finish `remaining` with `dartsLeft` darts, fewest darts first; null if none. */
export function suggestCheckout(remaining: number, dartsLeft: number): Dart[] | null {
  const key = `${remaining}:${dartsLeft}`;
  if (suggestions.has(key)) return suggestions.get(key)!;
  let best: { darts: Dart[]; cost: number } | null = null;
  for (let count = 1; count <= dartsLeft && !best; count++) {
    const search = (left: number, setup: Dart[], cost: number) => {
      if (setup.length === count - 1) {
        const finish = FINISHES.get(left);
        if (finish && (!best || cost + finish.cost < best.cost)) {
          best = { darts: [...setup, finish.dart], cost: cost + finish.cost };
        }
        return;
      }
      for (const s of SETUP) {
        const after = left - dartScore(s.dart);
        if (after >= 2) search(after, [...setup, s.dart], cost + s.cost);
      }
    };
    search(remaining, [], 0);
  }
  const result = (best as { darts: Dart[] } | null)?.darts ?? null;
  suggestions.set(key, result);
  return result;
}
