import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { CSRF_HEADER, CSRF_HEADER_VALUE } from '@tmp/shared';
import { createApp } from '../../src/app';
import { env } from '../../src/config/env';
import { prisma } from '../../src/lib/prisma';
import { verifyAccessToken } from '../../src/lib/tokens';
import { createUser } from '../factories/user';

const app = createApp();

const REGISTER = '/api/v1/auth/register';
const LOGIN = '/api/v1/auth/login';
const REFRESH = '/api/v1/auth/refresh';
const LOGOUT = '/api/v1/auth/logout';

function asString(value: unknown): string {
  if (typeof value !== 'string') throw new Error('Expected a string');
  return value;
}

function setCookies(res: request.Response): string[] {
  const header: unknown = res.headers['set-cookie'];
  if (Array.isArray(header)) {
    return header.filter((value): value is string => typeof value === 'string');
  }
  return typeof header === 'string' ? [header] : [];
}

/** "refresh_token=<value>" pair, ready to send back in a Cookie header. */
function refreshCookie(res: request.Response): string {
  const pair = setCookies(res)
    .map((cookie) => cookie.split(';')[0])
    .find((cookie) => cookie?.startsWith('refresh_token='));
  if (!pair) throw new Error('No refresh cookie in response');
  return pair;
}

function loginWith(email: string, password: string, target: Parameters<typeof request>[0] = app) {
  return request(target).post(LOGIN).send({ email, password });
}

function postWithCsrf(path: string, cookie?: string) {
  const req = request(app).post(path).set(CSRF_HEADER, CSRF_HEADER_VALUE);
  return cookie ? req.set('Cookie', cookie) : req;
}

