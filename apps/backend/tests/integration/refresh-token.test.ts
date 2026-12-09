import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { prisma } from '../../src/lib/prisma';
import {
  hashRefreshToken,
  issueRefreshToken,
  revokeAllRefreshTokens,
  revokeRefreshTokenFamily,
  rotateRefreshToken,
} from '../../src/lib/tokens';
import { createUser } from '../factories/user';

const INVALID = { code: 'INVALID_REFRESH_TOKEN', httpStatus: 401 };

async function findByRaw(token: string) {
  return prisma.refreshToken.findUniqueOrThrow({ where: { tokenHash: hashRefreshToken(token) } });
}

describe('refresh token rotation', () => {
  it('stores only a hash and rotates within the same family', async () => {
    const user = await createUser();
    const first = await issueRefreshToken(user.id);

    const stored = await findByRaw(first.token);
    expect(stored.tokenHash).not.toBe(first.token);

    const second = await rotateRefreshToken(first.token);
    expect(second.token).not.toBe(first.token);
    expect(second.familyId).toBe(first.familyId);
    expect(second.user).toEqual({ id: user.id, systemRole: 'USER' });

    const old = await findByRaw(first.token);
    expect(old.revokedAt).not.toBeNull();
    expect(old.replacedById).toBe(second.id);
    expect((await findByRaw(second.token)).revokedAt).toBeNull();
  });

  it('reusing a rotated token revokes the whole family', async () => {
    const user = await createUser();
    const first = await issueRefreshToken(user.id);
    const second = await rotateRefreshToken(first.token);

    await expect(rotateRefreshToken(first.token)).rejects.toMatchObject(INVALID);

    expect((await findByRaw(second.token)).revokedAt).not.toBeNull();
    await expect(rotateRefreshToken(second.token)).rejects.toMatchObject(INVALID);
  });

  it('does not touch other families of the same user', async () => {
    const user = await createUser();
    const a = await issueRefreshToken(user.id);
    const b = await issueRefreshToken(user.id);
    const a2 = await rotateRefreshToken(a.token);

    await expect(rotateRefreshToken(a.token)).rejects.toMatchObject(INVALID);
    expect((await findByRaw(a2.token)).revokedAt).not.toBeNull();
    expect((await findByRaw(b.token)).revokedAt).toBeNull();
  });

  it('rejects an unknown token', async () => {
    await expect(rotateRefreshToken('not-a-real-token')).rejects.toMatchObject(INVALID);
  });

  it('rejects an expired token', async () => {
    const user = await createUser();
    const raw = 'expired-token-value';
    await prisma.refreshToken.create({
      data: {
        userId: user.id,
        familyId: randomUUID(),
        tokenHash: hashRefreshToken(raw),
        expiresAt: new Date(Date.now() - 1000),
      },
    });
    await expect(rotateRefreshToken(raw)).rejects.toMatchObject(INVALID);
  });

  it('rejects a deactivated user and revokes the family', async () => {
    const user = await createUser();
    const first = await issueRefreshToken(user.id);
    await prisma.user.update({ where: { id: user.id }, data: { isActive: false } });

    await expect(rotateRefreshToken(first.token)).rejects.toMatchObject(INVALID);
    expect((await findByRaw(first.token)).revokedAt).not.toBeNull();
  });

  it('lets only one of two simultaneous rotations succeed', async () => {
    const user = await createUser();
    const first = await issueRefreshToken(user.id);

    const results = await Promise.allSettled([
      rotateRefreshToken(first.token),
      rotateRefreshToken(first.token),
    ]);

    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    expect(results.filter((r) => r.status === 'rejected')).toHaveLength(1);
  });

  it('logout revokes the family; unknown tokens are ignored', async () => {
    const user = await createUser();
    const first = await issueRefreshToken(user.id);
    const second = await rotateRefreshToken(first.token);

    await revokeRefreshTokenFamily(second.token);
    expect((await findByRaw(second.token)).revokedAt).not.toBeNull();
    await expect(revokeRefreshTokenFamily('unknown-token')).resolves.toBeUndefined();
  });

  it('revokeAllRefreshTokens revokes every family of the user only', async () => {
    const user = await createUser();
    const other = await createUser();
    const a = await issueRefreshToken(user.id);
    const b = await issueRefreshToken(user.id);
    const c = await issueRefreshToken(other.id);

    await revokeAllRefreshTokens(user.id);

    expect((await findByRaw(a.token)).revokedAt).not.toBeNull();
    expect((await findByRaw(b.token)).revokedAt).not.toBeNull();
    expect((await findByRaw(c.token)).revokedAt).toBeNull();
  });
});
