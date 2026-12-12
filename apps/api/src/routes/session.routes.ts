import {
  CompleteSessionBodySchema,
  CreateSessionBodySchema,
  SessionIdParamsSchema,
  SessionListQuerySchema,
  UpsertSessionSetsBodySchema,
} from '@kilo/shared';
import { Router } from 'express';
import {
  deleteSessionHandler,
  getSessionDetail,
  getSessions,
  postCompleteSession,
  postSession,
  putSessionSets,
} from '../controllers/session.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { validateRequest } from '../middleware/validate.js';

export const sessionRouter = Router();

sessionRouter.use(requireAuth);

sessionRouter.post('/', validateRequest({ body: CreateSessionBodySchema }), postSession);
sessionRouter.get('/', validateRequest({ query: SessionListQuerySchema }), getSessions);
sessionRouter.get('/:id', validateRequest({ params: SessionIdParamsSchema }), getSessionDetail);
sessionRouter.put(
  '/:id/sets',
  validateRequest({ params: SessionIdParamsSchema, body: UpsertSessionSetsBodySchema }),
  putSessionSets,
);
sessionRouter.post(
  '/:id/complete',
  validateRequest({ params: SessionIdParamsSchema, body: CompleteSessionBodySchema }),
  postCompleteSession,
);
sessionRouter.delete(
  '/:id',
  validateRequest({ params: SessionIdParamsSchema }),
  deleteSessionHandler,
);
