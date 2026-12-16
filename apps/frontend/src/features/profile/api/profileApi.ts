import type { ChangePasswordInput, UpdateProfileInput } from '@tmp/shared';
import { ApiError, apiPatch, apiPostNoContent, parseUserPayload } from '../../../lib/apiClient';
import { queryClient } from '../../../lib/queryClient';
import { clearSession, getSession, setSession } from '../../../lib/session';
import { markPasswordChanged } from '../../auth/lib/passwordNotice';

/** Saves the name and updates the session user. Throws ApiError on failure. */
export async function updateProfile(input: UpdateProfileInput): Promise<void> {
  const data = await apiPatch<unknown>('/users/me', input);
  const user = parseUserPayload(data);
  if (!user) {
    throw new ApiError('INVALID_RESPONSE', 200, 'Unexpected response from the server');
  }
  // Read the token after the request: a refresh may have replaced it meanwhile.
  const { accessToken } = getSession();
  // No token means the session ended during the request; nothing to update.
  if (accessToken) setSession(user, accessToken);
}

/**
 * The server revokes every refresh token on success, so the session is over:
 * clear it and let RequireAuth send the user to /login, where the notice shows.
 * A wrong current password is 400 INVALID_CURRENT_PASSWORD (not 401, so no refresh loop).
 */
export async function changePassword(input: ChangePasswordInput): Promise<void> {
  await apiPostNoContent('/users/me/password', input);
  markPasswordChanged();
  clearSession();
  queryClient.clear();
}
