import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  clearSession,
  getSession,
  resetSession,
  setSession,
  subscribeSession,
  type SessionUser,
} from './session';

const USER: SessionUser = {
  id: 'user-1',
  email: 'qa@example.com',
  name: 'Quinn',
  systemRole: 'USER',
  createdAt: '2026-12-09T00:00:00.000Z',
};

beforeEach(() => {
  resetSession();
});

describe('session store', () => {
  it('starts in the loading state', () => {
    expect(getSession()).toEqual({ status: 'loading', user: null, accessToken: null });
  });

  it('setSession stores the user and token', () => {
    setSession(USER, 'token-1');
    expect(getSession()).toEqual({ status: 'authenticated', user: USER, accessToken: 'token-1' });
  });

  it('clearSession moves to anonymous', () => {
    setSession(USER, 'token-1');
    clearSession();
    expect(getSession()).toEqual({ status: 'anonymous', user: null, accessToken: null });
  });

  it('notifies subscribers until they unsubscribe', () => {
    const listener = vi.fn();
    const unsubscribe = subscribeSession(listener);

    setSession(USER, 'token-1');
    expect(listener).toHaveBeenCalledTimes(1);

    unsubscribe();
    clearSession();
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('keeps the same snapshot and stays quiet when nothing changes', () => {
    const listener = vi.fn();
    const unsubscribe = subscribeSession(listener);

    clearSession();
    const first = getSession();
    clearSession();

    expect(getSession()).toBe(first);
    expect(listener).toHaveBeenCalledTimes(1);
    unsubscribe();
  });
});
