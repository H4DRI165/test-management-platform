import { Router } from 'express';
import { AppError } from '../../lib/errors';
import { prisma } from '../../lib/prisma';

export const healthRouter = Router();

// Liveness: the process is up.
healthRouter.get('/', (_req, res) => {
  res.json({ data: { status: 'ok' } });
});

// Readiness: the database answers.
healthRouter.get('/ready', async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
  } catch {
    throw new AppError('NOT_READY', 503, 'Database is not reachable');
  }
  res.json({ data: { status: 'ready' } });
});
