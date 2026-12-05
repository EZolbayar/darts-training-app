import { randomUUID } from 'expo-crypto';

import { Keys, readJson, removeKey, writeJson } from '@/lib/storage';
import type { ResultInput } from '@/lib/types';

/** A training in progress, saved after every dart so closing the app loses nothing. */
export interface ActiveTraining {
  clientId: string;
  programId: string;
  /** Exercises in the order they are done: the whole program, or one exercise. */
  exerciseIds: string[];
  index: number;
  startedAt: string;
  results: Record<string, ResultInput>;
  /** Seconds spent on each exercise so far. */
  durations: Record<string, number>;
}

export function newTraining(programId: string, exerciseIds: string[]): ActiveTraining {
  return {
    clientId: randomUUID(),
    programId,
    exerciseIds,
    index: 0,
    startedAt: new Date().toISOString(),
    results: {},
    durations: {},
  };
}

export function loadActiveTraining(): ActiveTraining | null {
  return readJson<ActiveTraining>(Keys.activeTraining);
}

export function saveActiveTraining(training: ActiveTraining): void {
  writeJson(Keys.activeTraining, training);
}

export function clearActiveTraining(): void {
  removeKey(Keys.activeTraining);
}
