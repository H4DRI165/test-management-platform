import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../../src/app';
import { prisma } from '../../src/lib/prisma';
import { issueRefreshToken, rotateRefreshToken, signAccessToken } from '../../src/lib/tokens';
import { createUser } from '../factories/user';

const app = createApp();

const ME = '/api/v1/users/me';
const PASSWORD = '/api/v1/users/me/password';
const LOGIN = '/api/v1/auth/login';

async function authed(user: Awaited<ReturnType<typeof createUser>>) {
  return `Bearer ${await signAccessToken(user)}`;
}

describe('GET /users/me', () => {
  it('returns 401 without a token', async () => {
    const res = await request(app).get(ME);
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHENTICATED');
  });

  it('returns the own profile without secrets', async () => {
    const user = await createUser({ name: 'Quinn' });
    const res = await request(app)
      .get(ME)
      .set('Authorization', await authed(user));

    expect(res.status).toBe(200);
    expect(res.body.data.user).toMatchObject({ id: user.id, email: user.email, name: 'Quinn' });
    expect(JSON.stringify(res.body)).not.toContain('passwordHash');
  });
});

describe('PATCH /users/me', () => {
  it('returns 401 without a token', async () => {
    const res = await request(app).patch(ME).send({ name: 'X' });
    expect(res.status).toBe(401);
  });

  it('updates the name', async () => {
    const user = await createUser({ name: 'Old Name' });
    const res = await request(app)
      .patch(ME)
      .set('Authorization', await authed(user))
      .send({ name: '  New Name  ' });

    expect(res.status).toBe(200);
    expect(res.body.data.user.name).toBe('New Name');
    expect((await prisma.user.findUniqueOrThrow({ where: { id: user.id } })).name).toBe('New Name');
  });

  it('rejects unknown fields such as email and changes nothing', async () => {
    const user = await createUser({ name: 'Keep' });
    const res = await request(app)
      .patch(ME)
      .set('Authorization', await authed(user))
      .send({ name: 'Changed', email: 'other@example.com' });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    const stored = await prisma.user.findUniqueOrThrow({ where: { id: user.id } });
    expect(stored.name).toBe('Keep');
    expect(stored.email).toBe(user.email);
  });
});

describe('POST /users/me/password', () => {
  it('returns 401 without a token', async () => {
    const res = await request(app)
      .post(PASSWORD)
      .send({ currentPassword: 'old-password-1', newPassword: 'new-password-123' });
    expect(res.status).toBe(401);
  });

  it('changes the password: old one stops working, new one works', async () => {
    const user = await createUser();
    const res = await request(app)
      .post(PASSWORD)
      .set('Authorization', await authed(user))
      .send({ currentPassword: user.plainPassword, newPassword: 'brand-new-password' });
    expect(res.status).toBe(204);

    const oldLogin = await request(app)
      .post(LOGIN)
      .send({ email: user.email, password: user.plainPassword });
    expect(oldLogin.status).toBe(401);

    const newLogin = await request(app)
      .post(LOGIN)
      .send({ email: user.email, password: 'brand-new-password' });
    expect(newLogin.status).toBe(200);
  });

  it('revokes every refresh token of the user', async () => {
    const user = await createUser();
    const a = await issueRefreshToken(user.id);
    const b = await issueRefreshToken(user.id);

    const res = await request(app)
      .post(PASSWORD)
      .set('Authorization', await authed(user))
      .send({ currentPassword: user.plainPassword, newPassword: 'brand-new-password' });
    expect(res.status).toBe(204);

    await expect(rotateRefreshToken(a.token)).rejects.toMatchObject({ httpStatus: 401 });
    await expect(rotateRefreshToken(b.token)).rejects.toMatchObject({ httpStatus: 401 });
  });

  it('rejects a wrong current password with 400 and changes nothing', async () => {
    const user = await createUser();
    const res = await request(app)
      .post(PASSWORD)
      .set('Authorization', await authed(user))
      .send({ currentPassword: 'not-the-password', newPassword: 'brand-new-password' });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_CURRENT_PASSWORD');
    const stored = await prisma.user.findUniqueOrThrow({ where: { id: user.id } });
    expect(stored.passwordHash).toBe(user.passwordHash);
  });

  it('rejects a new password equal to the current one', async () => {
    const user = await createUser();
    const res = await request(app)
      .post(PASSWORD)
      .set('Authorization', await authed(user))
      .send({ currentPassword: user.plainPassword, newPassword: user.plainPassword });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('rejects a new password shorter than 10 characters', async () => {
    const user = await createUser();
    const res = await request(app)
      .post(PASSWORD)
      .set('Authorization', await authed(user))
      .send({ currentPassword: user.plainPassword, newPassword: 'short' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });
});
