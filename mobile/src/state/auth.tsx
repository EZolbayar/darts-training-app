import { createContext, use, useEffect, useState, type ReactNode } from 'react';

import { api } from '@/lib/api';
import { secureStorage } from '@/lib/secure-storage';
import type { User } from '@/lib/types';

const AUTH_KEY = 'auth.v1';

type AuthState =
  | { status: 'loading'; token: null; user: null }
  | { status: 'signedOut'; token: null; user: null }
  | { status: 'signedIn'; token: string; user: User };

interface AuthContextValue {
  state: AuthState;
  signIn(mode: 'login' | 'register', email: string, password: string, name?: string): Promise<void>;
  signOut(): Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>({ status: 'loading', token: null, user: null });

  useEffect(() => {
    secureStorage.get(AUTH_KEY)
      .then((raw) => {
        const saved = raw ? (JSON.parse(raw) as { token: string; user: User }) : null;
        setState(
          saved?.token
            ? { status: 'signedIn', token: saved.token, user: saved.user }
            : { status: 'signedOut', token: null, user: null },
        );
      })
      .catch(() => setState({ status: 'signedOut', token: null, user: null }));
  }, []);

  async function signIn(mode: 'login' | 'register', email: string, password: string, name?: string) {
    const res = mode === 'login' ? await api.login(email, password) : await api.register(email, password, name);
    await secureStorage.set(AUTH_KEY, JSON.stringify({ token: res.accessToken, user: res.user }));
    setState({ status: 'signedIn', token: res.accessToken, user: res.user });
  }

  async function signOut() {
    await secureStorage.remove(AUTH_KEY);
    setState({ status: 'signedOut', token: null, user: null });
  }

  return <AuthContext value={{ state, signIn, signOut }}>{children}</AuthContext>;
}

export function useAuth() {
  const value = use(AuthContext);
  if (!value) throw new Error('useAuth must be used inside AuthProvider');
  return value;
}
