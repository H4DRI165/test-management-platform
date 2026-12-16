import { ApiError } from '../../../lib/apiClient';
import { CONNECTION } from '../../auth/lib/authErrors';

/** INVALID_CURRENT_PASSWORD is handled by the page as a field error, so it is not listed here. */
export function profileErrorMessage(error: unknown): string {
  const code = error instanceof ApiError ? error.code : null;
  switch (code) {
    case 'NETWORK_ERROR':
    case 'UNREACHABLE':
      return CONNECTION;
    default:
      return 'Could not save the changes. Try again.';
  }
}
