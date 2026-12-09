import type { RequestHandler } from 'express';
import { AppError } from '../lib/errors';
import { prisma } from '../lib/prisma';
import { verifyAccessToken } from '../lib/tokens';

const BEARER = /^Bearer (\S+)$/i;

function unauthenticated(): AppError {
  return new AppError('UNAUTHENTICATED', 401, 'Invalid or expired access token');
}

/**
 * Verifies the Bearer access token, then loads the user from the database.
 * The role comes from the database, not the token, so role changes and
 * deactivation take effect immediately. Every failure returns the same 401.
 */
export const authenticate: RequestHandler = async (req, _res, next) => {
  const match = BEARER.exec(req.headers.authorization ?? '');
  if (!match?.[1]) throw unauthenticated();

  const claims = await verifyAccessToken(match[1]);

  const user = await prisma.user.findUnique({
    where: { id: claims.userId },
    select: { id: true, systemRole: true, isActive: true },
  });
  if (!user || !user.isActive) throw unauthenticated();

  req.auth = { userId: user.id, systemRole: user.systemRole };
  next();
};
