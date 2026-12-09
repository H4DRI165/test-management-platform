import { describe, expect, it } from 'vitest';
import { seedAdmin } from '../../prisma/seed-admin';
import { verifyPassword } from '../../src/lib/password';
import { prisma } from '../../src/lib/prisma';
import { createUser } from '../factories/user';

const INPUT = { email: 'admin@example.com', password: 'seed-admin-password' };

describe('seedAdmin', () => {
  it('creates an active system ADMIN with an Argon2id hash', async () => {
    expect(await seedAdmin(INPUT)).toBe('created');

    const admin = await prisma.user.findUniqueOrThrow({ where: { email: INPUT.email } });
    expect(admin.systemRole).toBe('ADMIN');
    expect(admin.isActive).toBe(true);
    expect(admin.passwordHash.startsWith('$argon2id$')).toBe(true);
    expect(await verifyPassword(admin.passwordHash, INPUT.password)).toBe(true);
  });

  it('is idempotent', async () => {
    await seedAdmin(INPUT);
    const first = await prisma.user.findUniqueOrThrow({ where: { email: INPUT.email } });

    expect(await seedAdmin(INPUT)).toBe('unchanged');

    expect(await prisma.user.count()).toBe(1);
    const second = await prisma.user.findUniqueOrThrow({ where: { email: INPUT.email } });
    expect(second.passwordHash).toBe(first.passwordHash);
  });

  it('promotes and reactivates an existing user without changing the password', async () => {
    const existing = await createUser({ email: INPUT.email, isActive: false });

    expect(await seedAdmin(INPUT)).toBe('updated');

    const stored = await prisma.user.findUniqueOrThrow({ where: { id: existing.id } });
    expect(stored.systemRole).toBe('ADMIN');
    expect(stored.isActive).toBe(true);
    expect(stored.passwordHash).toBe(existing.passwordHash);
    expect(await prisma.user.count()).toBe(1);
  });
});
