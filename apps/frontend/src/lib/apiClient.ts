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

type ErrorBody = { error?: { code?: string; message?: string; requestId?: string } };

export async function apiGet<T>(path: string): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`/api/v1${path}`, { headers: { Accept: 'application/json' } });
  } catch {
    throw new ApiError('NETWORK_ERROR', 0, 'Cannot reach the server');
  }

  const body: unknown = await response.json().catch(() => null);

  if (!response.ok) {
    const error = (body as ErrorBody | null)?.error;
    if (!error) throw new ApiError('UNREACHABLE', response.status, 'Cannot reach the server');
    throw new ApiError(
      error.code ?? 'UNKNOWN',
      response.status,
      error.message ?? 'Request failed',
      error.requestId,
    );
  }

  return (body as { data: T }).data;
}
