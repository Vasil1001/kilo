import type { PutMyLiftsBody, ReorderMyLiftsBody } from '@kilo/shared';
import type { Request, Response } from 'express';
import { getAuthContext, getValidatedBody } from '../middleware/validate.js';
import { listMyLifts, reorderMyLifts, replaceMyLifts } from '../services/my-lifts.service.js';
import { sendData } from '../utils/http.js';

export async function getMyLifts(req: Request, res: Response): Promise<void> {
  const { userId } = getAuthContext(req);
  const lifts = await listMyLifts(userId);
  sendData(res, lifts);
}

export async function putMyLifts(req: Request, res: Response): Promise<void> {
  const { userId } = getAuthContext(req);
  const body = getValidatedBody<PutMyLiftsBody>(res);
  const lifts = await replaceMyLifts(userId, body);
  sendData(res, lifts);
}

export async function patchMyLiftsOrder(req: Request, res: Response): Promise<void> {
  const { userId } = getAuthContext(req);
  const body = getValidatedBody<ReorderMyLiftsBody>(res);
  const lifts = await reorderMyLifts(userId, body);
  sendData(res, lifts);
}
