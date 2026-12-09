import type { RequestHandler } from 'express';
import { getAuth } from '../lib/auth-context';
import { AppError } from '../lib/errors';

/** Use after `authenticate`. The role comes from the database (see authenticate). */
export const requireSystemAdmin: RequestHandler = (req, _res, next) => {
  if (getAuth(req).systemRole !== 'ADMIN') {
    throw new AppError('FORBIDDEN', 403, 'System admin access required');
  }
  next();
};
