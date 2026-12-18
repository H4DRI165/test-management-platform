import { Prisma } from '@prisma/client';
import type {
  CreateProjectInput,
  ListProjectsQuery,
  ProjectRole,
  SystemRole,
  UpdateProjectInput,
} from '@tmp/shared';
import { AppError } from '../../lib/errors';
import { prisma } from '../../lib/prisma';

export type Actor = { userId: string; systemRole: SystemRole };

// Explicit selection. The caller's own membership row gives the role.
function projectSelect(userId: string) {
  return {
    id: true,
    name: true,
    description: true,
    archivedAt: true,
    createdAt: true,
    updatedAt: true,
    members: { where: { userId }, select: { role: true }, take: 1 },
  } as const;
}

type ProjectRow = Prisma.ProjectGetPayload<{ select: ReturnType<typeof projectSelect> }>;

export type ProjectView = Omit<ProjectRow, 'members'> & { role: ProjectRole };

export type ProjectListMeta = {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
};

function toView(row: ProjectRow): ProjectView {
  const { members, ...project } = row;
  // Only a system admin can see a project without a membership, and counts as project ADMIN.
  return { ...project, role: members[0]?.role ?? 'ADMIN' };
}

export async function createProject(actor: Actor, input: CreateProjectInput): Promise<ProjectView> {
  // The nested create runs in one transaction: the project never exists without its admin.
  const row = await prisma.project.create({
    data: {
      name: input.name,
      description: input.description || null,
      createdById: actor.userId,
      members: { create: { userId: actor.userId, role: 'ADMIN' } },
    },
    select: projectSelect(actor.userId),
  });
  return toView(row);
}

export async function listProjects(
  actor: Actor,
  query: ListProjectsQuery,
): Promise<{ items: ProjectView[]; meta: ProjectListMeta }> {
  const { page, pageSize, search, archived } = query;

  const where: Prisma.ProjectWhereInput = { archivedAt: archived ? { not: null } : null };
  // A system admin sees every project; everyone else only their own.
  if (actor.systemRole !== 'ADMIN') where.members = { some: { userId: actor.userId } };
  if (search) where.name = { contains: search, mode: Prisma.QueryMode.insensitive };

  const [rows, total] = await prisma.$transaction([
    prisma.project.findMany({
      where,
      select: projectSelect(actor.userId),
      orderBy: [{ name: 'asc' }, { id: 'asc' }],
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.project.count({ where }),
  ]);

  return {
    items: rows.map(toView),
    meta: { page, pageSize, total, totalPages: Math.ceil(total / pageSize) },
  };
}

export async function getProject(actor: Actor, projectId: string): Promise<ProjectView> {
  const row = await prisma.project.findUnique({
    where: { id: projectId },
    select: projectSelect(actor.userId),
  });
  if (!row) throw new AppError('NOT_FOUND', 404, 'Project not found');
  return toView(row);
}

function archivedError(): AppError {
  return new AppError('PROJECT_ARCHIVED', 409, 'Project is archived and read-only');
}

export async function updateProject(
  actor: Actor,
  projectId: string,
  input: UpdateProjectInput,
): Promise<ProjectView> {
  const data: Prisma.ProjectUpdateInput = {};
  if (input.name !== undefined) data.name = input.name;
  if (input.description !== undefined) data.description = input.description || null;

  try {
    // The archivedAt filter closes the race with a simultaneous archive.
    const row = await prisma.project.update({
      where: { id: projectId, archivedAt: null },
      data,
      select: projectSelect(actor.userId),
    });
    return toView(row);
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025') {
      throw archivedError();
    }
    throw error;
  }
}

export async function archiveProject(actor: Actor, projectId: string): Promise<ProjectView> {
  const { count } = await prisma.project.updateMany({
    where: { id: projectId, archivedAt: null },
    data: { archivedAt: new Date() },
  });
  if (count === 0) throw archivedError();
  return getProject(actor, projectId);
}

export async function unarchiveProject(actor: Actor, projectId: string): Promise<ProjectView> {
  const { count } = await prisma.project.updateMany({
    where: { id: projectId, archivedAt: { not: null } },
    data: { archivedAt: null },
  });
  if (count === 0) throw new AppError('PROJECT_NOT_ARCHIVED', 409, 'Project is not archived');
  return getProject(actor, projectId);
}