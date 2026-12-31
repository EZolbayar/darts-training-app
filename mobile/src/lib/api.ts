import Constants from 'expo-constants';

import type {
  Challenge,
  ChallengeSettings,
  FriendsOverview,
  LocalSession,
  PlayerProfile,
  PublicUser,
  ResultInput,
  ServerSession,
  TrainingProgram,
  User,
  UserSearchResult,
} from '@/lib/types';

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
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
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
  register: (email: string, username: string, password: string, name?: string) =>
    request<AuthResponse>('/auth/register', { method: 'POST', body: { email, username, password, name } }).then(
      (r) => r.data,
    ),

  /** `login` is an email or a username. */
  login: (login: string, password: string) =>
    request<AuthResponse>('/auth/login', { method: 'POST', body: { login, password } }).then((r) => r.data),

  me: (token: string) => request<User>('/auth/me', { token }).then((r) => r.data),

  updateMe: (token: string, changes: { name?: string | null; username?: string }) =>
    request<User>('/auth/me', { method: 'PATCH', token, body: changes }).then((r) => r.data),

  changePassword: (token: string, currentPassword: string, newPassword: string) =>
    request<void>('/auth/password', { method: 'POST', token, body: { currentPassword, newPassword } }).then(
      () => undefined,
    ),

  searchUsers: (token: string, query: string) =>
    request<UserSearchResult[]>(`/users/search?q=${encodeURIComponent(query)}`, { token }).then((r) => r.data),

  profile: (token: string, userId: string) =>
    request<PlayerProfile>(`/users/${userId}/profile`, { token }).then((r) => r.data),

  friends: (token: string) => request<FriendsOverview>('/friends', { token }).then((r) => r.data),

  /** Accepted at once when the other player had already asked. */
  sendFriendRequest: (token: string, username: string) =>
    request<{ status: 'pending' | 'accepted'; id: string; user: PublicUser }>('/friends/requests', {
      method: 'POST',
      token,
      body: { username },
    }).then((r) => r.data),

  acceptFriendRequest: (token: string, id: string) =>
    request<void>(`/friends/requests/${id}/accept`, { method: 'POST', token }).then(() => undefined),

  /** Declines a request, or takes back one the player sent. */
  removeFriendRequest: (token: string, id: string) =>
    request<void>(`/friends/requests/${id}`, { method: 'DELETE', token }).then(() => undefined),

  removeFriend: (token: string, userId: string) =>
    request<void>(`/friends/${userId}`, { method: 'DELETE', token }).then(() => undefined),

  challenges: (token: string) => request<Challenge[]>('/challenges', { token }).then((r) => r.data),

  challenge: (token: string, id: string) => request<Challenge>(`/challenges/${id}`, { token }).then((r) => r.data),

  createChallenge: (token: string, body: { opponentId: string; exerciseId: string; settings: ChallengeSettings }) =>
    request<Challenge>('/challenges', { method: 'POST', token, body }).then((r) => r.data),

  submitChallengeEntry: (token: string, id: string, result: ResultInput) =>
    request<Challenge>(`/challenges/${id}/entry`, {
      method: 'POST',
      token,
      body: { kind: result.kind, exerciseId: result.exerciseId, durationSec: result.durationSec, details: result.details },
    }).then((r) => r.data),

  declineChallenge: (token: string, id: string) =>
    request<Challenge>(`/challenges/${id}/decline`, { method: 'POST', token }).then((r) => r.data),

  cancelChallenge: (token: string, id: string) =>
    request<Challenge>(`/challenges/${id}/cancel`, { method: 'POST', token }).then((r) => r.data),

  programs: () => request<TrainingProgram[]>('/programs', { timeoutMs: 8_000 }).then((r) => r.data),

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
