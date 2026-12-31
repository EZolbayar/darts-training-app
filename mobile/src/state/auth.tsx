import { createContext, use, useEffect, useRef, useState, type ReactNode } from 'react';

import { ApiError, api } from '@/lib/api';
import { secureStorage } from '@/lib/secure-storage';
import type { User } from '@/lib/types';

const AUTH_KEY = 'auth.v1';

const EXPIRED_NOTICE = 'Нэвтрэх хугацаа дууссан. Дахин нэвтэрнэ үү.';

type AuthState =
  | { status: 'loading'; token: null; user: null }
  | { status: 'signedOut'; token: null; user: null }
  | { status: 'signedIn'; token: string; user: User };

interface AuthContextValue {
  state: AuthState;
  /** Why the app signed out on its own (the server refused the token); cleared on the next sign-in. */
  notice: string | null;
  /** `login` is the email (register) or the email or username (login). */
  signIn(
    mode: 'login' | 'register',
    login: string,
    password: string,
    profile?: { username: string; name?: string },
  ): Promise<void>;
  /** The account changed on the server (profile edit): keep the saved copy in step. */
  setUser(user: User): Promise<void>;
  signOut(): Promise<void>;
  /** The server answered 401 to this token (expired, or the account is gone): sign out and say so. */
  expire(): Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const signedOut: AuthState = { status: 'signedOut', token: null, user: null };

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>({ status: 'loading', token: null, user: null });
  const [notice, setNotice] = useState<string | null>(null);
  // The token in use, for checks that finish after the user signed out or in again.
  const tokenRef = useRef<string | null>(null);

  function apply(next: AuthState) {
    tokenRef.current = next.token;
    setState(next);
  }

  async function save(token: string, user: User) {
    await secureStorage.set(AUTH_KEY, JSON.stringify({ token, user }));
  }

  useEffect(() => {
    void (async () => {
      let saved: { token: string; user: User } | null = null;
      try {
        const raw = await secureStorage.get(AUTH_KEY);
        saved = raw ? (JSON.parse(raw) as { token: string; user: User }) : null;
      } catch {
        // Unreadable: start signed out.
      }
      if (!saved?.token) {
        apply(signedOut);
        return;
      }
      // Offline-first: signed in at once with the saved account, then checked with the server.
      apply({ status: 'signedIn', token: saved.token, user: saved.user });
      try {
        const user = await api.me(saved.token);
        if (tokenRef.current !== saved.token) return;
        apply({ status: 'signedIn', token: saved.token, user });
        await save(saved.token, user);
      } catch (error) {
        if (error instanceof ApiError && error.status === 401 && tokenRef.current === saved.token) await expire();
        // Anything else (no network, server down): stay signed in; the next sync tries again.
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function signIn(
    mode: 'login' | 'register',
    login: string,
    password: string,
    profile?: { username: string; name?: string },
  ) {
    const res =
      mode === 'login'
        ? await api.login(login, password)
        : await api.register(login, profile?.username ?? '', password, profile?.name);
    await save(res.accessToken, res.user);
    setNotice(null);
    apply({ status: 'signedIn', token: res.accessToken, user: res.user });
  }

  async function setUser(user: User) {
    const token = tokenRef.current;
    if (!token) return;
    await save(token, user);
    apply({ status: 'signedIn', token, user });
  }

  async function signOut() {
    await secureStorage.remove(AUTH_KEY);
    setNotice(null);
    apply(signedOut);
  }

  async function expire() {
    if (!tokenRef.current) return;
    await secureStorage.remove(AUTH_KEY);
    setNotice(EXPIRED_NOTICE);
    apply(signedOut);
  }

  return <AuthContext value={{ state, notice, signIn, setUser, signOut, expire }}>{children}</AuthContext>;
}

export function useAuth() {
  const value = use(AuthContext);
  if (!value) throw new Error('useAuth must be used inside AuthProvider');
  return value;
}
