import type { CreateExerciseBody, ExerciseHistoryQuery, ExerciseQuery } from '@kilo/shared';
import type { Request, Response } from 'express';
import {
  getAuthContext,
  getValidatedBody,
  getValidatedParams,
  getValidatedQuery,
} from '../middleware/validate.js';
import {
  createCustomExercise,
  getExerciseHistory,
  getExerciseOverview,
  listExercises,
} from '../services/exercise.service.js';
import { sendData } from '../utils/http.js';

export async function getExercises(req: Request, res: Response): Promise<void> {
  const { userId } = getAuthContext(req);
  const query = getValidatedQuery<ExerciseQuery>(res);
  const items = await listExercises(userId, query);
  sendData(res, items);
}

export async function postExercise(req: Request, res: Response): Promise<void> {
  const { userId } = getAuthContext(req);
  const body = getValidatedBody<CreateExerciseBody>(res);
  const exercise = await createCustomExercise(userId, body);
  sendData(res, exercise, 201);
}

export async function getExerciseDetailHandler(req: Request, res: Response): Promise<void> {
  const { userId } = getAuthContext(req);
  const { id } = getValidatedParams<{ id: string }>(res);
  const overview = await getExerciseOverview(userId, id);
  sendData(res, overview);
}

export async function getExerciseHistoryHandler(req: Request, res: Response): Promise<void> {
  const { userId } = getAuthContext(req);
  const { id } = getValidatedParams<{ id: string }>(res);
  const { limit } = getValidatedQuery<ExerciseHistoryQuery>(res);
  const history = await getExerciseHistory(userId, id, limit);
  sendData(res, history);
}
