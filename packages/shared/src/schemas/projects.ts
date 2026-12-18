import { z } from 'zod';
import { paginationQuerySchema } from './common';

const name = z.string().trim().min(1, 'Name is required').max(100, 'Name is too long');
const description = z.string().trim().max(2000, 'Description is too long');

// Query strings arrive as text: "true" or "false". Missing means false.
const flag = z
  .enum(['true', 'false'])
  .default('false')
  .transform((value) => value === 'true');

export const projectIdParamSchema = z.object({ projectId: z.string().uuid() }).strict();
export type ProjectIdParam = z.infer<typeof projectIdParamSchema>;

export const createProjectSchema = z.object({ name, description: description.optional() }).strict();
export type CreateProjectInput = z.infer<typeof createProjectSchema>;

export const updateProjectSchema = z
  .object({
    name: name.optional(),
    description: description.nullable().optional(),
  })
  .strict()
  .refine((value) => value.name !== undefined || value.description !== undefined, {
    message: 'Provide name or description',
  });
export type UpdateProjectInput = z.infer<typeof updateProjectSchema>;

export const listProjectsQuerySchema = z
  .object({
    ...paginationQuerySchema.shape,
    search: z.string().trim().max(100).optional(),
    archived: flag,
  })
  .strict();
export type ListProjectsQuery = z.infer<typeof listProjectsQuerySchema>;