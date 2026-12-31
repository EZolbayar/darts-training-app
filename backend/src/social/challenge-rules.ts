import type { Exercise } from '../program/program.types.js';
import { replayVisitSequence, ScoringError, type BullDart, type ResultSummary } from '../sessions/scoring.js';
import type { ExerciseResultInput } from '../sessions/sessions.schemas.js';

/** The exercises two players can race or score against each other on. */
export const CHALLENGE_KINDS: ReadonlySet<Exercise['kind']> = new Set([
  'bull_rounds',
  'target_sequence',
  'visit_sequence',
  'checkout',
  'setup_doubles',
]);

/** What an exercise lets a player pick, fixed by the challenge so both play the same thing. */
export interface ChallengeSettings {
  /** Checkout: the last total. */
  finish?: number;
  /** Sectors around the board: misses before starting over. */
  missLimit?: number;
  /** Doubles after 80: the doubles, in order. */
  targets?: number[];
}

/** The settings for this exercise, the program's defaults for what is left out; throws when out of bounds. */
export function challengeSettings(exercise: Exercise, requested: ChallengeSettings): ChallengeSettings {
  switch (exercise.kind) {
    case 'checkout': {
      const { default: fallback, min, max } = exercise.config.finish;
      const finish = requested.finish ?? fallback;
      if (finish < min || finish > max) throw new ScoringError(`Finish must be between ${min} and ${max}`);
      return { finish };
    }
    case 'visit_sequence': {
      const { default: fallback, min, max } = exercise.config.missLimit;
      const missLimit = requested.missLimit ?? fallback;
      if (missLimit < min || missLimit > max) throw new ScoringError(`Miss limit must be between ${min} and ${max}`);
      return { missLimit };
    }
    case 'setup_doubles': {
      const targets = requested.targets ?? exercise.config.targets;
      if (new Set(targets).size !== targets.length) throw new ScoringError('Each double may be picked once');
      return { targets };
    }
    case 'bull_rounds':
    case 'target_sequence':
      return {};
    default:
      throw new ScoringError(`${exercise.id} cannot be a challenge`);
  }
}

/** The result was played with the challenge's settings. */
export function usesSettings(settings: ChallengeSettings, input: ExerciseResultInput): boolean {
  if (input.kind === 'checkout') return input.details.finish === settings.finish;
  if (input.kind === 'visit_sequence') return input.details.missLimit === settings.missLimit;
  if (input.kind === 'setup_doubles') {
    const { targets } = input.details;
    return targets.length === settings.targets?.length && targets.every((t, i) => t === settings.targets?.[i]);
  }
  return true;
}

const BULL_POINTS: Record<BullDart, number> = { miss: 0, outer: 25, inner: 50 };

export interface EntryScore {
  dartsThrown: number;
  hits: number;
  misses: number;
  completed: boolean;
  /** Targets cleared or totals finished. */
  progress: number;
  /** Bull points; 0 for the races. */
  points: number;
}

export function entryScore(exercise: Exercise, input: ExerciseResultInput, summary: ResultSummary): EntryScore {
  const { dartsThrown, hits, misses, completed } = summary;
  const base = { dartsThrown, hits, misses, completed };
  if (input.kind === 'bull_rounds') {
    const points = input.details.rounds.flat().reduce((sum, dart) => sum + BULL_POINTS[dart], 0);
    return { ...base, progress: hits, points };
  }
  if (input.kind === 'visit_sequence' && exercise.kind === 'visit_sequence') {
    return { ...base, progress: replayVisitSequence(input.details, exercise.config).index, points: 0 };
  }
  // Around the doubles, checkouts and doubles after 80: each hit clears a target.
  return { ...base, progress: hits, points: 0 };
}

/**
 * Above 0 when `a` wins, below 0 when `b` wins, 0 for a draw. Bull: more points. The rest
 * are races: finishing beats not finishing, then fewer darts; unfinished, further along wins,
 * then fewer darts.
 */
export function compareEntries(
  kind: Exercise['kind'],
  a: Pick<EntryScore, 'dartsThrown' | 'completed' | 'progress' | 'points'>,
  b: Pick<EntryScore, 'dartsThrown' | 'completed' | 'progress' | 'points'>,
): number {
  if (kind === 'bull_rounds') return a.points - b.points;
  if (a.completed !== b.completed) return a.completed ? 1 : -1;
  if (!a.completed && a.progress !== b.progress) return a.progress - b.progress;
  return b.dartsThrown - a.dartsThrown;
}
