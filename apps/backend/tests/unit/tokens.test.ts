import { randomUUID } from 'node:crypto';
import { SignJWT, UnsecuredJWT } from 'jose';
import { describe, expect, it } from 'vitest';
import { env } from '../../src/config/env';
import { AppError } from '../../src/lib/errors';
import { signAccessToken, verifyAccessToken } from '../../src/lib/tokens';

const key = new TextEncoder().encode(env.JWT_ACCESS_SECRET);
const nowSeconds = () => Math.floor(Date.now() / 1000);

async function expectRejected(token: string) {
  await expect(verifyAccessToken(token)).rejects.toMatchObject({
    code: 'UNAUTHENTICATED',
    httpStatus: 401,
  });
  await expect(verifyAccessToken(token)).rejects.toBeInstanceOf(AppError);
}

describe('access token', () => {
  it('round-trips the user id and system role', async () => {
    const id = randomUUID();
    const token = await signAccessToken({ id, systemRole: 'ADMIN' });
    expect(await verifyAccessToken(token)).toEqual({ userId: id, systemRole: 'ADMIN' });
  });

  it('rejects an expired token', async () => {
    const token = await new SignJWT({ role: 'USER' })
      .setProtectedHeader({ alg: 'HS256' })
      .setSubject(randomUUID())
      .setIssuedAt(nowSeconds() - 120)
      .setExpirationTime(nowSeconds() - 60)
      .sign(key);
    await expectRejected(token);
  });

  it('rejects a token signed with another secret', async () => {
    const token = await new SignJWT({ role: 'USER' })
      .setProtectedHeader({ alg: 'HS256' })
      .setSubject(randomUUID())
      .setIssuedAt()
      .setExpirationTime('5m')
      .sign(new TextEncoder().encode('another-secret-another-secret-123456789'));
    await expectRejected(token);
  });

  it('rejects a token whose payload was tampered with', async () => {
    const token = await signAccessToken({ id: randomUUID(), systemRole: 'USER' });
    const [header, payload, signature] = token.split('.');
    const claims = JSON.parse(Buffer.from(payload!, 'base64url').toString('utf8'));
    claims.role = 'ADMIN';
    const forged = [
      header,
      Buffer.from(JSON.stringify(claims)).toString('base64url'),
      signature,
    ].join('.');
    await expectRejected(forged);
  });

  it('rejects a token with a different algorithm (HS512)', async () => {
    const token = await new SignJWT({ role: 'USER' })
      .setProtectedHeader({ alg: 'HS512' })
      .setSubject(randomUUID())
      .setIssuedAt()
      .setExpirationTime('5m')
      .sign(key);
    await expectRejected(token);
  });

  it('rejects an unsigned token (alg none)', async () => {
    const token = new UnsecuredJWT({ role: 'ADMIN' })
      .setSubject(randomUUID())
      .setIssuedAt()
      .setExpirationTime('5m')
      .encode();
    await expectRejected(token);
  });

  it('rejects a token without a valid role claim', async () => {
    const token = await new SignJWT({ role: 'SUPERUSER' })
      .setProtectedHeader({ alg: 'HS256' })
      .setSubject(randomUUID())
      .setIssuedAt()
      .setExpirationTime('5m')
      .sign(key);
    await expectRejected(token);
  });
});
