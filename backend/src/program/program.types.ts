export type ExerciseKind = 'routine' | 'bull_rounds' | 'target_sequence' | 'reflection';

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

/** End-of-session review: what went worst today, notes for next time. */
export interface ReflectionExercise extends ExerciseBase {
  kind: 'reflection';
}

export type Exercise = RoutineExercise | BullRoundsExercise | TargetSequenceExercise | ReflectionExercise;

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
