import type { Project, ProjectRole } from '@prisma/client';
import { prisma } from '../../src/lib/prisma';

type CreateProjectInput = {
  createdById: string;
  name?: string;
  description?: string;
  archived?: boolean;
  /** Extra members. The creator is NOT added automatically: list them here. */
  members?: { userId: string; role: ProjectRole }[];
};

/** Creates a project directly in the database. */
export function createProject(input: CreateProjectInput): Promise<Project> {
  return prisma.project.create({
    data: {
      name: input.name ?? 'Test Project',
      description: input.description ?? null,
      createdById: input.createdById,
      archivedAt: input.archived ? new Date() : null,
      members: { create: input.members ?? [] },
    },
  });
}