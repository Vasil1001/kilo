import { Router } from 'express';
import { analyticsRouter } from './analytics.routes.js';
import { authRouter } from './auth.routes.js';
import { exerciseRouter } from './exercise.routes.js';
import { healthRouter } from './health.routes.js';
import { myLiftsRouter } from './my-lifts.routes.js';
import { routineRouter } from './routine.routes.js';
import { sessionRouter } from './session.routes.js';

export const v1Router = Router();

v1Router.use('/', healthRouter);
v1Router.use('/auth', authRouter);
v1Router.use('/exercises', exerciseRouter);
v1Router.use('/my-lifts', myLiftsRouter);
v1Router.use('/routines', routineRouter);
v1Router.use('/sessions', sessionRouter);
v1Router.use('/analytics', analyticsRouter);
