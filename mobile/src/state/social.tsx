import { useFocusEffect } from 'expo-router';
import { createContext, use, useCallback, useEffect, useRef, useState, type ReactNode } from 'react';

import { ApiError, api } from '@/lib/api';
import { Keys, readJson, writeJson } from '@/lib/storage';
import type { Challenge, FriendsOverview, ResultInput } from '@/lib/types';
import { useAuth } from '@/state/auth';

/** A challenge entry played on this phone and not yet accepted by the server. */
interface PendingEntry {
  challengeId: string;
  userId: string;
  result: ResultInput;
}

interface SocialContextValue {
  friends: FriendsOverview | null;
  /** Sent and received, newest first. */
  challenges: Challenge[] | null;
  loading: boolean;
  error: string | null;
  /** Sends entries still waiting, then loads friends and challenges again. */
  refresh(): Promise<void>;
  /** An API call with the player's token; a 401 signs out. */
  call<T>(fn: (token: string) => Promise<T>): Promise<T>;
  /** Keeps a challenge the server just returned. */
  putChallenge(challenge: Challenge): void;
  /**
   * Sends a played entry. Without a connection it is kept and sent on the next refresh;
   * a refusal from the server comes back as its message.
   */
  submitEntry(challengeId: string, result: ResultInput): Promise<string | null>;
  /** Challenges whose entry from this player is waiting to be sent. */
  pendingEntries: ReadonlySet<string>;
  /** Why the server refused an entry, by challenge id. */
  entryErrors: Readonly<Record<string, string>>;
}

const SocialContext = createContext<SocialContextValue | null>(null);

const message = (error: unknown) => (error instanceof Error ? error.message : 'Алдаа гарлаа');

function readOutbox(): PendingEntry[] {
  const saved = readJson<PendingEntry[]>(Keys.challengeOutbox);
  return Array.isArray(saved) ? saved : [];
}

function upsert(list: Challenge[], challenge: Challenge): Challenge[] {
  return [challenge, ...list.filter((c) => c.id !== challenge.id)].sort((a, b) =>
    b.createdAt.localeCompare(a.createdAt),
  );
}

export function SocialProvider({ children }: { children: ReactNode }) {
  const { state, expire } = useAuth();
  const token = state.status === 'signedIn' ? state.token : null;
  const userId = state.status === 'signedIn' ? state.user.id : null;

  // Kept with the account they belong to, so another sign-in never shows them.
  const [friendsState, setFriendsState] = useState<{ userId: string; data: FriendsOverview } | null>(null);
  const [challengesState, setChallengesState] = useState<{ userId: string; list: Challenge[] } | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [outbox, setOutbox] = useState<PendingEntry[]>(readOutbox);
  const [entryErrors, setEntryErrors] = useState<Record<string, string>>({});

  const friends = friendsState && friendsState.userId === userId ? friendsState.data : null;
  const challenges = challengesState && challengesState.userId === userId ? challengesState.list : null;

  function saveOutbox(next: PendingEntry[]) {
    writeJson(Keys.challengeOutbox, next);
    setOutbox(next);
  }

  async function call<T>(fn: (token: string) => Promise<T>): Promise<T> {
    if (!token) throw new ApiError(401, 'Нэвтэрнэ үү');
    try {
      return await fn(token);
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) await expire();
      throw e;
    }
  }

  function putChallenge(challenge: Challenge) {
    if (!userId) return;
    setChallengesState((s) => ({ userId, list: upsert(s?.userId === userId ? s.list : [], challenge) }));
  }

  /** Sends one waiting entry: true when it is settled (accepted or refused), false to try later. */
  async function send(entry: PendingEntry): Promise<boolean> {
    try {
      putChallenge(await call((t) => api.submitChallengeEntry(t, entry.challengeId, entry.result)));
    } catch (e) {
      // No connection, the server down, or signed out: keep it for later.
      if (!(e instanceof ApiError) || e.status === 0 || e.status === 401 || e.status >= 500) return false;
      setEntryErrors((errors) => ({ ...errors, [entry.challengeId]: e.message }));
    }
    saveOutbox(readOutbox().filter((p) => !(p.challengeId === entry.challengeId && p.userId === entry.userId)));
    return true;
  }

  async function submitEntry(challengeId: string, result: ResultInput): Promise<string | null> {
    if (!userId) return 'Нэвтэрнэ үү';
    const entry = { challengeId, userId, result };
    saveOutbox([...readOutbox().filter((p) => !(p.challengeId === challengeId && p.userId === userId)), entry]);
    setEntryErrors(({ [challengeId]: _old, ...rest }) => rest);
    const settled = await send(entry);
    return settled ? null : 'Сервертэй холбогдож чадсангүй. Дараа автоматаар илгээнэ.';
  }

  async function refresh() {
    if (!token || !userId) return;
    setLoading(true);
    try {
      for (const entry of readOutbox().filter((p) => p.userId === userId)) {
        if (!(await send(entry))) break;
      }
      const [nextFriends, nextChallenges] = await call((t) => Promise.all([api.friends(t), api.challenges(t)]));
      setFriendsState({ userId, data: nextFriends });
      setChallengesState({ userId, list: nextChallenges });
      setError(null);
    } catch (e) {
      setError(message(e));
    } finally {
      setLoading(false);
    }
  }

  const pendingEntries = new Set(outbox.filter((p) => p.userId === userId).map((p) => p.challengeId));

  return (
    <SocialContext
      value={{
        friends,
        challenges,
        loading,
        error,
        refresh,
        call,
        putChallenge,
        submitEntry,
        pendingEntries,
        entryErrors,
      }}>
      {children}
    </SocialContext>
  );
}

export function useSocial() {
  const value = use(SocialContext);
  if (!value) throw new Error('useSocial must be used inside SocialProvider');
  return value;
}

/**
 * Runs `run` each time the screen comes into focus, with the latest props and state, and again when
 * another account signs in. Waits while the saved sign-in is still being read (a page opened by link).
 */
export function useOnFocus(run: () => void) {
  const { state } = useAuth();
  const account = state.status === 'loading' ? undefined : (state.user?.id ?? null);
  const latest = useRef(run);
  useEffect(() => {
    latest.current = run;
  });
  useFocusEffect(
    useCallback(() => {
      if (account !== undefined) latest.current();
    }, [account]),
  );
}
