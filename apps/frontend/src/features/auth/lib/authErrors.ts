import { ApiError } from '../../../lib/apiClient';

export const CONNECTION = 'Cannot reach the server. Check your connection and try again.';
const RATE_LIMITED = 'Too many attempts. Wait a few minutes and try again.';

function codeOf(error: unknown): string | null {
  return error instanceof ApiError ? error.code : null;
}

export function signInErrorMessage(error: unknown): string {
  switch (codeOf(error)) {
    case 'INVALID_CREDENTIALS':
      return 'Email or password is incorrect.';
    case 'RATE_LIMITED':
      return RATE_LIMITED;
    case 'NETWORK_ERROR':
    case 'UNREACHABLE':
      return CONNECTION;
    default:
      return 'Sign in failed. Try again.';
  }
}

/** EMAIL_TAKEN is handled by the page as a field error, so it is not listed here. */
export function signUpErrorMessage(error: unknown): string {
  switch (codeOf(error)) {
    case 'REGISTRATION_DISABLED':
      return 'Registration is turned off. Ask an administrator for an account.';
    case 'RATE_LIMITED':
      return RATE_LIMITED;
    case 'NETWORK_ERROR':
    case 'UNREACHABLE':
      return CONNECTION;
    default:
      return 'Could not create the account. Try again.';
  }
}
