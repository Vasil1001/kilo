import { sql } from 'drizzle-orm';
import type { Request, Response } from 'express';
import { db } from '../db/index.js';
import { AppError } from '../errors/app-error.js';
import { sendData } from '../utils/http.js';

export async function getHealth(_req: Request, res: Response): Promise<void> {
  try {
    await db.execute(sql`SELECT 1`);
  } catch {
    throw new AppError(503, 'DATABASE_UNAVAILABLE', 'Database connectivity check failed');
  }

  sendData(res, {
    status: 'ok' as const,
    database: 'connected' as const,
    timestamp: new Date().toISOString(),
  });
}
