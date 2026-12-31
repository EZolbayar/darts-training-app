import { randomUUID } from 'expo-crypto';

import { Keys, readJson, removeKey, writeJson } from '@/lib/storage';
import type {
  ChallengeSettings,
  CheckoutExercise,
  ResultInput,
  SetupDoublesExercise,
  VisitSequenceExercise,
} from '@/lib/types';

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
  /** Played for a challenge: its settings are fixed and the result goes to it when finished. */
  challenge?: { id: string; settings: ChallengeSettings; opponent: string };
}

export function newTraining(
  programId: string,
  exerciseIds: string[],
  challenge?: ActiveTraining['challenge'],
): ActiveTraining {
  return {
    ...(challenge ? { challenge } : {}),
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

/** The miss limit the player picked last time for this exercise, else the program's default. */
export function preferredMissLimit(exercise: VisitSequenceExercise): number {
  const { default: fallback, min, max } = exercise.config.missLimit;
  const saved = readJson<Record<string, number>>(Keys.missLimits)?.[exercise.id];
  return typeof saved === 'number' && saved >= min && saved <= max ? saved : fallback;
}

export function rememberMissLimit(exerciseId: string, missLimit: number): void {
  writeJson(Keys.missLimits, { ...readJson<Record<string, number>>(Keys.missLimits), [exerciseId]: missLimit });
}

/** The checkout total the player picked last time for this exercise, else the program's default. */
export function preferredCheckoutFinish(exercise: CheckoutExercise): number {
  const { default: fallback, min, max } = exercise.config.finish;
  const saved = readJson<Record<string, number>>(Keys.checkoutFinish)?.[exercise.id];
  return typeof saved === 'number' && saved >= min && saved <= max ? saved : fallback;
}

export function rememberCheckoutFinish(exerciseId: string, finish: number): void {
  writeJson(Keys.checkoutFinish, { ...readJson<Record<string, number>>(Keys.checkoutFinish), [exerciseId]: finish });
}

/** The doubles the player picked last time for this exercise, else the program's order. */
export function preferredDoubleTargets(exercise: SetupDoublesExercise): number[] {
  const saved = readJson<Record<string, number[]>>(Keys.doubleTargets)?.[exercise.id];
  const valid =
    Array.isArray(saved) &&
    saved.length > 0 &&
    new Set(saved).size === saved.length &&
    saved.every((n) => Number.isInteger(n) && n >= 1 && n <= 20);
  return valid ? saved : exercise.config.targets;
}

export function rememberDoubleTargets(exerciseId: string, targets: number[]): void {
  writeJson(Keys.doubleTargets, { ...readJson<Record<string, number[]>>(Keys.doubleTargets), [exerciseId]: targets });
}
