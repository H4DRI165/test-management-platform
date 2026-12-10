import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { clearSession, getSession, resetSession, setSession } from '../../../lib/session';
import { errorResponse, jsonResponse, requestAt, TEST_USER } from '../../../test/http';
import { signIn, signOut, signUp } from './authApi';

const fetchMock = vi.fn<typeof fetch>();

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
  resetSession();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('signIn', () => {
  it('stores the session and sends no token', async () => {
    setSession(TEST_USER, 'old-token');
    fetchMock.mockResolvedValue(
      jsonResponse(200, { data: { user: TEST_USER, accessToken: 'token-1' } }),
    );

    await signIn({ email: TEST_USER.email, password: 'secret-password' });

    expect(getSession()).toEqual({
      status: 'authenticated',
      user: TEST_USER,
      accessToken: 'token-1',
    });
    const call = requestAt(fetchMock.mock.calls, 0);
    expect(call.url).toBe('/api/v1/auth/login');
    expect(call.method).toBe('POST');
    expect(call.headers.get('Authorization')).toBeNull();
  });

  it('throws the API error, makes one request and stays anonymous', async () => {
    clearSession();
    fetchMock.mockResolvedValue(errorResponse(401, 'INVALID_CREDENTIALS'));

    await expect(
      signIn({ email: TEST_USER.email, password: 'wrong-password' }),
    ).rejects.toMatchObject({
      code: 'INVALID_CREDENTIALS',
      status: 401,
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(getSession().status).toBe('anonymous');
  });

  it('rejects a malformed success payload', async () => {
    fetchMock.mockResolvedValue(jsonResponse(200, { data: { user: TEST_USER } }));

    await expect(
      signIn({ email: TEST_USER.email, password: 'secret-password' }),
    ).rejects.toMatchObject({
      code: 'INVALID_RESPONSE',
    });
    expect(getSession().status).not.toBe('authenticated');
  });
});

describe('signUp', () => {
  it('posts the new account and stores no session', async () => {
    fetchMock.mockResolvedValue(jsonResponse(201, { data: { user: TEST_USER } }));
    const input = { email: TEST_USER.email, name: TEST_USER.name, password: 'long-enough-pass' };

    await signUp(input);

    const call = requestAt(fetchMock.mock.calls, 0);
    expect(call.url).toBe('/api/v1/auth/register');
    const sent: unknown = JSON.parse(String(call.body));
    expect(sent).toEqual(input);
    expect(getSession().status).not.toBe('authenticated');
  });
});

describe('signOut', () => {
  it('calls logout with the CSRF header and clears the session', async () => {
    setSession(TEST_USER, 'token-1');
    fetchMock.mockResolvedValue(new Response(null, { status: 204 }));

    await signOut();

    const call = requestAt(fetchMock.mock.calls, 0);
    expect(call.url).toBe('/api/v1/auth/logout');
    expect(call.headers.get('X-Requested-With')).toBe('tmp-web');
    expect(getSession().status).toBe('anonymous');
  });

  it('clears the session even when the server is unreachable', async () => {
    setSession(TEST_USER, 'token-1');
    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'));

    await expect(signOut()).resolves.toBeUndefined();
    expect(getSession().status).toBe('anonymous');
  });
});
