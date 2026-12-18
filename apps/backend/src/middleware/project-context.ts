import type { RequestHandler } from 'express';
import { projectIdParamSchema } from '@tmp/shared';
import { getAuth } from '../lib/auth-context';
import { AppError } from '../lib/errors';
import { prisma } from '../lib/prisma';

function notFound(): AppError {
  return new AppError('NOT_FOUND', 404, 'Project not found');
}

/**
 * Use after `authenticate`. Resolves the project from `:projectId` and the caller's role in it.
 * A missing project and a project the caller does not belong to give the same 404, so the
 * existence of a project is never revealed. A system ADMIN counts as project ADMIN everywhere.
 */
export const projectContext: RequestHandler = async (req, _res, next) => {
  const { userId, systemRole } = getAuth(req);
  const { projectId } = projectIdParamSchema.parse(req.params);

  const project = await prisma.project.findUnique({
    where: { id: projectId },
    select: {
      id: true,
      archivedAt: true,
      members: { where: { userId }, select: { role: true }, take: 1 },
    },
  });
  if (!project) throw notFound();

  const role = project.members[0]?.role ?? (systemRole === 'ADMIN' ? 'ADMIN' : null);
  if (!role) throw notFound();

  req.project = { id: project.id, archivedAt: project.archivedAt, role };
  next();
};