import type { RequestHandler } from 'express';
import { CSRF_HEADER, CSRF_HEADER_VALUE } from '@tmp/shared';
import { AppError } from '../lib/errors';

function rejected(): AppError {
  return new AppError('CSRF_REJECTED', 403, 'Request rejected');
}

/** Host part of an Origin header, or null for "null" or malformed values. */
function hostOfOrigin(origin: string): string | null {
  try {
    return new URL(origin).host;
  } catch {
    return null;
  }
}

/**
 * For endpoints that rely on the refresh cookie. Requires the custom header and,
 * when the browser sends an Origin, requires it to match the Host.
 */
export const csrfGuard: RequestHandler = (req, _res, next) => {
  if (req.get(CSRF_HEADER) !== CSRF_HEADER_VALUE) throw rejected();

  const origin = req.get('origin');
  if (origin !== undefined && hostOfOrigin(origin) !== req.get('host')) throw rejected();

  next();
};
