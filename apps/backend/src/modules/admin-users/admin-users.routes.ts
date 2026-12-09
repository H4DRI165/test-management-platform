import { Router } from 'express';
import { updateUserSchema } from '@tmp/shared';
import { authenticate } from '../../middleware/authenticate';
import { requireSystemAdmin } from '../../middleware/require-system-admin';
import { validate } from '../../middleware/validate';
import * as adminUsersController from './admin-users.controller';

export const adminUsersRouter = Router();

adminUsersRouter.use(authenticate, requireSystemAdmin);

adminUsersRouter.get('/', adminUsersController.list);
adminUsersRouter.patch('/:id', validate(updateUserSchema), adminUsersController.update);
