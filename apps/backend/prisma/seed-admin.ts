import { hashPassword } from '../src/lib/password';
import { prisma } from '../src/lib/prisma';

export type SeedAdminInput = { email: string; password: string; name?: string };
export type SeedAdminOutcome = 'created' | 'updated' | 'unchanged';

/**
 * Idempotent. Creates the system admin, or promotes and reactivates an existing
 * user with that email. An existing password is never changed.
 */
export async function seedAdmin(input: SeedAdminInput): Promise<SeedAdminOutcome> {
  const existing = await prisma.user.findUnique({
    where: { email: input.email },
    select: { id: true, systemRole: true, isActive: true },
  });

  if (!existing) {
    await prisma.user.create({
      data: {
        email: input.email,
        name: input.name ?? 'System Admin',
        passwordHash: await hashPassword(input.password),
        systemRole: 'ADMIN',
      },
    });
    return 'created';
  }

  if (existing.systemRole === 'ADMIN' && existing.isActive) return 'unchanged';

  await prisma.user.update({
    where: { id: existing.id },
    data: { systemRole: 'ADMIN', isActive: true },
  });
  return 'updated';
}
