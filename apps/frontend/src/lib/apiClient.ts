import { CSRF_HEADER, CSRF_HEADER_VALUE } from '@tmp/shared';
import { clearSession, getSession, setSession, type SessionUser } from './session';

export class ApiError extends Error {
  constructor(
    public readonly code: string,
    public readonly status: number,
    message: string,
    public readonly requestId?: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export type RequestOptions = {
  /**
   * Default true. Set false for public calls (login, register): no token is sent
   * and a 401 does not trigger a refresh.
   */
  authenticated?: boolean;
};

type Method = 'GET' | 'POST' | 'PATCH';

const API_BASE = '/api/v1';
// Endpoints that rely on the refresh cookie also need the CSRF header.
const CSRF_PATHS = new Set(['/auth/refresh', '/auth/logout']);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function parseSessionUser(value: unknown): SessionUser | null {
  if (!isRecord(value)) return null;
  const { id, email, name, systemRole, createdAt } = value;
  if (
    typeof id === 'string' &&
    typeof email === 'string' &&
    typeof name === 'string' &&
    typeof createdAt === 'string' &&
    (systemRole === 'ADMIN' || systemRole === 'USER')
  ) {
    return { id, email, name, systemRole, createdAt };
  }
  return null;
}

/** Reads `{ user }` from the `data` of a profile response. */
export function parseUserPayload(data: unknown): SessionUser | null {
  return isRecord(data) ? parseSessionUser(data.user) : null;
}

/** Reads `{ user, accessToken }` from the `data` of a login or refresh response. */
export function parseAuthPayload(data: unknown): { user: SessionUser; accessToken: string } | null {
  if (!isRecord(data)) return null;
  const user = parseSessionUser(data.user);
  const accessToken = data.accessToken;
  if (!user || typeof accessToken !== 'string' || accessToken === '') return null;
  return { user, accessToken };
}

function toApiError(response: Response, payload: unknown): ApiError {
  const envelope = isRecord(payload) ? payload.error : undefined;
  const error = isRecord(envelope) ? envelope : null;
  if (!error) return new ApiError('UNREACHABLE', response.status, 'Cannot reach the server');
  return new ApiError(
    typeof error.code === 'string' ? error.code : 'UNKNOWN',
    response.status,
    typeof error.message === 'string' ? error.message : 'Request failed',
    typeof error.requestId === 'string' ? error.requestId : undefined,
  );
}

async function rawFetch(
  method: Method,
  path: string,
  body: unknown,
  token: string | null,
): Promise<Response> {
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;
  if (CSRF_PATHS.has(path)) headers[CSRF_HEADER] = CSRF_HEADER_VALUE;

  try {
    return await fetch(`${API_BASE}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError('NETWORK_ERROR', 0, 'Cannot reach the server');
  }
}

/* --------------------------- Single-flight refresh --------------------------- */

let refreshInFlight: Promise<boolean> | null = null;

async function performRefresh(): Promise<boolean> {
  let response: Response;
  try {
    response = await rawFetch('POST', '/auth/refresh', undefined, null);
  } catch {
    return false; // network error: keep the current session, the caller decides
  }

  if (response.status === 401) {
    clearSession(); // the refresh token is invalid, expired or revoked
    return false;
  }
  if (!response.ok) return false;

  const payload: unknown = await response.json().catch(() => null);
  const parsed = parseAuthPayload(isRecord(payload) ? payload.data : null);
  if (!parsed) return false;

  setSession(parsed.user, parsed.accessToken);
  return true;
}

/**
 * Exchanges the refresh cookie for a new access token. Concurrent callers share
 * one request: two parallel refreshes would rotate the token twice and trip
 * reuse detection on the server. Resolves true when a new session was stored.
 */
export function refreshSession(): Promise<boolean> {
  refreshInFlight ??= performRefresh().finally(() => {
    refreshInFlight = null;
  });
  return refreshInFlight;
}

/** Call once on page load. Afterwards the session is "authenticated" or "anonymous". */
export async function restoreSession(): Promise<void> {
  await refreshSession();
  if (getSession().status === 'loading') clearSession();
}

/* -------------------------------- Requests -------------------------------- */

async function send(
  method: Method,
  path: string,
  body: unknown,
  options: RequestOptions,
): Promise<Response> {
  const authenticated = options.authenticated ?? true;

  const first = await rawFetch(method, path, body, authenticated ? getSession().accessToken : null);
  if (!authenticated || first.status !== 401) return first;

  // One refresh, one retry. A second 401 is returned to the caller.
  if (!(await refreshSession())) return first;
  return rawFetch(method, path, body, getSession().accessToken);
}

async function execute(
  method: Method,
  path: string,
  body: unknown,
  options: RequestOptions,
): Promise<unknown> {
  const response = await send(method, path, body, options);
  const payload: unknown = response.status === 204 ? null : await response.json().catch(() => null);
  if (!response.ok) throw toApiError(response, payload);
  return payload;
}

function unwrapData<T>(payload: unknown): T {
  // The API envelope is { data }. The caller supplies T; there is no runtime schema yet.
  return (payload as { data: T }).data;
}

export async function apiGet<T>(path: string, options: RequestOptions = {}): Promise<T> {
  return unwrapData<T>(await execute('GET', path, undefined, options));
}

export async function apiPost<T>(
  path: string,
  body?: unknown,
  options: RequestOptions = {},
): Promise<T> {
  return unwrapData<T>(await execute('POST', path, body, options));
}

export async function apiPatch<T>(
  path: string,
  body: unknown,
  options: RequestOptions = {},
): Promise<T> {
  return unwrapData<T>(await execute('PATCH', path, body, options));
}

/** For endpoints that answer 204 (logout, password change). */
export async function apiPostNoContent(
  path: string,
  body?: unknown,
  options: RequestOptions = {},
): Promise<void> {
  await execute('POST', path, body, options);
}
