import type { RequestHandler } from 'express';
import type { ChangePasswordInput, UpdateProfileInput } from '@tmp/shared';
import { getAuth } from '../../lib/auth-context';
import * as usersService from './users.service';

type BodyHandler<Body> = RequestHandler<Record<string, string>, unknown, Body>;

export const getMe: RequestHandler = async (req, res) => {
  const { userId } = getAuth(req);
  res.json({ data: { user: await usersService.getMe(userId) } });
};

export const updateMe: BodyHandler<UpdateProfileInput> = async (req, res) => {
  const { userId } = getAuth(req);
  res.json({ data: { user: await usersService.updateProfile(userId, req.body) } });
};

export const changePassword: BodyHandler<ChangePasswordInput> = async (req, res) => {
  const { userId } = getAuth(req);
  await usersService.changePassword(userId, req.body);
  res.status(204).end();
};
