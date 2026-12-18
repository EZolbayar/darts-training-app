/** Mirrors backend/src/program/program.types.ts and the sessions API. */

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
  durationSec: number;
  description: string;
  goal?: string;
}

export interface RoutineExercise extends ExerciseBase {
  kind: 'routine';
  steps?: string[];
}

export interface BullRoundsExercise extends ExerciseBase {
  kind: 'bull_rounds';
  config: { rounds: number; dartsPerRound: number; minHitsPerRound: number; goalHits: number };
}

export interface TargetSequenceExercise extends ExerciseBase {
  kind: 'target_sequence';
  config: { targets: number[]; ring: 'any' | 'double' | 'treble'; maxMisses?: number };
}

/** Visits of darts at targets in order; a clean visit moves on, the miss limit restarts the run. */
export interface VisitSequenceExercise extends ExerciseBase {
  kind: 'visit_sequence';
  config: {
    targets: number[];
    ring: 'any' | 'double' | 'treble';
    dartsPerVisit: number;
    missLimit: { default: number; min: number; max: number };
  };
}

/** Totals from `start` to the one the player picks, each finished in a visit on a double. */
export interface CheckoutExercise extends ExerciseBase {
  kind: 'checkout';
  config: {
    start: number;
    finish: { default: number; min: number; max: number };
    dartsPerVisit: number;
  };
}

/** Doubles in order, each thrown after two darts that make 80 (T20 and 20). */
export interface SetupDoublesExercise extends ExerciseBase {
  kind: 'setup_doubles';
  config: { setupScore: number; targets: number[] };
}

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

export type BullDart = 'miss' | 'outer' | 'inner';

/** T: treble 20, S: single 20, O: anything else (the setup darts); H, M: the double hit or missed. */
export type SetupDart = 'T' | 'S' | 'O' | 'H' | 'M';

export interface SequenceThrow {
  target: number;
  hit: boolean;
}

export type ResultInput =
  | { kind: 'routine'; exerciseId: string; durationSec?: number; details: { completed: boolean } }
  | { kind: 'bull_rounds'; exerciseId: string; durationSec?: number; details: { rounds: BullDart[][] } }
  | { kind: 'target_sequence'; exerciseId: string; durationSec?: number; details: { throws: SequenceThrow[] } }
  | {
      kind: 'visit_sequence';
      exerciseId: string;
      durationSec?: number;
      details: { missLimit: number; throws: SequenceThrow[] };
    }
  | {
      kind: 'checkout';
      exerciseId: string;
      durationSec?: number;
      /** Per visit: 0 when it did not finish the total, else the darts it took. */
      details: { finish: number; visits: number[] };
    }
  | {
      kind: 'setup_doubles';
      exerciseId: string;
      durationSec?: number;
      /** The doubles picked, in order, and every dart. */
      details: { targets: number[]; darts: SetupDart[] };
    }
  | {
      kind: 'reflection';
      exerciseId: string;
      durationSec?: number;
      details: { note?: string; focusExerciseId?: string };
    };

export type ResultDetails<K extends ExerciseKind> = Extract<ResultInput, { kind: K }>['details'];

export interface ResultSummary {
  dartsThrown: number;
  hits: number;
  misses: number;
  completed: boolean;
  goalMet: boolean;
}

export type SessionResult = ResultInput & ResultSummary;

/** A finished session as the app stores it; `serverId` once it has been uploaded. */
export interface LocalSession {
  clientId: string;
  serverId?: string;
  programId: string;
  startedAt: string;
  finishedAt?: string;
  reflection?: string;
  results: SessionResult[];
  syncedAt?: string;
  /** The server refused it (400): kept on the device, not retried. */
  syncError?: string;
}

/** What GET /sessions returns per item. */
export interface ServerSession {
  id: string;
  clientId: string;
  programId: string;
  startedAt: string;
  finishedAt: string | null;
  reflection: string | null;
  createdAt: string;
  results: (ResultSummary & {
    exerciseId: string;
    kind: ExerciseKind;
    durationSec: number | null;
    details: unknown;
  })[];
}

export interface User {
  id: string;
  email: string;
  name: string | null;
  createdAt: string;
}
