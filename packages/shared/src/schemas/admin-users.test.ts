import { describe, expect, it } from 'vitest';
import { listUsersQuerySchema, updateUserSchema } from './admin-users';

describe('listUsersQuerySchema', () => {
  it('applies pagination defaults', () => {
    expect(listUsersQuerySchema.parse({})).toEqual({ page: 1, pageSize: 20 });
  });

  it('coerces page and pageSize from strings', () => {
    const result = listUsersQuerySchema.parse({ page: '2', pageSize: '50' });
    expect(result).toMatchObject({ page: 2, pageSize: 50 });
  });

  it('turns isActive "true" and "false" into booleans', () => {
    expect(listUsersQuerySchema.parse({ isActive: 'true' }).isActive).toBe(true);
    expect(listUsersQuerySchema.parse({ isActive: 'false' }).isActive).toBe(false);
  });

  it('rejects an invalid isActive value', () => {
    expect(listUsersQuerySchema.safeParse({ isActive: 'yes' }).success).toBe(false);
  });

  it('rejects unknown query parameters', () => {
    expect(listUsersQuerySchema.safeParse({ sort: 'name' }).success).toBe(false);
  });

  it('trims the search text', () => {
    expect(listUsersQuerySchema.parse({ search: '  alice ' }).search).toBe('alice');
  });
});

describe('updateUserSchema', () => {
  it('accepts systemRole only', () => {
    expect(updateUserSchema.safeParse({ systemRole: 'ADMIN' }).success).toBe(true);
  });

  it('accepts isActive only', () => {
    expect(updateUserSchema.safeParse({ isActive: false }).success).toBe(true);
  });

  it('rejects an empty object', () => {
    expect(updateUserSchema.safeParse({}).success).toBe(false);
  });

  it('rejects unknown fields such as email', () => {
    expect(updateUserSchema.safeParse({ isActive: true, email: 'a@b.co' }).success).toBe(false);
  });

  it('rejects an invalid role', () => {
    expect(updateUserSchema.safeParse({ systemRole: 'SUPERUSER' }).success).toBe(false);
  });
});
