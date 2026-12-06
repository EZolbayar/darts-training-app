/** Web build (preview only): localStorage instead of the SQLite key-value store. */
export const Keys = {
  sessions: 'sessions.v1',
  activeTraining: 'activeTraining.v1',
  program: 'program.v1',
  lastSyncAt: 'lastSyncAt.v1',
  missLimits: 'missLimits.v1',
} as const;

export function readJson<T>(key: string): T | null {
  const raw = globalThis.localStorage?.getItem(key);
  if (raw == null) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export function writeJson(key: string, value: unknown): void {
  globalThis.localStorage?.setItem(key, JSON.stringify(value));
}

export function removeKey(key: string): void {
  globalThis.localStorage?.removeItem(key);
}
