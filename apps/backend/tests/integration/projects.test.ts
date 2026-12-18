import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../../src/app';
import { prisma } from '../../src/lib/prisma';
import { signAccessToken } from '../../src/lib/tokens';
import { createProject } from '../factories/project';
import { createUser } from '../factories/user';

const app = createApp();

const PROJECTS = '/api/v1/projects';

type TestUser = Awaited<ReturnType<typeof createUser>>;

async function bearer(user: TestUser): Promise<string> {
  return `Bearer ${await signAccessToken(user)}`;
}

async function getAs(user: TestUser, path: string, query: Record<string, string> = {}) {
  return request(app)
    .get(path)
    .query(query)
    .set('Authorization', await bearer(user));
}

async function postAs(user: TestUser, path: string, body: Record<string, unknown> = {}) {
  return request(app)
    .post(path)
    .set('Authorization', await bearer(user))
    .send(body);
}

async function patchAs(user: TestUser, path: string, body: Record<string, unknown>) {
  return request(app)
    .patch(path)
    .set('Authorization', await bearer(user))
    .send(body);
}

describe('POST /projects', () => {
  it('returns 401 without a token', async () => {
    const res = await request(app).post(PROJECTS).send({ name: 'X' });
    expect(res.status).toBe(401);
  });

  it('creates the project and makes the creator project ADMIN', async () => {
    const user = await createUser();
    const res = await postAs(user, PROJECTS, { name: '  Shop  ', description: 'Web shop' });

    expect(res.status).toBe(201);
    expect(res.body.data.project).toMatchObject({
      name: 'Shop',
      description: 'Web shop',
      role: 'ADMIN',
      archivedAt: null,
    });

    const member = await prisma.projectMember.findFirstOrThrow({
      where: { projectId: res.body.data.project.id },
    });
    expect(member).toMatchObject({ userId: user.id, role: 'ADMIN' });
  });

  it('rejects a missing name', async () => {
    const user = await createUser();
    const res = await postAs(user, PROJECTS, { name: '   ' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(await prisma.project.count()).toBe(0);
  });

  it('rejects unknown fields such as createdById', async () => {
    const user = await createUser();
    const other = await createUser();
    const res = await postAs(user, PROJECTS, { name: 'X', createdById: other.id });
    expect(res.status).toBe(400);
    expect(await prisma.project.count()).toBe(0);
  });
});

describe('GET /projects', () => {
  it('returns 401 without a token', async () => {
    const res = await request(app).get(PROJECTS);
    expect(res.status).toBe(401);
  });

  it('lists only the projects the user belongs to, with the role', async () => {
    const user = await createUser();
    const other = await createUser();
    await createProject({
      createdById: other.id,
      name: 'Mine',
      members: [{ userId: user.id, role: 'QA' }],
    });
    await createProject({
      createdById: other.id,
      name: 'Not mine',
      members: [{ userId: other.id, role: 'ADMIN' }],
    });

    const res = await getAs(user, PROJECTS);
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(1);
    expect(res.body.data[0]).toMatchObject({ name: 'Mine', role: 'QA' });
    expect(res.body.meta).toEqual({ page: 1, pageSize: 20, total: 1, totalPages: 1 });
  });

  it('lets a system admin see every project as ADMIN', async () => {
    const admin = await createUser({ systemRole: 'ADMIN' });
    const other = await createUser();
    await createProject({ createdById: other.id, members: [{ userId: other.id, role: 'ADMIN' }] });

    const res = await getAs(admin, PROJECTS);
    expect(res.body.data).toHaveLength(1);
    expect(res.body.data[0].role).toBe('ADMIN');
  });

  it('hides archived projects unless archived=true', async () => {
    const user = await createUser();
    const member = [{ userId: user.id, role: 'ADMIN' as const }];
    await createProject({ createdById: user.id, name: 'Active', members: member });
    await createProject({ createdById: user.id, name: 'Old', archived: true, members: member });

    const active = await getAs(user, PROJECTS);
    expect(active.body.data.map((p: { name: string }) => p.name)).toEqual(['Active']);

    const archived = await getAs(user, PROJECTS, { archived: 'true' });
    expect(archived.body.data.map((p: { name: string }) => p.name)).toEqual(['Old']);
  });

  it('searches by name (case-insensitive) and paginates', async () => {
    const user = await createUser();
    const member = [{ userId: user.id, role: 'ADMIN' as const }];
    await createProject({ createdById: user.id, name: 'Alpha Shop', members: member });
    await createProject({ createdById: user.id, name: 'Beta Shop', members: member });
    await createProject({ createdById: user.id, name: 'Gamma', members: member });

    const found = await getAs(user, PROJECTS, { search: 'SHOP' });
    expect(found.body.data).toHaveLength(2);

    const page = await getAs(user, PROJECTS, { page: '2', pageSize: '2' });
    expect(page.body.data).toHaveLength(1);
    expect(page.body.meta).toEqual({ page: 2, pageSize: 2, total: 3, totalPages: 2 });
  });

  it('rejects unknown query parameters', async () => {
    const user = await createUser();
    const res = await getAs(user, PROJECTS, { sort: 'name' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });
});

describe('GET /projects/:projectId', () => {
  it('returns the project to a member', async () => {
    const user = await createUser();
    const project = await createProject({
      createdById: user.id,
      members: [{ userId: user.id, role: 'DEVELOPER' }],
    });

    const res = await getAs(user, `${PROJECTS}/${project.id}`);
    expect(res.status).toBe(200);
    expect(res.body.data.project).toMatchObject({ id: project.id, role: 'DEVELOPER' });
  });

  it('gives a non-member the same 404 as a project that does not exist', async () => {
    const owner = await createUser();
    const stranger = await createUser();
    const project = await createProject({
      createdById: owner.id,
      members: [{ userId: owner.id, role: 'ADMIN' }],
    });

    const real = await getAs(stranger, `${PROJECTS}/${project.id}`);
    const missing = await getAs(stranger, `${PROJECTS}/${randomUUID()}`);

    expect(real.status).toBe(404);
    expect(missing.status).toBe(404);
    expect(real.body.error.code).toBe(missing.body.error.code);
    expect(real.body.error.message).toBe(missing.body.error.message);
  });

  it('lets a system admin open any project as ADMIN', async () => {
    const admin = await createUser({ systemRole: 'ADMIN' });
    const owner = await createUser();
    const project = await createProject({
      createdById: owner.id,
      members: [{ userId: owner.id, role: 'ADMIN' }],
    });

    const res = await getAs(admin, `${PROJECTS}/${project.id}`);
    expect(res.status).toBe(200);
    expect(res.body.data.project.role).toBe('ADMIN');
  });

  it('returns 400 for an id that is not a UUID', async () => {
    const user = await createUser();
    const res = await getAs(user, `${PROJECTS}/not-a-uuid`);
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });
});

describe('PATCH /projects/:projectId', () => {
  async function setup(role: 'ADMIN' | 'QA' | 'DEVELOPER', archived = false) {
    const user = await createUser();
    const project = await createProject({
      createdById: user.id,
      name: 'Before',
      archived,
      members: [{ userId: user.id, role }],
    });
    return { user, project, path: `${PROJECTS}/${project.id}` };
  }

  it('lets a project ADMIN update name and description', async () => {
    const { user, path } = await setup('ADMIN');
    const res = await patchAs(user, path, { name: 'After', description: 'New text' });
    expect(res.status).toBe(200);
    expect(res.body.data.project).toMatchObject({ name: 'After', description: 'New text' });
  });

  it('clears the description with null', async () => {
    const { user, path } = await setup('ADMIN');
    await patchAs(user, path, { description: 'Something' });
    const res = await patchAs(user, path, { description: null });
    expect(res.body.data.project.description).toBeNull();
  });

  it.each(['QA', 'DEVELOPER'] as const)('returns 403 for %s and changes nothing', async (role) => {
    const { user, project, path } = await setup(role);
    const res = await patchAs(user, path, { name: 'Hacked' });
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
    expect((await prisma.project.findUniqueOrThrow({ where: { id: project.id } })).name).toBe(
      'Before',
    );
  });

  it('returns 404 for a non-member', async () => {
    const { project } = await setup('ADMIN');
    const stranger = await createUser();
    const res = await patchAs(stranger, `${PROJECTS}/${project.id}`, { name: 'X' });
    expect(res.status).toBe(404);
  });

  it('rejects writes on an archived project with 409 PROJECT_ARCHIVED', async () => {
    const { user, path } = await setup('ADMIN', true);
    const res = await patchAs(user, path, { name: 'After' });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('PROJECT_ARCHIVED');
  });

  it('returns 400 for an empty body or unknown fields', async () => {
    const { user, path } = await setup('ADMIN');
    expect((await patchAs(user, path, {})).status).toBe(400);
    expect((await patchAs(user, path, { name: 'X', archivedAt: null })).status).toBe(400);
  });
});

describe('POST /projects/:projectId/archive and /unarchive', () => {
  it('archives and unarchives as project ADMIN', async () => {
    const user = await createUser();
    const project = await createProject({
      createdById: user.id,
      members: [{ userId: user.id, role: 'ADMIN' }],
    });
    const path = `${PROJECTS}/${project.id}`;

    const archived = await postAs(user, `${path}/archive`);
    expect(archived.status).toBe(200);
    expect(archived.body.data.project.archivedAt).not.toBeNull();

    const again = await postAs(user, `${path}/archive`);
    expect(again.status).toBe(409);
    expect(again.body.error.code).toBe('PROJECT_ARCHIVED');

    const unarchived = await postAs(user, `${path}/unarchive`);
    expect(unarchived.status).toBe(200);
    expect(unarchived.body.data.project.archivedAt).toBeNull();

    const notArchived = await postAs(user, `${path}/unarchive`);
    expect(notArchived.status).toBe(409);
    expect(notArchived.body.error.code).toBe('PROJECT_NOT_ARCHIVED');
  });

  it.each(['QA', 'DEVELOPER'] as const)('returns 403 for %s', async (role) => {
    const owner = await createUser();
    const user = await createUser();
    const project = await createProject({
      createdById: owner.id,
      members: [
        { userId: owner.id, role: 'ADMIN' },
        { userId: user.id, role },
      ],
    });
    const path = `${PROJECTS}/${project.id}`;

    expect((await postAs(user, `${path}/archive`)).status).toBe(403);
    expect((await postAs(user, `${path}/unarchive`)).status).toBe(403);
    expect((await prisma.project.findUniqueOrThrow({ where: { id: project.id } })).archivedAt).toBeNull();
  });

  it('returns 404 for a non-member', async () => {
    const owner = await createUser();
    const stranger = await createUser();
    const project = await createProject({
      createdById: owner.id,
      members: [{ userId: owner.id, role: 'ADMIN' }],
    });
    const res = await postAs(stranger, `${PROJECTS}/${project.id}/archive`);
    expect(res.status).toBe(404);
  });
});