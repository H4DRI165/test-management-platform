import type { Request } from 'express';
import { AppError } from './errors';

/** The authenticated caller. Only valid behind the `authenticate` middleware. */
export function getAuth(req: Request): NonNullable<Request['auth']> {
  if (!req.auth) throw new AppError('UNAUTHENTICATED', 401, 'Invalid or expired access token');
  return req.auth;
}
