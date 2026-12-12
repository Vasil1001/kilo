import type { NextFunction, Request, Response } from 'express';
import type { ZodType } from 'zod';
import { UnauthorizedError } from '../errors/app-error.js';
import type { AuthContext } from '../types/express.d.js';

export interface ValidationSchemas<
  TBody extends ZodType = ZodType,
  TQuery extends ZodType = ZodType,
  TParams extends ZodType = ZodType,
> {
  body?: TBody;
  query?: TQuery;
  params?: TParams;
}

/**
 * Validates req.body, req.query, and req.params without mutating Express 5 read-only getters.
 * Parsed results are stored on res.locals.validated.
 */
export function validateRequest(schemas: ValidationSchemas) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const body = schemas.body ? schemas.body.parse(req.body ?? {}) : req.body;
    const query = schemas.query ? schemas.query.parse(req.query) : req.query;
    const params = schemas.params ? schemas.params.parse(req.params) : req.params;

    res.locals.validated = {
      body,
      query,
      params,
    };
    next();
  };
}

export function getValidatedBody<T>(res: Response): T {
  return (res.locals.validated?.body ?? {}) as T;
}

export function getValidatedQuery<T>(res: Response): T {
  return (res.locals.validated?.query ?? {}) as T;
}

export function getValidatedParams<T>(res: Response): T {
  return (res.locals.validated?.params ?? {}) as T;
}

export function getAuthContext(req: Request): AuthContext {
  if (!req.auth) {
    throw new UnauthorizedError();
  }
  return req.auth;
}
