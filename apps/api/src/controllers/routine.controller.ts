import type { CreateRoutineBody, UpdateRoutineBody } from '@kilo/shared';
import type { Request, Response } from 'express';
import { getAuthContext, getValidatedBody, getValidatedParams } from '../middleware/validate.js';
import {
  archiveRoutine,
  createRoutine,
  getRoutineById,
  listRoutines,
  updateRoutine,
} from '../services/routine.service.js';
import { sendData } from '../utils/http.js';

export async function getRoutines(req: Request, res: Response): Promise<void> {
  const { userId } = getAuthContext(req);
  const items = await listRoutines(userId);
  sendData(res, items);
}

export async function postRoutine(req: Request, res: Response): Promise<void> {
  const { userId } = getAuthContext(req);
  const body = getValidatedBody<CreateRoutineBody>(res);
  const routine = await createRoutine(userId, body);
  sendData(res, routine, 201);
}

export async function getRoutineDetail(req: Request, res: Response): Promise<void> {
  const { userId } = getAuthContext(req);
  const { id } = getValidatedParams<{ id: string }>(res);
  const routine = await getRoutineById(userId, id);
  sendData(res, routine);
}

export async function putRoutine(req: Request, res: Response): Promise<void> {
  const { userId } = getAuthContext(req);
  const { id } = getValidatedParams<{ id: string }>(res);
  const body = getValidatedBody<UpdateRoutineBody>(res);
  const routine = await updateRoutine(userId, id, body);
  sendData(res, routine);
}

export async function deleteRoutine(req: Request, res: Response): Promise<void> {
  const { userId } = getAuthContext(req);
  const { id } = getValidatedParams<{ id: string }>(res);
  const result = await archiveRoutine(userId, id);
  sendData(res, result);
}
