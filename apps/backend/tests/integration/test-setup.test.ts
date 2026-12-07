import * as argon2 from 'argon2';
import { describe, expect, it } from 'vitest';
import { prisma } from '../../src/lib/prisma';
import { createUser } from '../factories/user';

describe('test database setup', () => {
  it('migrations are applied and the user factory works', async () => {
    const user = await createUser({ email: 'factory@example.com' });

    expect(user.systemRole).toBe('USER');
    expect(user.passwordHash.startsWith('$argon2id$')).toBe(true);
    expect(await argon2.verify(user.passwordHash, user.plainPassword)).toBe(true);
    expect(await prisma.user.count()).toBe(1);
  });

  it('tables are emptied between tests', async () => {
    expect(await prisma.user.count()).toBe(0);
  });
});
