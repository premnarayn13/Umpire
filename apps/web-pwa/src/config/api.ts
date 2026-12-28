import { UserSession } from '../data/types';

export const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL ?? '').replace(/\/+$/, '');
export const SESSION_STORAGE_KEY = 'umpier_auth_session_v1';

export function apiUrl(path: string): string {
  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  return `${API_BASE_URL}${cleanPath}`;
}

export function readStoredSession(): UserSession | null {
  try {
    const raw = localStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as UserSession;
    return parsed?.userId ? parsed : null;
  } catch {
    return null;
  }
}

export function saveStoredSession(session: UserSession | null): void {
  try {
    if (!session) {
      localStorage.removeItem(SESSION_STORAGE_KEY);
    } else {
      localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
    }
  } catch {
    // ignore storage quota errors
  }
}

export async function refreshStoredSession(): Promise<UserSession | null> {
  const current = readStoredSession();
  if (!current?.refreshToken) return current;
  try {
    const res = await fetch(apiUrl('/api/v1/auth/refresh'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken: current.refreshToken }),
    });
    if (!res.ok) return current;
    const data = await res.json();
    const updated: UserSession = {
      userId: data.user.userId,
      displayName: data.user.displayName,
      email: data.user.email ?? undefined,
      isGuest: Boolean(data.user.isGuest),
      accessToken: data.accessToken,
      refreshToken: data.refreshToken,
      loggedInAt: current.loggedInAt ?? new Date().toISOString(),
    };
    saveStoredSession(updated);
    return updated;
  } catch {
    return current;
  }
}

export async function authFetch(path: string, init: RequestInit = {}): Promise<Response> {
  let session = readStoredSession();
  const headers = new Headers(init.headers);
  if (session?.accessToken && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${session.accessToken}`);
  }
  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  let res = await fetch(apiUrl(path), { ...init, headers });
  if (res.status === 401 && session?.refreshToken) {
    session = await refreshStoredSession();
    if (session?.accessToken) {
      headers.set('Authorization', `Bearer ${session.accessToken}`);
      res = await fetch(apiUrl(path), { ...init, headers });
    }
  }
  return res;
}
