import {
  CreateExerciseBodySchema,
  ExerciseHistoryQuerySchema,
  ExerciseIdParamsSchema,
  ExerciseQuerySchema,
} from '@kilo/shared';
import { Router } from 'express';
import {
  getExerciseDetailHandler,
  getExerciseHistoryHandler,
  getExercises,
  postExercise,
} from '../controllers/exercise.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { validateRequest } from '../middleware/validate.js';

export const exerciseRouter = Router();

exerciseRouter.use(requireAuth);

exerciseRouter.get('/', validateRequest({ query: ExerciseQuerySchema }), getExercises);
exerciseRouter.post('/', validateRequest({ body: CreateExerciseBodySchema }), postExercise);
exerciseRouter.get(
  '/:id',
  validateRequest({ params: ExerciseIdParamsSchema }),
  getExerciseDetailHandler,
);
exerciseRouter.get(
  '/:id/history',
  validateRequest({ params: ExerciseIdParamsSchema, query: ExerciseHistoryQuerySchema }),
  getExerciseHistoryHandler,
);
