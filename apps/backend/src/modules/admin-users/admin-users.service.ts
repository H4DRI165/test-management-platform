import { Prisma } from '@prisma/client';
import type { ListUsersQuery, UpdateUserInput } from '@tmp/shared';
import { AppError } from '../../lib/errors';
import { prisma } from '../../lib/prisma';
import { revokeAllRefreshTokens } from '../../lib/tokens';

// Explicit selection: passwordHash is never returned.
export const adminUserSelect = {
  id: true,
  email: true,
  name: true,
  systemRole: true,
  isActive: true,
  createdAt: true,
  updatedAt: true,
} as const;

export type AdminUser = Prisma.UserGetPayload<{ select: typeof adminUserSelect }>;

export type UserListMeta = {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
};

export async function listUsers(
  query: ListUsersQuery,
): Promise<{ items: AdminUser[]; meta: UserListMeta }> {
  const { page, pageSize, search, systemRole, isActive } = query;

  const where: Prisma.UserWhereInput = {};
  if (search) {
    where.OR = [
      { email: { contains: search, mode: Prisma.QueryMode.insensitive } },
      { name: { contains: search, mode: Prisma.QueryMode.insensitive } },
    ];
  }
  if (systemRole) where.systemRole = systemRole;
  if (isActive !== undefined) where.isActive = isActive;

  const [items, total] = await prisma.$transaction([
    prisma.user.findMany({
      where,
      select: adminUserSelect,
      orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.user.count({ where }),
  ]);

  return { items, meta: { page, pageSize, total, totalPages: Math.ceil(total / pageSize) } };
}

/**
 * Changes role and/or active flag. The last active system ADMIN cannot be
 * demoted or deactivated. Deactivation revokes every refresh token of the user.
 */
export function updateUser(id: string, input: UpdateUserInput): Promise<AdminUser> {
  return prisma.$transaction(async (tx) => {
    // Lock all active admins first, so two simultaneous demotions cannot both pass the guard.
    await tx.$queryRaw`SELECT "id" FROM "User" WHERE "systemRole" = 'ADMIN' AND "isActive" = true FOR UPDATE`;

    const target = await tx.user.findUnique({
      where: { id },
      select: { id: true, systemRole: true, isActive: true },
    });
    if (!target) throw new AppError('NOT_FOUND', 404, 'User not found');

    const nextRole = input.systemRole ?? target.systemRole;
    const nextActive = input.isActive ?? target.isActive;

    const isActiveAdmin = target.systemRole === 'ADMIN' && target.isActive;
    const staysActiveAdmin = nextRole === 'ADMIN' && nextActive;
    if (isActiveAdmin && !staysActiveAdmin) {
      const otherAdmins = await tx.user.count({
        where: { systemRole: 'ADMIN', isActive: true, id: { not: target.id } },
      });
      if (otherAdmins === 0) {
        throw new AppError(
          'LAST_SYSTEM_ADMIN',
          409,
          'Cannot demote or deactivate the last active system admin',
        );
      }
    }

    const data: Prisma.UserUpdateInput = {};
    if (input.systemRole !== undefined) data.systemRole = input.systemRole;
    if (input.isActive !== undefined) data.isActive = input.isActive;

    const updated = await tx.user.update({ where: { id }, data, select: adminUserSelect });

    if (target.isActive && !nextActive) {
      await revokeAllRefreshTokens(id, tx);
    }
    return updated;
  });
}
