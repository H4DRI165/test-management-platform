import type { RequestHandler } from 'express';
import { hasPermission, type Permission } from '@tmp/shared';
import { AppError } from '../lib/errors';
import { getProject } from '../lib/project-context';

/** Use after `projectContext`. Checks the shared permission map against the caller's project role. */
export function requirePermission(permission: Permission): RequestHandler {
  return (req, _res, next) => {
    if (!hasPermission(getProject(req).role, permission)) {
      throw new AppError('FORBIDDEN', 403, 'You do not have permission to do this');
    }
    next();
  };
}