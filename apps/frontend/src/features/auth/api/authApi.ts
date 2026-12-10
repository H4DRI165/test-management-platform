import type { LoginInput, RegisterInput } from '@tmp/shared';
import { ApiError, apiPost, apiPostNoContent, parseAuthPayload } from '../../../lib/apiClient';
import { queryClient } from '../../../lib/queryClient';
import { clearSession, setSession } from '../../../lib/session';

/** Logs in and stores the session. Throws ApiError on failure. */
export async function signIn(input: LoginInput): Promise<void> {
  const data = await apiPost<unknown>('/auth/login', input, { authenticated: false });
  const session = parseAuthPayload(data);
  if (!session) {
    throw new ApiError('INVALID_RESPONSE', 200, 'Unexpected response from the server');
  }
  setSession(session.user, session.accessToken);
}

/** Creates the account. The API starts no session, so the user signs in afterwards. */
export async function signUp(input: RegisterInput): Promise<void> {
  await apiPost<unknown>('/auth/register', input, { authenticated: false });
}

/** Always ends with a cleared local session, even when the server cannot be reached. */
export async function signOut(): Promise<void> {
  try {
    await apiPostNoContent('/auth/logout', undefined, { authenticated: false });
  } catch {
    // Server unreachable: the local session is cleared below anyway, and the
    // refresh cookie expires on its own.
  }
  clearSession();
  queryClient.clear();
}
