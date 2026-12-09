import { randomUUID } from 'node:crypto';
import express from 'express';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { prisma } from '../../src/lib/prisma';
import { signAccessToken } from '../../src/lib/tokens';
import { authenticate } from '../../src/middleware/authenticate';
import { errorHandler } from '../../src/middleware/error-handler';
import { createUser } from '../factories/user';

// Minimal app: only the middleware under test and the real error handler.
const app = express();
app.get('/protected', authenticate, (req, res) => {
  res.json({ data: req.auth });
});
app.use(errorHandler);

function get(token?: string, scheme = 'Bearer') {
  const req = request(app).get('/protected');
  return token ? req.set('Authorization', `${scheme} ${token}`) : req;
}

describe('authenticate middleware', () => {
  it('rejects a request without an Authorization header', async () => {
    const res = await get();
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHENTICATED');
  });

  it('rejects a non-Bearer scheme', async () => {
    const user = await createUser();
    const token = await signAccessToken(user);
    const res = await get(token, 'Basic');
    expect(res.status).toBe(401);
  });

  it('rejects a malformed token', async () => {
    const res = await get('not.a.jwt');
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHENTICATED');
  });

  it('accepts a valid token for an active user and sets req.auth', async () => {
    const user = await createUser();
    const res = await get(await signAccessToken(user));
    expect(res.status).toBe(200);
    expect(res.body.data).toEqual({ userId: user.id, systemRole: 'USER' });
  });

  it('takes the role from the database, not from the token', async () => {
    const user = await createUser({ systemRole: 'USER' });
    const token = await signAccessToken(user); // token says USER
    await prisma.user.update({ where: { id: user.id }, data: { systemRole: 'ADMIN' } });

    const res = await get(token);
    expect(res.status).toBe(200);
    expect(res.body.data.systemRole).toBe('ADMIN');
  });

  it('rejects a valid token once the user is deactivated', async () => {
    const user = await createUser();
    const token = await signAccessToken(user);
    await prisma.user.update({ where: { id: user.id }, data: { isActive: false } });

    const res = await get(token);
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHENTICATED');
  });

  it('rejects a valid token whose user does not exist', async () => {
    const token = await signAccessToken({ id: randomUUID(), systemRole: 'USER' });
    const res = await get(token);
    expect(res.status).toBe(401);
  });

  it('returns the same message for every failure', async () => {
    const inactive = await createUser({ isActive: false });
    const responses = await Promise.all([
      get(),
      get('not.a.jwt'),
      get(await signAccessToken(inactive)),
      get(await signAccessToken({ id: randomUUID(), systemRole: 'USER' })),
    ]);
    const messages = new Set(responses.map((res) => res.body.error.message));
    expect(messages.size).toBe(1);
  });
});
