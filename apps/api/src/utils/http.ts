import type { Response } from 'express';

export function sendData<T>(
  res: Response,
  data: T,
  statusCode = 200,
  meta?: Record<string, unknown>,
): void {
  if (meta) {
    res.status(statusCode).json({ data, meta });
    return;
  }
  res.status(statusCode).json({ data });
}
