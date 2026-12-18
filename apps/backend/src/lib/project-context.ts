import type { Request } from 'express';
import { AppError } from './errors';

/** The project of the current request. Only valid behind the `projectContext` middleware. */
export function getProject(req: Request): NonNullable<Request['project']> {
  if (!req.project) throw new AppError('NOT_FOUND', 404, 'Project not found');
  return req.project;
}