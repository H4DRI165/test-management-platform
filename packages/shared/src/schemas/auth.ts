import { z } from 'zod';

const email = z.string().trim().toLowerCase().max(254).pipe(z.email());

const newPassword = z
  .string()
  .min(10, 'Password must be at least 10 characters')
  .max(128, 'Password must be at most 128 characters');

const name = z.string().trim().min(1, 'Name is required').max(100, 'Name is too long');

export const registerSchema = z.object({ email, name, password: newPassword }).strict();
export type RegisterInput = z.infer<typeof registerSchema>;

// Login does not enforce the password policy, so it never reveals it.
export const loginSchema = z
  .object({
    email,
    password: z.string().min(1, 'Password is required').max(128),
  })
  .strict();
export type LoginInput = z.infer<typeof loginSchema>;

export const updateProfileSchema = z.object({ name }).strict();
export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Current password is required').max(128),
    newPassword,
  })
  .strict()
  .refine((value) => value.newPassword !== value.currentPassword, {
    message: 'New password must be different from the current password',
    path: ['newPassword'],
  });
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;
