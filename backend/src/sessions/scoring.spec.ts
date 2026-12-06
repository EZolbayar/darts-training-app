import { BASIC_PROGRAM, findExercise } from '../program/program.data.js';
import type { BullRoundsExercise, TargetSequenceExercise, VisitSequenceExercise } from '../program/program.types.js';
import {
  ScoringError,
  scoreBullRounds,
  scoreTargetSequence,
  scoreVisitSequence,
  type BullDart,
} from './scoring.js';

const bull = findExercise(BASIC_PROGRAM.id, 'bull-90') as BullRoundsExercise;
const clock = findExercise(BASIC_PROGRAM.id, 'around-the-clock') as VisitSequenceExercise;
const doubles = findExercise(BASIC_PROGRAM.id, 'doubles-around') as TargetSequenceExercise;

function throwsFor(targets: number[], missesBefore: Record<number, number> = {}) {
  return targets.flatMap((target) => [
    ...Array.from({ length: missesBefore[target] ?? 0 }, () => ({ target, hit: false })),
    { target, hit: true },
  ]);
}

/** One visit at `target`: `true` for a hit, `false` for a miss, dart by dart. */
function visit(target: number, ...darts: boolean[]) {
  return darts.map((hit) => ({ target, hit }));
}

const clean = (target: number) => visit(target, true, true, true);

describe('scoreBullRounds', () => {
  it('counts outer and inner bulls as hits and meets the goal at 30 of 90', () => {
    const round: BullDart[] = ['inner', 'miss', 'miss'];
    const result = scoreBullRounds({ rounds: Array.from({ length: 30 }, () => round) }, bull.config);
    expect(result).toEqual({ dartsThrown: 90, hits: 30, misses: 60, completed: true, goalMet: true });
  });

  it('is not complete or met when stopped early with too few hits', () => {
    const result = scoreBullRounds({ rounds: [['outer', 'miss', 'miss']] }, bull.config);
    expect(result).toMatchObject({ dartsThrown: 3, hits: 1, completed: false, goalMet: false });
  });

  it('rejects a round with more darts than allowed', () => {
    expect(() => scoreBullRounds({ rounds: [['miss', 'miss', 'miss', 'miss']] }, bull.config)).toThrow(ScoringError);
  });
});

describe('scoreTargetSequence', () => {
  const limited = { ...doubles.config, maxMisses: 5 };

  it('meets a miss-limit goal with exactly that many misses', () => {
    const result = scoreTargetSequence({ throws: throwsFor(limited.targets, { 3: 2, 17: 3 }) }, limited);
    expect(result).toEqual({ dartsThrown: 25, hits: 20, misses: 5, completed: true, goalMet: true });
  });

  it('completes without meeting a miss-limit goal with one miss more', () => {
    const result = scoreTargetSequence({ throws: throwsFor(limited.targets, { 1: 6 }) }, limited);
    expect(result).toMatchObject({ completed: true, misses: 6, goalMet: false });
  });

  it('treats finishing as the goal when no miss limit is set (doubles)', () => {
    const result = scoreTargetSequence({ throws: throwsFor(doubles.config.targets, { 20: 12 }) }, doubles.config);
    expect(result).toMatchObject({ completed: true, misses: 12, goalMet: true });
  });

  it('rejects a throw at the wrong target', () => {
    expect(() => scoreTargetSequence({ throws: [{ target: 2, hit: true }] }, doubles.config)).toThrow(ScoringError);
  });

  it('rejects throws after the last target', () => {
    const throws = [...throwsFor(doubles.config.targets), { target: 20, hit: true }];
    expect(() => scoreTargetSequence({ throws }, doubles.config)).toThrow('after the last target');
  });
});

describe('scoreVisitSequence (around the clock)', () => {
  const all = clock.config.targets;

  it('completes and meets the goal with three hits on every sector', () => {
    const result = scoreVisitSequence({ missLimit: 5, throws: all.flatMap(clean) }, clock.config);
    expect(result).toEqual({ dartsThrown: 60, hits: 60, misses: 0, completed: true, goalMet: true });
  });

  it('repeats a sector after a visit with a miss, its hits notwithstanding', () => {
    const missed = visit(1, true, false, true);
    expect(() => scoreVisitSequence({ missLimit: 5, throws: [...missed, ...clean(2)] }, clock.config)).toThrow(
      'expected 1',
    );
    const result = scoreVisitSequence({ missLimit: 5, throws: [...missed, ...all.flatMap(clean)] }, clock.config);
    expect(result).toEqual({ dartsThrown: 63, hits: 62, misses: 1, completed: true, goalMet: true });
  });

  it('starts over from sector 1 on the miss that reaches the limit, mid-visit', () => {
    // Limit 2: one miss at sector 2, then the second miss on the first dart of the retry.
    const throws = [...clean(1), ...visit(2, false, true, true), ...visit(2, false)];
    expect(() => scoreVisitSequence({ missLimit: 2, throws: [...throws, ...clean(2)] }, clock.config)).toThrow(
      'expected 1',
    );
    const result = scoreVisitSequence({ missLimit: 2, throws: [...throws, ...clean(1)] }, clock.config);
    expect(result).toEqual({ dartsThrown: 10, hits: 8, misses: 2, completed: false, goalMet: false });
  });

  it('gives a fresh miss count after starting over', () => {
    const throws = [...visit(1, false, false), ...visit(1, false, true, true), ...clean(1), ...clean(2)];
    expect(scoreVisitSequence({ missLimit: 2, throws }, clock.config)).toMatchObject({ misses: 3, completed: false });
  });

  it('rejects a miss limit outside the program bounds', () => {
    expect(() => scoreVisitSequence({ missLimit: 0, throws: [] }, clock.config)).toThrow(ScoringError);
    expect(() => scoreVisitSequence({ missLimit: 21, throws: [] }, clock.config)).toThrow('between 1 and 20');
  });

  it('rejects throws after the last sector', () => {
    const throws = [...all.flatMap(clean), { target: 20, hit: true }];
    expect(() => scoreVisitSequence({ missLimit: 5, throws }, clock.config)).toThrow('after the last target');
  });
});
