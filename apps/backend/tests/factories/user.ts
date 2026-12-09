import { randomUUID } from 'node:crypto';
import type { SystemRole, User } from '@prisma/client';
import { hashPassword } from '../../src/lib/password';
import { prisma } from '../../src/lib/prisma';

export const DEFAULT_TEST_PASSWORD = 'correct-horse-battery';

type CreateUserInput = {
  email?: string;
  name?: string;
  password?: string;
  systemRole?: SystemRole;
  isActive?: boolean;
};

/**
 * Creates a user directly in the database using the real password module
 * (cheap Argon2 parameters apply automatically when NODE_ENV is "test").
 * Returns the plain password so tests can log in with it.
 */
export async function createUser(
  input: CreateUserInput = {},
): Promise<User & { plainPassword: string }> {
  const plainPassword = input.password ?? DEFAULT_TEST_PASSWORD;

  const user = await prisma.user.create({
    data: {
      email: input.email ?? `user-${randomUUID()}@example.com`,
      name: input.name ?? 'Test User',
      passwordHash: await hashPassword(plainPassword),
      systemRole: input.systemRole ?? 'USER',
      isActive: input.isActive ?? true,
    },
  });

  return { ...user, plainPassword };
}
