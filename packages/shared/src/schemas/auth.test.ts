import { describe, expect, it } from 'vitest';
import { changePasswordSchema, loginSchema, registerSchema, updateProfileSchema } from './auth';

const valid = { email: 'qa@example.com', name: 'Quinn', password: '1234567890' };

describe('registerSchema', () => {
  it('trims the name and lowercases and trims the email', () => {
    const result = registerSchema.parse({
      email: '  QA@Example.COM ',
      name: '  Quinn  ',
      password: valid.password,
    });
    expect(result.email).toBe('qa@example.com');
    expect(result.name).toBe('Quinn');
  });

  it('accepts a password of exactly 10 characters', () => {
    expect(registerSchema.safeParse(valid).success).toBe(true);
  });

  it('rejects a password shorter than 10 characters', () => {
    expect(registerSchema.safeParse({ ...valid, password: '123456789' }).success).toBe(false);
  });

  it('rejects a password longer than 128 characters', () => {
    expect(registerSchema.safeParse({ ...valid, password: 'a'.repeat(129) }).success).toBe(false);
  });

  it('rejects an invalid email', () => {
    expect(registerSchema.safeParse({ ...valid, email: 'not-an-email' }).success).toBe(false);
  });

  it('rejects unknown fields such as systemRole', () => {
    expect(registerSchema.safeParse({ ...valid, systemRole: 'ADMIN' }).success).toBe(false);
  });
});

describe('loginSchema', () => {
  it('normalises the email and accepts any non-empty password', () => {
    const result = loginSchema.parse({ email: 'QA@Example.com', password: 'x' });
    expect(result).toEqual({ email: 'qa@example.com', password: 'x' });
  });

  it('rejects an empty password', () => {
    expect(loginSchema.safeParse({ email: 'qa@example.com', password: '' }).success).toBe(false);
  });
});

describe('changePasswordSchema', () => {
  it('applies the password policy to the new password', () => {
    const result = changePasswordSchema.safeParse({
      currentPassword: 'old-password-1',
      newPassword: 'short',
    });
    expect(result.success).toBe(false);
  });

  it('rejects a new password equal to the current one', () => {
    const result = changePasswordSchema.safeParse({
      currentPassword: 'same-password-1',
      newPassword: 'same-password-1',
    });
    expect(result.success).toBe(false);
  });
});

describe('updateProfileSchema', () => {
  it('requires a name and rejects unknown fields', () => {
    expect(updateProfileSchema.safeParse({ name: 'New Name' }).success).toBe(true);
    expect(updateProfileSchema.safeParse({ name: '   ' }).success).toBe(false);
    expect(updateProfileSchema.safeParse({ name: 'X', email: 'a@b.co' }).success).toBe(false);
  });
});
