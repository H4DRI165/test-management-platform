import type { SessionUser } from '../lib/session';

export const TEST_USER: SessionUser = {
  id: 'user-1',
  email: 'qa@example.com',
  name: 'Quinn',
  systemRole: 'USER',
  createdAt: '2026-12-09T00:00:00.000Z',
};

export function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

export function errorResponse(status: number, code: string): Response {
  return jsonResponse(status, { error: { code, message: `${code} message`, requestId: 'req-1' } });
}

/** Reads one recorded fetch call. Pass `fetchMock.mock.calls`. */
export function requestAt(calls: Parameters<typeof fetch>[], index: number) {
  const call = calls[index];
  if (!call) throw new Error(`No fetch call at index ${index}`);
  const [input, init] = call;
  return {
    url: String(input),
    method: init?.method,
    headers: new Headers(init?.headers),
    body: init?.body,
  };
}
