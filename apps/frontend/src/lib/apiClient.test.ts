import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, apiGet, apiPost, apiPostNoContent, restoreSession } from './apiClient';
import { getSession, resetSession, setSession, type SessionUser } from './session';

const USER: SessionUser = {
  id: 'user-1',
  email: 'qa@example.com',
  name: 'Quinn',
  systemRole: 'USER',
  createdAt: '2026-12-09T00:00:00.000Z',
};

const fetchMock = vi.fn<typeof fetch>();

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function errorResponse(status: number, code: string): Response {
  return jsonResponse(status, { error: { code, message: `${code} message`, requestId: 'req-1' } });
}

function refreshOk(accessToken: string): Response {
  return jsonResponse(200, { data: { user: USER, accessToken } });
}

function isRefresh(input: RequestInfo | URL): boolean {
  return String(input).endsWith('/auth/refresh');
}

function callAt(index: number): {
  url: string;
  method: string | undefined;
  headers: Headers;
  body: unknown;
} {
  const call = fetchMock.mock.calls[index];
  if (!call) throw new Error(`No fetch call at index ${index}`);
  const [input, init] = call;
  return {
    url: String(input),
    method: init?.method,
    headers: new Headers(init?.headers),
    body: init?.body,
  };
}

function refreshCalls(): number {
  return fetchMock.mock.calls.filter(([input]) => isRefresh(input)).length;
}

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
  resetSession();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('apiGet', () => {
  it('sends the Bearer token from the session and returns data', async () => {
    setSession(USER, 'token-1');
    fetchMock.mockResolvedValue(jsonResponse(200, { data: { status: 'ok' } }));

    await expect(apiGet<{ status: string }>('/health')).resolves.toEqual({ status: 'ok' });

    const call = callAt(0);
    expect(call.url).toBe('/api/v1/health');
    expect(call.headers.get('Authorization')).toBe('Bearer token-1');
    expect(call.headers.get('Accept')).toBe('application/json');
  });

  it('sends no Authorization header without a session', async () => {
    fetchMock.mockResolvedValue(jsonResponse(200, { data: { status: 'ok' } }));
    await apiGet('/health');
    expect(callAt(0).headers.get('Authorization')).toBeNull();
  });

  it('throws an ApiError built from the error envelope', async () => {
    fetchMock.mockResolvedValue(errorResponse(404, 'NOT_FOUND'));
    const promise = apiGet('/nope');
    await expect(promise).rejects.toBeInstanceOf(ApiError);
    await expect(promise).rejects.toMatchObject({
      code: 'NOT_FOUND',
      status: 404,
      requestId: 'req-1',
    });
  });

  it('throws NETWORK_ERROR when fetch fails', async () => {
    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'));
    await expect(apiGet('/health')).rejects.toMatchObject({ code: 'NETWORK_ERROR', status: 0 });
  });
});

describe('refresh on 401', () => {
  it('refreshes once, then retries the request with the new token', async () => {
    setSession(USER, 'token-1');
    fetchMock.mockImplementation(async (input, init) => {
      if (isRefresh(input)) return refreshOk('token-2');
      const auth = new Headers(init?.headers).get('Authorization');
      return auth === 'Bearer token-2'
        ? jsonResponse(200, { data: { value: 42 } })
        : errorResponse(401, 'UNAUTHENTICATED');
    });

    await expect(apiGet<{ value: number }>('/projects')).resolves.toEqual({ value: 42 });

    expect(fetchMock).toHaveBeenCalledTimes(3);
    const refresh = callAt(1);
    expect(refresh.url).toBe('/api/v1/auth/refresh');
    expect(refresh.method).toBe('POST');
    expect(refresh.headers.get('X-Requested-With')).toBe('tmp-web');
    expect(refresh.headers.get('Authorization')).toBeNull();
    expect(callAt(2).headers.get('Authorization')).toBe('Bearer token-2');
    expect(getSession().accessToken).toBe('token-2');
  });

  it('shares one refresh between parallel requests', async () => {
    setSession(USER, 'token-1');
    fetchMock.mockImplementation(async (input, init) => {
      if (isRefresh(input)) {
        await new Promise((resolve) => setTimeout(resolve, 10));
        return refreshOk('token-2');
      }
      const auth = new Headers(init?.headers).get('Authorization');
      return auth === 'Bearer token-2'
        ? jsonResponse(200, { data: { ok: true } })
        : errorResponse(401, 'UNAUTHENTICATED');
    });

    await Promise.all([apiGet('/a'), apiGet('/b')]);

    expect(refreshCalls()).toBe(1);
    expect(fetchMock).toHaveBeenCalledTimes(5);
  });

  it('clears the session and throws the original 401 when the refresh fails', async () => {
    setSession(USER, 'token-1');
    fetchMock.mockImplementation(async (input) =>
      isRefresh(input)
        ? errorResponse(401, 'INVALID_REFRESH_TOKEN')
        : errorResponse(401, 'UNAUTHENTICATED'),
    );

    await expect(apiGet('/projects')).rejects.toMatchObject({
      code: 'UNAUTHENTICATED',
      status: 401,
    });

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(getSession().status).toBe('anonymous');
  });

  it('retries only once when the retry is rejected again', async () => {
    setSession(USER, 'token-1');
    fetchMock.mockImplementation(async (input) =>
      isRefresh(input) ? refreshOk('token-2') : errorResponse(401, 'UNAUTHENTICATED'),
    );

    await expect(apiGet('/projects')).rejects.toMatchObject({ status: 401 });

    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(getSession().status).toBe('authenticated');
  });

  it('does not refresh or send a token for public calls', async () => {
    setSession(USER, 'token-1');
    fetchMock.mockResolvedValue(errorResponse(401, 'INVALID_CREDENTIALS'));

    await expect(
      apiPost('/auth/login', { email: 'a@b.co', password: 'x' }, { authenticated: false }),
    ).rejects.toMatchObject({ code: 'INVALID_CREDENTIALS' });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(callAt(0).headers.get('Authorization')).toBeNull();
  });
});

describe('apiPostNoContent', () => {
  it('sends a JSON body and accepts 204', async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 204 }));

    await expect(apiPostNoContent('/users/me/password', { a: 1 })).resolves.toBeUndefined();

    const call = callAt(0);
    expect(call.method).toBe('POST');
    expect(call.body).toBe('{"a":1}');
    expect(call.headers.get('Content-Type')).toBe('application/json');
  });
});

describe('restoreSession', () => {
  it('stores the user and token from the refresh response', async () => {
    fetchMock.mockResolvedValue(refreshOk('token-9'));

    await restoreSession();

    const session = getSession();
    expect(session.status).toBe('authenticated');
    expect(session.accessToken).toBe('token-9');
    expect(session.user?.email).toBe('qa@example.com');
    expect(callAt(0).headers.get('X-Requested-With')).toBe('tmp-web');
  });

  it('ends anonymous when there is no valid refresh cookie', async () => {
    fetchMock.mockResolvedValue(errorResponse(401, 'INVALID_REFRESH_TOKEN'));
    await restoreSession();
    expect(getSession().status).toBe('anonymous');
  });

  it('ends anonymous when the server is unreachable', async () => {
    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'));
    await restoreSession();
    expect(getSession().status).toBe('anonymous');
  });
});
