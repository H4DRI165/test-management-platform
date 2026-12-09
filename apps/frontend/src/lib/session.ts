import type { SystemRole } from '@tmp/shared';

export type SessionUser = {
  id: string;
  email: string;
  name: string;
  systemRole: SystemRole;
  createdAt: string;
};

export type SessionState =
  | { status: 'loading'; user: null; accessToken: null }
  | { status: 'anonymous'; user: null; accessToken: null }
  | { status: 'authenticated'; user: SessionUser; accessToken: string };

const LOADING: SessionState = { status: 'loading', user: null, accessToken: null };
const ANONYMOUS: SessionState = { status: 'anonymous', user: null, accessToken: null };

// In-memory only. Never written to localStorage or sessionStorage (XSS-readable).
let state: SessionState = LOADING;
const listeners = new Set<() => void>();

function publish(next: SessionState): void {
  if (next === state) return;
  state = next;
  for (const listener of listeners) listener();
}

/** Stable reference until the state changes, so it works with useSyncExternalStore. */
export function getSession(): SessionState {
  return state;
}

export function subscribeSession(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function setSession(user: SessionUser, accessToken: string): void {
  publish({ status: 'authenticated', user, accessToken });
}

export function clearSession(): void {
  publish(ANONYMOUS);
}

/** Back to "not known yet". Used by tests. */
export function resetSession(): void {
  publish(LOADING);
}
