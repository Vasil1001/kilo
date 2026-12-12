import type { ExerciseAnalyticsQuery, MuscleVolumeQuery } from '@kilo/shared';
import type { Request, Response } from 'express';
import { getAuthContext, getValidatedParams, getValidatedQuery } from '../middleware/validate.js';
import {
  getAnalyticsSummary,
  getExerciseAnalytics,
  getMuscleVolume,
} from '../services/analytics.service.js';
import { sendData } from '../utils/http.js';

export async function getExerciseAnalyticsHandler(req: Request, res: Response): Promise<void> {
  const { userId } = getAuthContext(req);
  const { id } = getValidatedParams<{ id: string }>(res);
  const { range } = getValidatedQuery<ExerciseAnalyticsQuery>(res);
  const data = await getExerciseAnalytics(userId, id, range);
  sendData(res, data);
}

export async function getMuscleVolumeHandler(req: Request, res: Response): Promise<void> {
  const { userId } = getAuthContext(req);
  const { weeks } = getValidatedQuery<MuscleVolumeQuery>(res);
  const data = await getMuscleVolume(userId, weeks);
  sendData(res, data);
}

export async function getAnalyticsSummaryHandler(req: Request, res: Response): Promise<void> {
  const { userId } = getAuthContext(req);
  const data = await getAnalyticsSummary(userId);
  sendData(res, data);
}
