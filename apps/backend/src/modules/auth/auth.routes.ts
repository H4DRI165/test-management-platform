import { Router } from 'express';
import { loginSchema, registerSchema } from '@tmp/shared';
import { csrfGuard } from '../../middleware/csrf';
import { validate } from '../../middleware/validate';
import * as authController from './auth.controller';

export const authRouter = Router();

authRouter.post('/register', validate(registerSchema), authController.register);
authRouter.post('/login', validate(loginSchema), authController.login);
authRouter.post('/refresh', csrfGuard, authController.refresh);
authRouter.post('/logout', csrfGuard, authController.logout);
