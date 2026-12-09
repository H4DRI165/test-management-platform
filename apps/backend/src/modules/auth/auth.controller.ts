import type { CookieOptions, Request, RequestHandler, Response } from 'express';
import type { LoginInput, RegisterInput } from '@tmp/shared';
import { z } from 'zod';
import { env } from '../../config/env';
import { AppError } from '../../lib/errors';
import type { IssuedRefreshToken } from '../../lib/tokens';
import * as authService from './auth.service';

const REFRESH_COOKIE = 'refresh_token';
const cookieSchema = z.object({ refresh_token: z.string().min(1) });

type BodyHandler<Body> = RequestHandler<Record<string, string>, unknown, Body>;

function cookieOptions(): CookieOptions {
  return {
    httpOnly: true,
    secure: env.NODE_ENV === 'production',
    sameSite: 'strict',
    path: '/api/v1/auth', // sent only to auth endpoints
  };
}

function setRefreshCookie(res: Response, token: IssuedRefreshToken): void {
  res.cookie(REFRESH_COOKIE, token.token, { ...cookieOptions(), expires: token.expiresAt });
}

function clearRefreshCookie(res: Response): void {
  res.clearCookie(REFRESH_COOKIE, cookieOptions());
}

function readRefreshCookie(req: Request): string | null {
  const parsed = cookieSchema.safeParse(req.cookies);
  return parsed.success ? parsed.data.refresh_token : null;
}

export const register: BodyHandler<RegisterInput> = async (req, res) => {
  const user = await authService.register(req.body);
  res.status(201).json({ data: { user } });
};

export const login: BodyHandler<LoginInput> = async (req, res) => {
  const session = await authService.login(req.body);
  setRefreshCookie(res, session.refreshToken);
  res.json({ data: { user: session.user, accessToken: session.accessToken } });
};

export const refresh: RequestHandler = async (req, res) => {
  const rawToken = readRefreshCookie(req);
  if (!rawToken) throw new AppError('INVALID_REFRESH_TOKEN', 401, 'Invalid refresh token');

  const session = await authService.refresh(rawToken).catch((error: unknown) => {
    clearRefreshCookie(res);
    throw error;
  });

  setRefreshCookie(res, session.refreshToken);
  res.json({ data: { user: session.user, accessToken: session.accessToken } });
};

export const logout: RequestHandler = async (req, res) => {
  await authService.logout(readRefreshCookie(req));
  clearRefreshCookie(res);
  res.status(204).end();
};
