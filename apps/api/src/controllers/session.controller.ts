import type {
  CompleteSessionBody,
  CreateSessionBody,
  QuickLogExerciseBody,
  SessionListQuery,
  UpsertSessionSetsBody,
} from '@kilo/shared';
import type { Request, Response } from 'express';
import {
  getAuthContext,
  getValidatedBody,
  getValidatedParams,
  getValidatedQuery,
} from '../middleware/validate.js';
import {
  completeSession,
  createSession,
  deleteSession,
  getSessionById,
  listSessions,
  quickLogExerciseSets,
  upsertSessionSets,
} from '../services/session.service.js';
import { sendData } from '../utils/http.js';

export async function postSession(req: Request, res: Response): Promise<void> {
  const { userId } = getAuthContext(req);
  const body = getValidatedBody<CreateSessionBody>(res);
  const session = await createSession(userId, body);
  sendData(res, session, 201);
}

export async function getSessions(req: Request, res: Response): Promise<void> {
  const { userId } = getAuthContext(req);
  const query = getValidatedQuery<SessionListQuery>(res);
  const { items, total } = await listSessions(userId, query);
  sendData(res, items, 200, {
    total,
    limit: query.limit,
    offset: query.offset,
  });
}

export async function getSessionDetail(req: Request, res: Response): Promise<void> {
  const { userId } = getAuthContext(req);
  const { id } = getValidatedParams<{ id: string }>(res);
  const session = await getSessionById(userId, id);
  sendData(res, session);
}

export async function putSessionSets(req: Request, res: Response): Promise<void> {
  const { userId } = getAuthContext(req);
  const { id } = getValidatedParams<{ id: string }>(res);
  const body = getValidatedBody<UpsertSessionSetsBody>(res);
  const result = await upsertSessionSets(userId, id, body);
  sendData(res, result);
}

export async function postCompleteSession(req: Request, res: Response): Promise<void> {
  const { userId } = getAuthContext(req);
  const { id } = getValidatedParams<{ id: string }>(res);
  const body = getValidatedBody<CompleteSessionBody>(res);
  const result = await completeSession(userId, id, body);
  sendData(res, result);
}

export async function deleteSessionHandler(req: Request, res: Response): Promise<void> {
  const { userId } = getAuthContext(req);
  const { id } = getValidatedParams<{ id: string }>(res);
  const result = await deleteSession(userId, id);
  sendData(res, result);
}

export async function postQuickLogExercise(req: Request, res: Response): Promise<void> {
  const { userId } = getAuthContext(req);
  const body = getValidatedBody<QuickLogExerciseBody>(res);
  const result = await quickLogExerciseSets(userId, body);
  sendData(res, result, 200);
}
