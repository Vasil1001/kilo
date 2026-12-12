import {
  CreateRoutineBodySchema,
  RoutineIdParamsSchema,
  UpdateRoutineBodySchema,
} from '@kilo/shared';
import { Router } from 'express';
import {
  deleteRoutine,
  getRoutineDetail,
  getRoutines,
  postRoutine,
  putRoutine,
} from '../controllers/routine.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { validateRequest } from '../middleware/validate.js';

export const routineRouter = Router();

routineRouter.use(requireAuth);

routineRouter.get('/', getRoutines);
routineRouter.post('/', validateRequest({ body: CreateRoutineBodySchema }), postRoutine);
routineRouter.get('/:id', validateRequest({ params: RoutineIdParamsSchema }), getRoutineDetail);
routineRouter.put(
  '/:id',
  validateRequest({ params: RoutineIdParamsSchema, body: UpdateRoutineBodySchema }),
  putRoutine,
);
routineRouter.delete('/:id', validateRequest({ params: RoutineIdParamsSchema }), deleteRoutine);
