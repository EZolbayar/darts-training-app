import Storage from 'expo-sqlite/kv-store';

/** Small JSON documents kept on the device (SQLite key-value store). */
export const Keys = {
  sessions: 'sessions.v1',
  activeTraining: 'activeTraining.v1',
  program: 'program.v1',
  lastSyncAt: 'lastSyncAt.v1',
  /** The miss limit last picked per exercise id. */
  missLimits: 'missLimits.v1',
} as const;

export function readJson<T>(key: string): T | null {
  const raw = Storage.getItemSync(key);
  if (raw == null) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export function writeJson(key: string, value: unknown): void {
  Storage.setItemSync(key, JSON.stringify(value));
}

export function removeKey(key: string): void {
  Storage.removeItemSync(key);
}
