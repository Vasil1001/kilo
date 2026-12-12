import {
  ExerciseAnalyticsParamsSchema,
  ExerciseAnalyticsQuerySchema,
  MuscleVolumeQuerySchema,
} from '@kilo/shared';
import { Router } from 'express';
import {
  getAnalyticsSummaryHandler,
  getExerciseAnalyticsHandler,
  getMuscleVolumeHandler,
} from '../controllers/analytics.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { validateRequest } from '../middleware/validate.js';

export const analyticsRouter = Router();

analyticsRouter.use(requireAuth);

analyticsRouter.get(
  '/exercises/:id',
  validateRequest({
    params: ExerciseAnalyticsParamsSchema,
    query: ExerciseAnalyticsQuerySchema,
  }),
  getExerciseAnalyticsHandler,
);
analyticsRouter.get(
  '/muscle-volume',
  validateRequest({ query: MuscleVolumeQuerySchema }),
  getMuscleVolumeHandler,
);
analyticsRouter.get('/summary', getAnalyticsSummaryHandler);
