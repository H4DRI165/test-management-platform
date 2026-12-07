import { randomUUID } from 'node:crypto';
import * as argon2 from 'argon2';
import type { SystemRole, User } from '@prisma/client';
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
 * Creates a user directly in the database. Uses deliberately cheap Argon2 settings
 * so the test suite stays fast; the real parameters live in the password module (M1).
 * Returns the plain password so tests can log in with it.
 */
export async function createUser(
  input: CreateUserInput = {},
): Promise<User & { plainPassword: string }> {
  const plainPassword = input.password ?? DEFAULT_TEST_PASSWORD;
  const passwordHash = await argon2.hash(plainPassword, {
    type: argon2.argon2id,
    memoryCost: 1024,
    timeCost: 1,
    parallelism: 1,
  });

  const user = await prisma.user.create({
    data: {
      email: input.email ?? `user-${randomUUID()}@example.com`,
      name: input.name ?? 'Test User',
      passwordHash,
      systemRole: input.systemRole ?? 'USER',
      isActive: input.isActive ?? true,
    },
  });

  return { ...user, plainPassword };
}
