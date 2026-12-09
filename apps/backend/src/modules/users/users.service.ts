import type { ChangePasswordInput, UpdateProfileInput } from '@tmp/shared';
import { AppError } from '../../lib/errors';
import { hashPassword, verifyPassword } from '../../lib/password';
import { prisma } from '../../lib/prisma';
import { revokeAllRefreshTokens } from '../../lib/tokens';
import { publicUserSelect, type PublicUser } from '../auth/auth.service';

export async function getMe(userId: string): Promise<PublicUser> {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: publicUserSelect });
  if (!user) throw new AppError('UNAUTHENTICATED', 401, 'Invalid or expired access token');
  return user;
}

export function updateProfile(userId: string, input: UpdateProfileInput): Promise<PublicUser> {
  return prisma.user.update({
    where: { id: userId },
    data: { name: input.name },
    select: publicUserSelect,
  });
}

/**
 * Verifies the current password, stores the new hash and revokes every refresh
 * token of the user in one transaction. The client must log in again.
 */
export async function changePassword(userId: string, input: ChangePasswordInput): Promise<void> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { passwordHash: true },
  });
  const currentOk = await verifyPassword(user?.passwordHash, input.currentPassword);
  if (!currentOk) {
    throw new AppError('INVALID_CURRENT_PASSWORD', 400, 'Current password is incorrect');
  }

  const passwordHash = await hashPassword(input.newPassword);
  await prisma.$transaction(async (tx) => {
    await tx.user.update({ where: { id: userId }, data: { passwordHash } });
    await revokeAllRefreshTokens(userId, tx);
  });
}
