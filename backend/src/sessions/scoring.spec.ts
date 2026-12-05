import { BASIC_PROGRAM, findExercise } from '../program/program.data.js';
import type { BullRoundsExercise, TargetSequenceExercise } from '../program/program.types.js';
import { ScoringError, scoreBullRounds, scoreTargetSequence, type BullDart } from './scoring.js';

const bull = findExercise(BASIC_PROGRAM.id, 'bull-90') as BullRoundsExercise;
const clock = findExercise(BASIC_PROGRAM.id, 'around-the-clock') as TargetSequenceExercise;
const doubles = findExercise(BASIC_PROGRAM.id, 'doubles-around') as TargetSequenceExercise;

function throwsFor(targets: number[], missesBefore: Record<number, number> = {}) {
  return targets.flatMap((target) => [
    ...Array.from({ length: missesBefore[target] ?? 0 }, () => ({ target, hit: false })),
    { target, hit: true },
  ]);
}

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
  it('meets the around-the-clock goal with five misses', () => {
    const result = scoreTargetSequence({ throws: throwsFor(clock.config.targets, { 3: 2, 17: 3 }) }, clock.config);
    expect(result).toEqual({ dartsThrown: 25, hits: 20, misses: 5, completed: true, goalMet: true });
  });

  it('completes without meeting the goal with six misses', () => {
    const result = scoreTargetSequence({ throws: throwsFor(clock.config.targets, { 1: 6 }) }, clock.config);
    expect(result).toMatchObject({ completed: true, misses: 6, goalMet: false });
  });

  it('treats finishing as the goal when no miss limit is set (doubles)', () => {
    const result = scoreTargetSequence({ throws: throwsFor(doubles.config.targets, { 20: 12 }) }, doubles.config);
    expect(result).toMatchObject({ completed: true, misses: 12, goalMet: true });
  });

  it('rejects a throw at the wrong target', () => {
    expect(() => scoreTargetSequence({ throws: [{ target: 2, hit: true }] }, clock.config)).toThrow(ScoringError);
  });

  it('rejects throws after the last target', () => {
    const throws = [...throwsFor(clock.config.targets), { target: 20, hit: true }];
    expect(() => scoreTargetSequence({ throws }, clock.config)).toThrow('after the last target');
  });
});
