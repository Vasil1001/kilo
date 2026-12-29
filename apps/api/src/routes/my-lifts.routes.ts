import { PutMyLiftsBodySchema, ReorderMyLiftsBodySchema } from '@kilo/shared';
import { Router } from 'express';
import { getMyLifts, patchMyLiftsOrder, putMyLifts } from '../controllers/my-lifts.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { validateRequest } from '../middleware/validate.js';

export const myLiftsRouter = Router();

myLiftsRouter.use(requireAuth);

myLiftsRouter.get('/', getMyLifts);
myLiftsRouter.put('/', validateRequest({ body: PutMyLiftsBodySchema }), putMyLifts);
myLiftsRouter.patch(
  '/reorder',
  validateRequest({ body: ReorderMyLiftsBodySchema }),
  patchMyLiftsOrder,
);
