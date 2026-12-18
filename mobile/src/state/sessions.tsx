import { createContext, use, useEffect, useRef, useState, type ReactNode } from 'react';

import { ApiError, api } from '@/lib/api';
import { Keys, readJson, writeJson } from '@/lib/storage';
import type { LocalSession, ServerSession, SessionResult } from '@/lib/types';
import { useAuth } from '@/state/auth';

/**
 * On the device, with the account it belongs to (undefined: recorded signed out, and adopted by
 * the next account that syncs). Another account's sessions stay on the device but are hidden.
 */
export type StoredSession = LocalSession & { ownerId?: string };

interface SessionsContextValue {
  sessions: StoredSession[];
  addSession(session: LocalSession): void;
  deleteSession(clientId: string): Promise<void>;
  sync(): Promise<void>;
  syncing: boolean;
  lastSyncAt: string | null;
  syncError: string | null;
  /** Sessions of the signed-in account (or recorded signed out) not uploaded yet. */
  unsyncedCount: number;
}

const SessionsContext = createContext<SessionsContextValue | null>(null);

const byNewest = (a: LocalSession, b: LocalSession) => b.startedAt.localeCompare(a.startedAt);

function fromServer(session: ServerSession, ownerId: string): StoredSession {
  return {
    clientId: session.clientId,
    serverId: session.id,
    ownerId,
    programId: session.programId,
    startedAt: session.startedAt,
    finishedAt: session.finishedAt ?? undefined,
    reflection: session.reflection ?? undefined,
    syncedAt: new Date().toISOString(),
    results: session.results.map(
      (r) =>
        ({
          ...r,
          durationSec: r.durationSec ?? undefined,
        }) as SessionResult,
    ),
  };
}

export function SessionsProvider({ children }: { children: ReactNode }) {
  const { state: auth, expire } = useAuth();
  const [sessions, setSessions] = useState<StoredSession[]>(() => readJson<StoredSession[]>(Keys.sessions) ?? []);
  const [syncing, setSyncing] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [lastSyncAt, setLastSyncAt] = useState<string | null>(() => readJson<string>(Keys.lastSyncAt));
  // Sync runs across awaits: it reads and writes the latest list, not the one it started with.
  const sessionsRef = useRef(sessions);
  const syncingRef = useRef(false);

  function update(fn: (list: StoredSession[]) => StoredSession[]) {
    const next = fn(sessionsRef.current).sort(byNewest);
    sessionsRef.current = next;
    writeJson(Keys.sessions, next);
    setSessions(next);
  }

  const userId = auth.status === 'signedIn' ? auth.user.id : undefined;
  const token = auth.status === 'signedIn' ? auth.token : null;
  const mine = (s: StoredSession) => !s.ownerId || s.ownerId === userId;

  async function sync() {
    if (!token || !userId || syncingRef.current) return;
    syncingRef.current = true;
    setSyncing(true);
    try {
      for (const session of sessionsRef.current.filter((s) => mine(s) && !s.serverId && !s.syncError)) {
        try {
          const uploaded = await api.uploadSession(token, session);
          update((list) =>
            list.map((s) =>
              s.clientId === session.clientId
                ? { ...s, ownerId: userId, serverId: uploaded.id, syncedAt: new Date().toISOString() }
                : s,
            ),
          );
        } catch (error) {
          if (!(error instanceof ApiError && error.status === 400)) throw error;
          update((list) => list.map((s) => (s.clientId === session.clientId ? { ...s, syncError: error.message } : s)));
        }
      }

      const remote: ServerSession[] = [];
      let cursor: string | null = null;
      do {
        const page = await api.listSessions(token, cursor);
        remote.push(...page.items);
        cursor = page.nextCursor;
      } while (cursor && remote.length < 2000);

      update((list) => {
        const known = new Set(list.map((s) => s.clientId));
        return [...list, ...remote.filter((s) => !known.has(s.clientId)).map((s) => fromServer(s, userId))];
      });
      const now = new Date().toISOString();
      writeJson(Keys.lastSyncAt, now);
      setLastSyncAt(now);
      setSyncError(null);
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        setSyncError(null);
        await expire();
      } else {
        setSyncError(error instanceof Error ? error.message : 'Синк амжилтгүй боллоо');
      }
    } finally {
      syncingRef.current = false;
      setSyncing(false);
    }
  }

  // Sync when the app starts signed in and right after signing in.
  useEffect(() => {
    if (token) void sync();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  function addSession(session: LocalSession) {
    update((list) => [...list.filter((s) => s.clientId !== session.clientId), { ...session, ownerId: userId }]);
    if (token) void sync();
  }

  async function deleteSession(clientId: string) {
    const session = sessionsRef.current.find((s) => s.clientId === clientId);
    if (!session) return;
    if (session.serverId) {
      if (!token) throw new Error('Серверээс устгахын тулд нэвтэрнэ үү');
      try {
        await api.deleteSession(token, session.serverId);
      } catch (error) {
        if (error instanceof ApiError && error.status === 401) {
          await expire();
          throw new Error('Нэвтрэх хугацаа дууссан. Дахин нэвтэрч байж серверээс устгана.');
        }
        if (!(error instanceof ApiError && error.status === 404)) throw error;
      }
    }
    update((list) => list.filter((s) => s.clientId !== clientId));
  }

  const visible = sessions.filter(mine);
  const unsyncedCount = visible.filter((s) => !s.serverId && !s.syncError).length;

  return (
    <SessionsContext
      value={{
        sessions: visible,
        addSession,
        deleteSession,
        sync,
        syncing,
        lastSyncAt,
        syncError,
        unsyncedCount,
      }}>
      {children}
    </SessionsContext>
  );
}

export function useSessions() {
  const value = use(SessionsContext);
  if (!value) throw new Error('useSessions must be used inside SessionsProvider');
  return value;
}
