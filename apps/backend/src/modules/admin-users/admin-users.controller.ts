import type { RequestHandler } from 'express';
import { idParamSchema, listUsersQuerySchema, type UpdateUserInput } from '@tmp/shared';
import * as adminUsersService from './admin-users.service';

type BodyHandler<Body> = RequestHandler<Record<string, string>, unknown, Body>;

// Express 5 makes req.query read-only, so params and query are parsed here, not in `validate`.
export const list: RequestHandler = async (req, res) => {
  const query = listUsersQuerySchema.parse(req.query);
  const { items, meta } = await adminUsersService.listUsers(query);
  res.json({ data: items, meta });
};

export const update: BodyHandler<UpdateUserInput> = async (req, res) => {
  const { id } = idParamSchema.parse(req.params);
  res.json({ data: { user: await adminUsersService.updateUser(id, req.body) } });
};
