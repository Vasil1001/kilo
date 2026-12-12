import {
  LoginBodySchema,
  RefreshBodySchema,
  RegisterBodySchema,
  UpdateMeBodySchema,
} from '@kilo/shared';
import { Router } from 'express';
import {
  demo,
  getMe,
  login,
  logout,
  patchMe,
  refresh,
  register,
} from '../controllers/auth.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { authRateLimiter } from '../middleware/rate-limit.js';
import { validateRequest } from '../middleware/validate.js';

export const authRouter = Router();

authRouter.use(authRateLimiter);

authRouter.post('/register', validateRequest({ body: RegisterBodySchema }), register);
authRouter.post('/login', validateRequest({ body: LoginBodySchema }), login);
authRouter.post('/demo', demo);
authRouter.post('/refresh', validateRequest({ body: RefreshBodySchema }), refresh);
authRouter.post('/logout', validateRequest({ body: RefreshBodySchema }), logout);
authRouter.get('/me', requireAuth, getMe);
authRouter.patch('/me', requireAuth, validateRequest({ body: UpdateMeBodySchema }), patchMe);
