import { Router } from 'express';
import { changePasswordSchema, updateProfileSchema } from '@tmp/shared';
import { authenticate } from '../../middleware/authenticate';
import { validate } from '../../middleware/validate';
import * as usersController from './users.controller';

export const usersRouter = Router();

usersRouter.use(authenticate);

usersRouter.get('/me', usersController.getMe);
usersRouter.patch('/me', validate(updateProfileSchema), usersController.updateMe);
usersRouter.post('/me/password', validate(changePasswordSchema), usersController.changePassword);
