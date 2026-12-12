import type { NextFunction, Request, Response } from 'express';
import { ZodError } from 'zod';
import { env } from '../config/env.js';
import { AppError } from '../errors/app-error.js';
import { logger } from './logger.js';

interface PgErrorLike {
  code?: string;
  detail?: string;
  constraint?: string;
}

function asPgError(error: unknown): PgErrorLike | null {
  if (typeof error !== 'object' || error === null) {
    return null;
  }
  const maybe = error as PgErrorLike & { cause?: unknown };
  if (typeof maybe.code === 'string') {
    return maybe;
  }
  if (typeof maybe.cause === 'object' && maybe.cause !== null) {
    const nested = maybe.cause as PgErrorLike;
    if (typeof nested.code === 'string') {
      return nested;
    }
  }
  return null;
}

export function errorHandler(err: unknown, req: Request, res: Response, _next: NextFunction): void {
  const requestId = req.requestId ?? 'unknown';

  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      error: {
        code: err.code,
        message: err.message,
        ...(err.details !== undefined ? { details: err.details } : {}),
        requestId,
      },
    });
    return;
  }

  if (err instanceof ZodError) {
    res.status(400).json({
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Request validation failed',
        details: err.issues.map((issue) => ({
          path: issue.path.join('.'),
          message: issue.message,
          code: issue.code,
        })),
        requestId,
      },
    });
    return;
  }

  if (
    err instanceof SyntaxError &&
    'status' in err &&
    (err as { status?: number }).status === 400
  ) {
    res.status(400).json({
      error: {
        code: 'INVALID_JSON',
        message: 'Malformed JSON request body',
        requestId,
      },
    });
    return;
  }

  const pgErr = asPgError(err);
  if (pgErr) {
    if (pgErr.code === '23505') {
      res.status(409).json({
        error: {
          code: 'DUPLICATE_RESOURCE',
          message: 'A conflicting resource already exists',
          requestId,
        },
      });
      return;
    }
    if (pgErr.code === '23503' || pgErr.code === '23514' || pgErr.code === '22P02') {
      res.status(400).json({
        error: {
          code: 'INVALID_REFERENCE',
          message: 'Invalid reference or constraint violation',
          requestId,
        },
      });
      return;
    }
  }

  logger.error({ err, requestId, path: req.originalUrl }, 'Unhandled API error');

  res.status(500).json({
    error: {
      code: 'INTERNAL_ERROR',
      message:
        env.NODE_ENV === 'production'
          ? 'An unexpected internal error occurred'
          : err instanceof Error
            ? err.message
            : 'Internal server error',
      requestId,
    },
  });
}
