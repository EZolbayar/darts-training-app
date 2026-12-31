import { findExercise } from '../program/program.data.js';
import type { Exercise } from '../program/program.types.js';
import { ScoringError } from '../sessions/scoring.js';
import type { ExerciseResultInput } from '../sessions/sessions.schemas.js';
import { summarize } from '../sessions/sessions.service.js';
import { challengeSettings, compareEntries, entryScore, usesSettings } from './challenge-rules.js';

const exercise = (programId: string, id: string) => findExercise(programId, id) as Exercise;
const entry = (completed: boolean, progress: number, dartsThrown: number, points = 0) => ({
  completed,
  progress,
  dartsThrown,
  points,
});

describe('challenge rules', () => {
  it('fixes the settings an exercise lets the player pick, with the defaults left out', () => {
    expect(challengeSettings(exercise('checkout-v1', 'checkout-61'), {})).toEqual({ finish: 100 });
    expect(challengeSettings(exercise('checkout-v1', 'checkout-61'), { finish: 63 })).toEqual({ finish: 63 });
    expect(() => challengeSettings(exercise('checkout-v1', 'checkout-61'), { finish: 60 })).toThrow(ScoringError);
    expect(challengeSettings(exercise('basic-v1', 'around-the-clock'), {})).toEqual({ missLimit: 5 });
    expect(() => challengeSettings(exercise('basic-v1', 'around-the-clock'), { missLimit: 21 })).toThrow(
      'Miss limit must be between 1 and 20',
    );
    const doubles = exercise('doubles80-v1', 'doubles-80');
    expect(challengeSettings(doubles, { targets: [16, 8] })).toEqual({ targets: [16, 8] });
    expect(() => challengeSettings(doubles, { targets: [16, 16] })).toThrow(ScoringError);
    expect(challengeSettings(exercise('basic-v1', 'bull-90'), { finish: 63 })).toEqual({});
    expect(() => challengeSettings(exercise('basic-v1', 'wrist-stretch'), {})).toThrow('cannot be a challenge');
  });

  it('checks a result was played with the challenge settings', () => {
    const doubles = (targets: number[]): ExerciseResultInput => ({
      kind: 'setup_doubles',
      exerciseId: 'doubles-80',
      details: { targets, darts: [] },
    });
    expect(usesSettings({ targets: [16, 8] }, doubles([16, 8]))).toBe(true);
    expect(usesSettings({ targets: [16, 8] }, doubles([8, 16]))).toBe(false);
    expect(usesSettings({ targets: [16, 8] }, doubles([16]))).toBe(false);
    const checkout: ExerciseResultInput = {
      kind: 'checkout',
      exerciseId: 'checkout-61',
      details: { finish: 70, visits: [] },
    };
    expect(usesSettings({ finish: 70 }, checkout)).toBe(true);
    expect(usesSettings({ finish: 63 }, checkout)).toBe(false);
  });

  it('scores bull in points and sectors around the board by how far the player got', () => {
    const bull = exercise('basic-v1', 'bull-90');
    const bullInput: ExerciseResultInput = {
      kind: 'bull_rounds',
      exerciseId: 'bull-90',
      details: { rounds: [['inner', 'outer', 'miss'], ['inner', 'inner', 'miss']] },
    };
    expect(entryScore(bull, bullInput, summarize(bull, bullInput))).toMatchObject({ points: 175, progress: 4 });

    const clock = exercise('basic-v1', 'around-the-clock');
    // A clean visit at 1, then a visit at 2 with a miss: one sector cleared.
    const throws = [1, 1, 1].map((target) => ({ target, hit: true }));
    const clockInput: ExerciseResultInput = {
      kind: 'visit_sequence',
      exerciseId: 'around-the-clock',
      details: { missLimit: 5, throws: [...throws, { target: 2, hit: true }, { target: 2, hit: false }] },
    };
    expect(entryScore(clock, clockInput, summarize(clock, clockInput))).toMatchObject({
      progress: 1,
      hits: 4,
      completed: false,
    });
  });

  it('decides bull by points and the races by finishing, then darts or progress', () => {
    expect(compareEntries('bull_rounds', entry(true, 30, 90, 1500), entry(true, 40, 90, 1450))).toBeGreaterThan(0);
    expect(compareEntries('bull_rounds', entry(true, 30, 90, 1500), entry(true, 30, 90, 1500))).toBe(0);
    // Finished beats unfinished, however few darts.
    expect(compareEntries('checkout', entry(false, 5, 10), entry(true, 3, 40))).toBeLessThan(0);
    // Both finished: fewer darts.
    expect(compareEntries('setup_doubles', entry(true, 20, 70), entry(true, 20, 80))).toBeGreaterThan(0);
    // Neither finished: further along, then fewer darts.
    expect(compareEntries('target_sequence', entry(false, 12, 90), entry(false, 10, 40))).toBeGreaterThan(0);
    expect(compareEntries('visit_sequence', entry(false, 10, 50), entry(false, 10, 40))).toBeLessThan(0);
    expect(compareEntries('checkout', entry(true, 3, 9), entry(true, 3, 9))).toBe(0);
  });
});
