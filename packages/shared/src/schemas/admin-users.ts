import { z } from 'zod';
import { SYSTEM_ROLES } from '../enums';
import { paginationQuerySchema } from './common';

// Query strings arrive as text: "true" or "false".
const booleanFlag = z.enum(['true', 'false']).transform((value) => value === 'true');

export const listUsersQuerySchema = z
  .object({
    ...paginationQuerySchema.shape,
    search: z.string().trim().max(100).optional(),
    systemRole: z.enum(SYSTEM_ROLES).optional(),
    isActive: booleanFlag.optional(),
  })
  .strict();
export type ListUsersQuery = z.infer<typeof listUsersQuerySchema>;

export const updateUserSchema = z
  .object({
    systemRole: z.enum(SYSTEM_ROLES).optional(),
    isActive: z.boolean().optional(),
  })
  .strict()
  .refine((value) => value.systemRole !== undefined || value.isActive !== undefined, {
    message: 'Provide systemRole or isActive',
  });
export type UpdateUserInput = z.infer<typeof updateUserSchema>;
