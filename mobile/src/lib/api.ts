import Constants from 'expo-constants';

import type { LocalSession, ServerSession, TrainingProgram, User } from '@/lib/types';

/**
 * The NestJS API: EXPO_PUBLIC_API_URL (mobile/.env, or eas.json for builds).
 * Unset in development, it is the computer running Metro on port 3000, which
 * is where `npm run start:dev` in backend/ listens; that works from Expo Go on
 * a phone on the same Wi-Fi.
 */
function resolveApiUrl(): string {
  const configured = process.env.EXPO_PUBLIC_API_URL;
  if (configured) return configured.replace(/\/$/, '');
  const metroHost = Constants.expoConfig?.hostUri?.split(':')[0];
  return `http://${metroHost ?? 'localhost'}:3000`;
}

export const API_URL = resolveApiUrl();

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'DELETE';
  body?: unknown;
  token?: string | null;
  timeoutMs?: number;
}

async function request<T>(path: string, { method = 'GET', body, token, timeoutMs = 15_000 }: RequestOptions = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, {
      method,
      headers: {
        Accept: 'application/json',
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });
  } catch {
    throw new ApiError(0, 'Сервертэй холбогдож чадсангүй');
  } finally {
    clearTimeout(timer);
  }
  if (res.status === 204) return { status: res.status, data: undefined as T };
  const data = await res.json().catch(() => undefined);
  if (!res.ok) {
    // Validation errors come as "field: message"; the screens show the message alone.
    const messages: string[] = Array.isArray(data?.message) ? data.message : [data?.message ?? `HTTP ${res.status}`];
    const message = messages.map((m) => String(m).replace(/^[\w.]+: /, '')).join('\n');
    throw new ApiError(res.status, message);
  }
  return { status: res.status, data: data as T };
}

export interface AuthResponse {
  accessToken: string;
  expiresIn: number;
  user: User;
}

export const api = {
  register: (email: string, password: string, name?: string) =>
    request<AuthResponse>('/auth/register', { method: 'POST', body: { email, password, name } }).then((r) => r.data),

  login: (email: string, password: string) =>
    request<AuthResponse>('/auth/login', { method: 'POST', body: { email, password } }).then((r) => r.data),

  me: (token: string) => request<User>('/auth/me', { token }).then((r) => r.data),

  currentProgram: () => request<TrainingProgram>('/programs/current', { timeoutMs: 8_000 }).then((r) => r.data),

  uploadSession: (token: string, session: LocalSession) =>
    request<ServerSession>('/sessions', {
      method: 'POST',
      token,
      body: {
        clientId: session.clientId,
        programId: session.programId,
        startedAt: session.startedAt,
        finishedAt: session.finishedAt,
        reflection: session.reflection,
        results: session.results.map(({ kind, exerciseId, durationSec, details }) => ({
          kind,
          exerciseId,
          durationSec,
          details,
        })),
      },
    }).then((r) => r.data),

  listSessions: (token: string, cursor?: string | null) =>
    request<{ items: ServerSession[]; nextCursor: string | null }>(
      `/sessions?limit=100${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ''}`,
      { token },
    ).then((r) => r.data),

  deleteSession: (token: string, id: string) =>
    request<void>(`/sessions/${id}`, { method: 'DELETE', token }).then(() => undefined),
};
