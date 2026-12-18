export type ExerciseKind =
  | 'routine'
  | 'bull_rounds'
  | 'target_sequence'
  | 'visit_sequence'
  | 'checkout'
  | 'setup_doubles'
  | 'reflection';

interface ExerciseBase {
  id: string;
  title: string;
  /** Planned length, in seconds. */
  durationSec: number;
  description: string;
  goal?: string;
}

/** A timed step with no scoring: stretches, loose throwing. */
export interface RoutineExercise extends ExerciseBase {
  kind: 'routine';
  steps?: string[];
}

/** Rounds of darts thrown at the bull: each dart is a miss, an outer bull (25) or a bullseye (50). */
export interface BullRoundsExercise extends ExerciseBase {
  kind: 'bull_rounds';
  config: {
    rounds: number;
    dartsPerRound: number;
    /** Hits each round should reach. */
    minHitsPerRound: number;
    /** Total hits that meet the goal. */
    goalHits: number;
  };
}

/** Targets hit in order (around the clock): a miss stays on the same target. */
export interface TargetSequenceExercise extends ExerciseBase {
  kind: 'target_sequence';
  config: {
    targets: number[];
    /** `any`: single, double or treble all count; `double`: only the double ring. */
    ring: 'any' | 'double' | 'treble';
    /** Most misses that still meet the goal; absent: finishing is the goal. */
    maxMisses?: number;
  };
}

/**
 * Targets in order, a visit of darts at a time: a visit with every dart a hit moves on to the
 * next target, any other visit repeats it. Every miss counts towards a miss limit the player
 * picks; reaching it starts over from the first target.
 */
export interface VisitSequenceExercise extends ExerciseBase {
  kind: 'visit_sequence';
  config: {
    targets: number[];
    ring: 'any' | 'double' | 'treble';
    dartsPerVisit: number;
    /** The player picks the limit before the first dart, within these bounds. */
    missLimit: { default: number; min: number; max: number };
  };
}

/**
 * Checkouts: every total from `start` up to the one the player picks, finished in one visit
 * with the last dart a double. A finished total moves on to the next one; a bust or a visit
 * that does not finish repeats it. Totals three darts cannot finish (159, 162, …) are skipped.
 */
export interface CheckoutExercise extends ExerciseBase {
  kind: 'checkout';
  config: {
    start: number;
    /** The player picks the last total before the first dart, within these bounds. */
    finish: { default: number; min: number; max: number };
    dartsPerVisit: number;
  };
}

/**
 * Doubles after a setup: two darts at 20 that make 80 (one treble, one single), then the third
 * dart at the double in play. A hit moves on to the next double; a missed double, or a setup
 * that did not make 80, repeats it. The player picks the doubles before the first dart.
 */
export interface SetupDoublesExercise extends ExerciseBase {
  kind: 'setup_doubles';
  config: {
    setupScore: number;
    /** The doubles in order unless the player picks others. */
    targets: number[];
  };
}

/** End-of-session review: what went worst today, notes for next time. */
export interface ReflectionExercise extends ExerciseBase {
  kind: 'reflection';
}

export type Exercise =
  | RoutineExercise
  | BullRoundsExercise
  | TargetSequenceExercise
  | VisitSequenceExercise
  | CheckoutExercise
  | SetupDoublesExercise
  | ReflectionExercise;

export interface Stage {
  id: string;
  order: number;
  title: string;
  subtitle: string;
  durationMin: number;
  exercises: Exercise[];
}

export interface TrainingProgram {
  id: string;
  version: number;
  title: string;
  description: string;
  totalMinutes: number;
  stages: Stage[];
}
