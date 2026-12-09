import { createHash, randomBytes, randomUUID } from 'node:crypto';
import type { Prisma } from '@prisma/client';
import { SYSTEM_ROLES, type SystemRole } from '@tmp/shared';
import { jwtVerify, SignJWT } from 'jose';
import { env } from '../config/env';
import { AppError } from './errors';
import { prisma } from './prisma';

/* ------------------------------ Access token ------------------------------ */

const ACCESS_ALG = 'HS256';
const accessKey = new TextEncoder().encode(env.JWT_ACCESS_SECRET);

export type AccessTokenClaims = { userId: string; systemRole: SystemRole };

export function signAccessToken(user: { id: string; systemRole: SystemRole }): Promise<string> {
  return new SignJWT({ role: user.systemRole })
    .setProtectedHeader({ alg: ACCESS_ALG })
    .setSubject(user.id)
    .setIssuedAt()
    .setExpirationTime(env.ACCESS_TOKEN_TTL)
    .sign(accessKey);
}

export async function verifyAccessToken(token: string): Promise<AccessTokenClaims> {
  try {
    const { payload } = await jwtVerify(token, accessKey, {
      algorithms: [ACCESS_ALG],
      requiredClaims: ['sub', 'iat', 'exp'],
    });
    const role = payload.role;
    if (
      typeof payload.sub !== 'string' ||
      typeof role !== 'string' ||
      !SYSTEM_ROLES.includes(role as SystemRole)
    ) {
      throw new Error('Invalid claims');
    }
    return { userId: payload.sub, systemRole: role as SystemRole };
  } catch {
    throw new AppError('UNAUTHENTICATED', 401, 'Invalid or expired access token');
  }
}

/* ------------------------------ Refresh token ----------------------------- */

const DAY_MS = 24 * 60 * 60 * 1000;

type Db = Prisma.TransactionClient;

export type IssuedRefreshToken = {
  /** Raw value: send to the client once, never store it. */
  token: string;
  id: string;
  familyId: string;
  expiresAt: Date;
};

export type RotatedRefreshToken = IssuedRefreshToken & {
  user: { id: string; systemRole: SystemRole };
};

export function hashRefreshToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

/** Starts a new family unless `familyId` is given (rotation keeps the family). */
export async function issueRefreshToken(
  userId: string,
  familyId: string = randomUUID(),
  db: Db = prisma,
): Promise<IssuedRefreshToken> {
  const token = randomBytes(32).toString('base64url');
  const expiresAt = new Date(Date.now() + env.REFRESH_TOKEN_TTL_DAYS * DAY_MS);
  const row = await db.refreshToken.create({
    data: { userId, familyId, tokenHash: hashRefreshToken(token), expiresAt },
    select: { id: true },
  });
  return { token, id: row.id, familyId, expiresAt };
}

async function revokeFamily(familyId: string, db: Db = prisma): Promise<void> {
  await db.refreshToken.updateMany({
    where: { familyId, revokedAt: null },
    data: { revokedAt: new Date() },
  });
}

/**
 * Exchanges a refresh token for a new one in the same family.
 * Unknown, expired, already-used (reuse) and inactive-user tokens all fail with the
 * same 401. Reuse and inactive-user also revoke the whole family.
 */
export async function rotateRefreshToken(rawToken: string): Promise<RotatedRefreshToken> {
  const rotated = await prisma.$transaction(async (tx) => {
    const existing = await tx.refreshToken.findUnique({
      where: { tokenHash: hashRefreshToken(rawToken) },
      include: { user: { select: { id: true, systemRole: true, isActive: true } } },
    });
    if (!existing) return null;

    // Claim the token. Only one concurrent caller can flip revokedAt from null.
    const claimed = await tx.refreshToken.updateMany({
      where: { id: existing.id, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    if (claimed.count === 0 || !existing.user.isActive || existing.expiresAt <= new Date()) {
      await revokeFamily(existing.familyId, tx);
      return null;
    }

    const issued = await issueRefreshToken(existing.userId, existing.familyId, tx);
    await tx.refreshToken.update({
      where: { id: existing.id },
      data: { replacedById: issued.id },
    });
    return { ...issued, user: { id: existing.user.id, systemRole: existing.user.systemRole } };
  });

  // Thrown after the transaction so the family revoke above is committed.
  if (!rotated) throw new AppError('INVALID_REFRESH_TOKEN', 401, 'Invalid refresh token');
  return rotated;
}

/** Logout: revokes the family of the presented token. Unknown tokens are ignored. */
export async function revokeRefreshTokenFamily(rawToken: string): Promise<void> {
  const existing = await prisma.refreshToken.findUnique({
    where: { tokenHash: hashRefreshToken(rawToken) },
    select: { familyId: true },
  });
  if (existing) await revokeFamily(existing.familyId);
}

/** Password change, deactivation. Pass `db` to run inside a transaction. */
export async function revokeAllRefreshTokens(userId: string, db: Db = prisma): Promise<void> {
  await db.refreshToken.updateMany({
    where: { userId, revokedAt: null },
    data: { revokedAt: new Date() },
  });
}
