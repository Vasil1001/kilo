import { Scalar } from '@scalar/express-api-reference';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import express, { type Express } from 'express';
import helmet from 'helmet';
import { env } from './config/env.js';
import { NotFoundError } from './errors/app-error.js';
import { errorHandler } from './middleware/error-handler.js';
import { httpLogger } from './middleware/logger.js';
import { requestIdMiddleware } from './middleware/request-id.js';
import { getOpenApiDocument } from './openapi/spec.js';
import { v1Router } from './routes/index.js';

export function createApp(): Express {
  const app = express();

  app.set('trust proxy', env.TRUST_PROXY);
  app.use(requestIdMiddleware);
  app.use(httpLogger);

  app.use(
    cors({
      origin: env.CORS_ORIGINS,
      credentials: true,
    }),
  );
  app.use(cookieParser());
  app.use(express.json({ limit: '1mb' }));

  app.get('/openapi.json', (_req, res) => {
    res.json(getOpenApiDocument());
  });

  app.use(
    '/docs',
    helmet({ contentSecurityPolicy: false }),
    Scalar({
      url: '/openapi.json',
      theme: 'default',
    }),
  );

  app.use('/api', helmet());
  app.use('/api/v1', v1Router);

  app.use((req, _res, next) => {
    next(new NotFoundError(`Route not found: ${req.method} ${req.originalUrl}`, 'ROUTE_NOT_FOUND'));
  });

  app.use(errorHandler);

  return app;
}
