import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../../src/app';
import { prisma } from '../../src/lib/prisma';
import { issueRefreshToken, rotateRefreshToken, signAccessToken } from '../../src/lib/tokens';
import { createUser } from '../factories/user';

const app = createApp();

const USERS = '/api/v1/admin/users';

type TestUser = Awaited<ReturnType<typeof createUser>>;

async function bearer(user: TestUser): Promise<string> {
  return `Bearer ${await signAccessToken(user)}`;
}

async function listAs(actor: TestUser, query: Record<string, string> = {}) {
  return request(app)
    .get(USERS)
    .query(query)
    .set('Authorization', await bearer(actor));
}

async function patchAs(actor: TestUser, targetId: string, body: Record<string, unknown>) {
  return request(app)
    .patch(`${USERS}/${targetId}`)
    .set('Authorization', await bearer(actor))
    .send(body);
}

describe('GET /admin/users', () => {
  it('returns 401 without a token', async () => {
    const res = await request(app).get(USERS);
    expect(res.status).toBe(401);
  });

  it('returns 403 for a non-admin', async () => {
    const user = await createUser();
    const res = await listAs(user);
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });

  it('lists users with pagination meta and no secrets', async () => {
    const admin = await createUser({ systemRole: 'ADMIN' });
    await createUser();

    const res = await listAs(admin);
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(2);
    expect(res.body.meta).toEqual({ page: 1, pageSize: 20, total: 2, totalPages: 1 });
    expect(res.body.data[0]).toHaveProperty('isActive');
    expect(JSON.stringify(res.body)).not.toContain('passwordHash');
  });

  it('searches name and email, case-insensitive', async () => {
    const admin = await createUser({ systemRole: 'ADMIN' });
    await createUser({ email: 'alice@example.com', name: 'Alice Smith' });
    await createUser({ email: 'bob@example.com', name: 'Bob Jones' });

    const byEmail = await listAs(admin, { search: 'ALICE' });
    expect(byEmail.body.data.map((u: { email: string }) => u.email)).toEqual(['alice@example.com']);

    const byName = await listAs(admin, { search: 'jones' });
    expect(byName.body.data.map((u: { email: string }) => u.email)).toEqual(['bob@example.com']);
  });

  it('filters by systemRole and isActive', async () => {
    const admin = await createUser({ systemRole: 'ADMIN' });
    await createUser({ isActive: false });
    await createUser();

    const inactive = await listAs(admin, { isActive: 'false' });
    expect(inactive.body.data).toHaveLength(1);
    expect(inactive.body.data[0].isActive).toBe(false);

    const admins = await listAs(admin, { systemRole: 'ADMIN' });
    expect(admins.body.data).toHaveLength(1);
    expect(admins.body.data[0].id).toBe(admin.id);
  });

  it('paginates', async () => {
    const admin = await createUser({ systemRole: 'ADMIN' });
    await createUser();
    await createUser();
    await createUser();

    const res = await listAs(admin, { page: '2', pageSize: '2' });
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(2);
    expect(res.body.meta).toEqual({ page: 2, pageSize: 2, total: 4, totalPages: 2 });
  });

  it('rejects unknown query parameters', async () => {
    const admin = await createUser({ systemRole: 'ADMIN' });
    const res = await listAs(admin, { sort: 'name' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });
});

describe('PATCH /admin/users/:id', () => {
  it('returns 401 without a token', async () => {
    const res = await request(app).patch(`${USERS}/${randomUUID()}`).send({ isActive: false });
    expect(res.status).toBe(401);
  });

  it('returns 403 for a non-admin', async () => {
    const user = await createUser();
    const other = await createUser();
    const res = await patchAs(user, other.id, { isActive: false });
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
    expect((await prisma.user.findUniqueOrThrow({ where: { id: other.id } })).isActive).toBe(true);
  });

  it('returns 404 for an unknown user', async () => {
    const admin = await createUser({ systemRole: 'ADMIN' });
    const res = await patchAs(admin, randomUUID(), { isActive: false });
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });

  it('returns 400 for an id that is not a UUID', async () => {
    const admin = await createUser({ systemRole: 'ADMIN' });
    const res = await patchAs(admin, 'not-a-uuid', { isActive: false });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('returns 400 for an empty body', async () => {
    const admin = await createUser({ systemRole: 'ADMIN' });
    const target = await createUser();
    const res = await patchAs(admin, target.id, {});
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('rejects unknown fields such as email and changes nothing', async () => {
    const admin = await createUser({ systemRole: 'ADMIN' });
    const target = await createUser();
    const res = await patchAs(admin, target.id, { isActive: false, email: 'x@example.com' });
    expect(res.status).toBe(400);

    const stored = await prisma.user.findUniqueOrThrow({ where: { id: target.id } });
    expect(stored.isActive).toBe(true);
    expect(stored.email).toBe(target.email);
  });

  it('deactivates a user, revokes refresh tokens and kills existing access tokens', async () => {
    const admin = await createUser({ systemRole: 'ADMIN' });
    const target = await createUser();
    const refresh = await issueRefreshToken(target.id);
    const targetBearer = await bearer(target);

    const res = await patchAs(admin, target.id, { isActive: false });
    expect(res.status).toBe(200);
    expect(res.body.data.user).toMatchObject({ id: target.id, isActive: false });
    expect(JSON.stringify(res.body)).not.toContain('passwordHash');

    await expect(rotateRefreshToken(refresh.token)).rejects.toMatchObject({ httpStatus: 401 });
    const me = await request(app).get('/api/v1/users/me').set('Authorization', targetBearer);
    expect(me.status).toBe(401);
  });

  it('reactivates a user', async () => {
    const admin = await createUser({ systemRole: 'ADMIN' });
    const target = await createUser({ isActive: false });

    const res = await patchAs(admin, target.id, { isActive: true });
    expect(res.status).toBe(200);
    expect((await prisma.user.findUniqueOrThrow({ where: { id: target.id } })).isActive).toBe(true);
  });

  it('promotes a user to system ADMIN', async () => {
    const admin = await createUser({ systemRole: 'ADMIN' });
    const target = await createUser();

    const res = await patchAs(admin, target.id, { systemRole: 'ADMIN' });
    expect(res.status).toBe(200);
    expect(res.body.data.user.systemRole).toBe('ADMIN');
  });

  it('demotes an admin when another active admin exists', async () => {
    const admin = await createUser({ systemRole: 'ADMIN' });
    const other = await createUser({ systemRole: 'ADMIN' });

    const res = await patchAs(admin, other.id, { systemRole: 'USER' });
    expect(res.status).toBe(200);
    expect((await prisma.user.findUniqueOrThrow({ where: { id: other.id } })).systemRole).toBe(
      'USER',
    );
  });

  it('refuses to demote the last system admin', async () => {
    const admin = await createUser({ systemRole: 'ADMIN' });
    const res = await patchAs(admin, admin.id, { systemRole: 'USER' });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('LAST_SYSTEM_ADMIN');
    expect((await prisma.user.findUniqueOrThrow({ where: { id: admin.id } })).systemRole).toBe(
      'ADMIN',
    );
  });

  it('refuses to deactivate the last system admin', async () => {
    const admin = await createUser({ systemRole: 'ADMIN' });
    const res = await patchAs(admin, admin.id, { isActive: false });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('LAST_SYSTEM_ADMIN');
    expect((await prisma.user.findUniqueOrThrow({ where: { id: admin.id } })).isActive).toBe(true);
  });

  it('does not count an inactive admin as a remaining admin', async () => {
    const admin = await createUser({ systemRole: 'ADMIN' });
    await createUser({ systemRole: 'ADMIN', isActive: false });

    const res = await patchAs(admin, admin.id, { systemRole: 'USER' });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('LAST_SYSTEM_ADMIN');
  });

  it('lets only one of two simultaneous demotions succeed', async () => {
    const a = await createUser({ systemRole: 'ADMIN' });
    const b = await createUser({ systemRole: 'ADMIN' });
    const bearerA = await bearer(a);
    const bearerB = await bearer(b);

    const responses = await Promise.all([
      request(app)
        .patch(`${USERS}/${b.id}`)
        .set('Authorization', bearerA)
        .send({ systemRole: 'USER' }),
      request(app)
        .patch(`${USERS}/${a.id}`)
        .set('Authorization', bearerB)
        .send({ systemRole: 'USER' }),
    ]);

    // The loser gets 409 (guard) or 403 (already demoted before its auth check ran).
    expect(responses.filter((res) => res.status === 200)).toHaveLength(1);
    expect(await prisma.user.count({ where: { systemRole: 'ADMIN', isActive: true } })).toBe(1);
  });
});