describe('POST /auth/register', () => {
  it('creates a USER, normalises the email and never returns secrets', async () => {
    const res = await request(app)
      .post(REGISTER)
      .send({ email: ' New@Example.com ', name: 'New User', password: 'long-enough-pass' });

    expect(res.status).toBe(201);
    expect(res.body.data.user).toMatchObject({
      email: 'new@example.com',
      name: 'New User',
      systemRole: 'USER',
    });
    expect(JSON.stringify(res.body)).not.toContain('passwordHash');

    const stored = await prisma.user.findUniqueOrThrow({ where: { email: 'new@example.com' } });
    expect(stored.passwordHash.startsWith('$argon2id$')).toBe(true);
  });

  it('returns 409 EMAIL_TAKEN for a duplicate email (case-insensitive)', async () => {
    await createUser({ email: 'dup@example.com' });
    const res = await request(app)
      .post(REGISTER)
      .send({ email: 'DUP@example.com', name: 'Dup', password: 'long-enough-pass' });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('EMAIL_TAKEN');
  });

  it('rejects unknown fields such as systemRole and creates nothing', async () => {
    const res = await request(app).post(REGISTER).send({
      email: 'evil@example.com',
      name: 'Evil',
      password: 'long-enough-pass',
      systemRole: 'ADMIN',
    });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(await prisma.user.count()).toBe(0);
  });

  it('rejects a password shorter than 10 characters', async () => {
    const res = await request(app)
      .post(REGISTER)
      .send({ email: 'short@example.com', name: 'Short', password: '123456789' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('returns 403 when registration is disabled', async () => {
    env.ALLOW_REGISTRATION = false;
    try {
      const res = await request(app)
        .post(REGISTER)
        .send({ email: 'off@example.com', name: 'Off', password: 'long-enough-pass' });
      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('REGISTRATION_DISABLED');
    } finally {
      env.ALLOW_REGISTRATION = true;
    }
  });
});

describe('POST /auth/login', () => {
  it('returns an access token and sets a hardened refresh cookie', async () => {
    const user = await createUser();
    const res = await loginWith(user.email, user.plainPassword);

    expect(res.status).toBe(200);
    expect(res.body.data.user).toMatchObject({ id: user.id, email: user.email });
    expect(res.body.data.refreshToken).toBeUndefined();

    const claims = await verifyAccessToken(asString(res.body.data.accessToken));
    expect(claims).toEqual({ userId: user.id, systemRole: 'USER' });

    const cookie = setCookies(res).join('; ');
    expect(cookie).toContain('refresh_token=');
    expect(cookie).toContain('HttpOnly');
    expect(cookie).toContain('SameSite=Strict');
    expect(cookie).toContain('Path=/api/v1/auth');
  });

  it('returns the same 401 for wrong password, unknown email and inactive user', async () => {
    const user = await createUser();
    const inactive = await createUser({ isActive: false });

    const responses = await Promise.all([
      loginWith(user.email, 'wrong-password-1'),
      loginWith('nobody@example.com', 'whatever-password-1'),
      loginWith(inactive.email, inactive.plainPassword),
    ]);

    for (const res of responses) {
      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe('INVALID_CREDENTIALS');
    }
    expect(new Set(responses.map((res) => res.body.error.message)).size).toBe(1);
  });
});

describe('POST /auth/refresh', () => {
  it('rotates the refresh token and returns a new access token', async () => {
    const user = await createUser();
    const cookie = refreshCookie(await loginWith(user.email, user.plainPassword));

    const res = await postWithCsrf(REFRESH, cookie);
    expect(res.status).toBe(200);
    expect(res.body.data.user.id).toBe(user.id);
    expect((await verifyAccessToken(asString(res.body.data.accessToken))).userId).toBe(user.id);
    expect(refreshCookie(res)).not.toBe(cookie);
  });

  it('reusing a rotated token returns 401 and revokes the whole family', async () => {
    const user = await createUser();
    const oldCookie = refreshCookie(await loginWith(user.email, user.plainPassword));
    const rotated = await postWithCsrf(REFRESH, oldCookie);
    const newCookie = refreshCookie(rotated);

    const reuse = await postWithCsrf(REFRESH, oldCookie);
    expect(reuse.status).toBe(401);
    expect(reuse.body.error.code).toBe('INVALID_REFRESH_TOKEN');
    expect(setCookies(reuse).join(';')).toContain('refresh_token=;');

    const afterRevoke = await postWithCsrf(REFRESH, newCookie);
    expect(afterRevoke.status).toBe(401);
  });

  it('returns 401 without a cookie', async () => {
    const res = await postWithCsrf(REFRESH);
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('INVALID_REFRESH_TOKEN');
  });

  it('returns 403 without the CSRF header', async () => {
    const user = await createUser();
    const cookie = refreshCookie(await loginWith(user.email, user.plainPassword));
    const res = await request(app).post(REFRESH).set('Cookie', cookie);
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('CSRF_REJECTED');
  });

  it('returns 403 when the Origin does not match the Host', async () => {
    const user = await createUser();
    const cookie = refreshCookie(await loginWith(user.email, user.plainPassword));
    const res = await postWithCsrf(REFRESH, cookie).set('Origin', 'http://evil.example');
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('CSRF_REJECTED');
  });

  it('returns 401 for a user deactivated after login', async () => {
    const user = await createUser();
    const cookie = refreshCookie(await loginWith(user.email, user.plainPassword));
    await prisma.user.update({ where: { id: user.id }, data: { isActive: false } });

    const res = await postWithCsrf(REFRESH, cookie);
    expect(res.status).toBe(401);
  });
});

describe('POST /auth/logout', () => {
  it('revokes the family, clears the cookie and returns 204', async () => {
    const user = await createUser();
    const cookie = refreshCookie(await loginWith(user.email, user.plainPassword));

    const res = await postWithCsrf(LOGOUT, cookie);
    expect(res.status).toBe(204);
    expect(setCookies(res).join(';')).toContain('refresh_token=;');

    expect((await postWithCsrf(REFRESH, cookie)).status).toBe(401);
  });

  it('returns 204 even without a cookie', async () => {
    const res = await postWithCsrf(LOGOUT);
    expect(res.status).toBe(204);
  });

  it('returns 403 without the CSRF header', async () => {
    const res = await request(app).post(LOGOUT);
    expect(res.status).toBe(403);
  });
});

describe('auth rate limits', () => {
  it('limits repeated attempts per IP with the standard error shape', async () => {
    const limited = createApp({ rateLimit: { ipLimit: 3, emailLimit: 100 } });

    for (let i = 0; i < 3; i += 1) {
      const res = await loginWith(`user${i}@example.com`, 'wrong-password-1', limited);
      expect(res.status).toBe(401);
    }

    const blocked = await loginWith('another@example.com', 'wrong-password-1', limited);
    expect(blocked.status).toBe(429);
    expect(blocked.body.error.code).toBe('RATE_LIMITED');
    expect(blocked.body.error.requestId).toBeTruthy();
  });

  it('limits repeated attempts per email without blocking other emails', async () => {
    const limited = createApp({ rateLimit: { ipLimit: 100, emailLimit: 3 } });

    for (let i = 0; i < 3; i += 1) {
      const res = await loginWith('target@example.com', 'wrong-password-1', limited);
      expect(res.status).toBe(401);
    }

    const blocked = await loginWith('target@example.com', 'wrong-password-1', limited);
    expect(blocked.status).toBe(429);

    const other = await loginWith('other@example.com', 'wrong-password-1', limited);
    expect(other.status).toBe(401);
  });
});
