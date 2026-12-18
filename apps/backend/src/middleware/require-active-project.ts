import type { RequestHandler } from 'express';
import { AppError } from '../lib/errors';
import { getProject } from '../lib/project-context';

/** Use on write routes, after `projectContext`. An archived project is read-only. */
export const requireActiveProject: RequestHandler = (req, _res, next) => {
  if (getProject(req).archivedAt !== null) {
    throw new AppError('PROJECT_ARCHIVED', 409, 'Project is archived and read-only');
  }
  next();
};