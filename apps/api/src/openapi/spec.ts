import {
  extendZodWithOpenApi,
  OpenAPIRegistry,
  OpenApiGeneratorV31,
} from '@asteasolutions/zod-to-openapi';
import {
  AnalyticsSummaryResponseSchema,
  ApiErrorSchema,
  ArchiveRoutineResponseSchema,
  AuthResponseSchema,
  CompleteSessionBodySchema,
  CompleteSessionResponseSchema,
  CreateExerciseBodySchema,
  CreateRoutineBodySchema,
  CreateSessionBodySchema,
  DeleteSessionResponseSchema,
  ExerciseAnalyticsParamsSchema,
  ExerciseAnalyticsQuerySchema,
  ExerciseAnalyticsResponseSchema,
  ExerciseHistoryQuerySchema,
  ExerciseHistorySessionSchema,
  ExerciseIdParamsSchema,
  ExerciseOverviewResponseSchema,
  ExerciseQuerySchema,
  ExerciseSchema,
  HealthResponseSchema,
  LoginBodySchema,
  LogoutResponseSchema,
  MuscleVolumeQuerySchema,
  MuscleVolumeResponseSchema,
  PaginationMetaSchema,
  PinnedLiftSchema,
  PutMyLiftsBodySchema,
  QuickLogExerciseBodySchema,
  RefreshBodySchema,
  RegisterBodySchema,
  ReorderMyLiftsBodySchema,
  RoutineDetailSchema,
  RoutineIdParamsSchema,
  RoutineSummarySchema,
  SessionIdParamsSchema,
  SessionListQuerySchema,
  UpdateMeBodySchema,
  UpdateRoutineBodySchema,
  UpsertSessionSetsBodySchema,
  UserResponseSchema,
  WorkoutSessionSchema,
  WorkoutSetSchema,
} from '@kilo/shared';
import { z } from 'zod';

extendZodWithOpenApi(z);

function envelope<T extends z.ZodType>(dataSchema: T) {
  return z.object({
    data: dataSchema,
  });
}

function paginatedEnvelope<T extends z.ZodType>(dataSchema: T) {
  return z.object({
    data: dataSchema,
    meta: PaginationMetaSchema,
  });
}

function buildRegistry(): OpenAPIRegistry {
  const registry = new OpenAPIRegistry();

  registry.registerComponent('securitySchemes', 'bearerAuth', {
    type: 'http',
    scheme: 'bearer',
    bearerFormat: 'JWT',
    description: 'Access token returned when sending X-Client-Type: mobile',
  });

  registry.registerComponent('securitySchemes', 'cookieAuth', {
    type: 'apiKey',
    in: 'cookie',
    name: 'kilo_access_token',
    description: 'First-party HttpOnly access cookie set for web clients',
  });

  const secured: Array<Record<string, string[]>> = [{ bearerAuth: [] }, { cookieAuth: [] }];

  const ErrorResponse = {
    description: 'Structured API error envelope',
    content: {
      'application/json': {
        schema: ApiErrorSchema,
      },
    },
  };

  // System
  registry.registerPath({
    method: 'get',
    path: '/api/v1/health',
    tags: ['System'],
    summary: 'Health check',
    responses: {
      200: {
        description: 'API and PostgreSQL connectivity status',
        content: { 'application/json': { schema: envelope(HealthResponseSchema) } },
      },
    },
  });

  // Auth
  registry.registerPath({
    method: 'post',
    path: '/api/v1/auth/register',
    tags: ['Auth'],
    summary: 'Register a new user account',
    request: {
      body: { content: { 'application/json': { schema: RegisterBodySchema } } },
    },
    responses: {
      201: {
        description: 'Account created and session issued',
        content: { 'application/json': { schema: envelope(AuthResponseSchema) } },
      },
      400: ErrorResponse,
      409: ErrorResponse,
    },
  });

  registry.registerPath({
    method: 'post',
    path: '/api/v1/auth/login',
    tags: ['Auth'],
    summary: 'Sign in with email and password',
    request: {
      body: { content: { 'application/json': { schema: LoginBodySchema } } },
    },
    responses: {
      200: {
        description: 'Signed in',
        content: { 'application/json': { schema: envelope(AuthResponseSchema) } },
      },
      401: ErrorResponse,
    },
  });

  registry.registerPath({
    method: 'post',
    path: '/api/v1/auth/demo',
    tags: ['Auth'],
    summary: 'Provision an isolated 24-hour Guest Demo user pre-seeded with 8 weeks of workouts',
    responses: {
      201: {
        description: 'Demo account provisioned and authenticated',
        content: { 'application/json': { schema: envelope(AuthResponseSchema) } },
      },
    },
  });

  registry.registerPath({
    method: 'post',
    path: '/api/v1/auth/refresh',
    tags: ['Auth'],
    summary: 'Rotate refresh token with family-wide reuse detection',
    request: {
      body: { content: { 'application/json': { schema: RefreshBodySchema } } },
    },
    responses: {
      200: {
        description: 'Tokens rotated',
        content: { 'application/json': { schema: envelope(AuthResponseSchema) } },
      },
      401: ErrorResponse,
    },
  });

  registry.registerPath({
    method: 'post',
    path: '/api/v1/auth/logout',
    tags: ['Auth'],
    summary: 'Revoke refresh token and clear session cookies',
    request: {
      body: { content: { 'application/json': { schema: RefreshBodySchema } } },
    },
    responses: {
      200: {
        description: 'Logged out',
        content: { 'application/json': { schema: envelope(LogoutResponseSchema) } },
      },
    },
  });

  registry.registerPath({
    method: 'get',
    path: '/api/v1/auth/me',
    tags: ['Auth'],
    security: secured,
    summary: 'Get authenticated user profile',
    responses: {
      200: {
        description: 'Current user profile',
        content: { 'application/json': { schema: envelope(UserResponseSchema) } },
      },
      401: ErrorResponse,
    },
  });

  registry.registerPath({
    method: 'patch',
    path: '/api/v1/auth/me',
    tags: ['Auth'],
    security: secured,
    summary: 'Update user unit preference (kg or lb) or onboarding state',
    request: {
      body: { content: { 'application/json': { schema: UpdateMeBodySchema } } },
    },
    responses: {
      200: {
        description: 'Updated user profile',
        content: { 'application/json': { schema: envelope(UserResponseSchema) } },
      },
      401: ErrorResponse,
    },
  });

  // Exercises
  registry.registerPath({
    method: 'get',
    path: '/api/v1/exercises',
    tags: ['Exercises'],
    security: secured,
    summary: 'List global and custom user exercises with optional filters',
    request: { query: ExerciseQuerySchema },
    responses: {
      200: {
        description: 'Matching exercises',
        content: { 'application/json': { schema: envelope(z.array(ExerciseSchema)) } },
      },
    },
  });

  registry.registerPath({
    method: 'post',
    path: '/api/v1/exercises',
    tags: ['Exercises'],
    security: secured,
    summary: 'Create a custom exercise for the current user',
    request: {
      body: { content: { 'application/json': { schema: CreateExerciseBodySchema } } },
    },
    responses: {
      201: {
        description: 'Custom exercise created',
        content: { 'application/json': { schema: envelope(ExerciseSchema) } },
      },
      409: ErrorResponse,
    },
  });

  registry.registerPath({
    method: 'get',
    path: '/api/v1/exercises/{id}',
    tags: ['Exercises'],
    security: secured,
    summary:
      'Get exercise overview, prescription, last session, progression target, and swap alternatives',
    request: {
      params: ExerciseIdParamsSchema,
    },
    responses: {
      200: {
        description: 'Exercise overview payload',
        content: {
          'application/json': { schema: envelope(ExerciseOverviewResponseSchema) },
        },
      },
      404: ErrorResponse,
    },
  });

  registry.registerPath({
    method: 'get',
    path: '/api/v1/exercises/{id}/history',
    tags: ['Exercises'],
    security: secured,
    summary: 'Get recent completed session history for an exercise',
    request: {
      params: ExerciseIdParamsSchema,
      query: ExerciseHistoryQuerySchema,
    },
    responses: {
      200: {
        description: 'Exercise session history',
        content: {
          'application/json': { schema: envelope(z.array(ExerciseHistorySessionSchema)) },
        },
      },
      404: ErrorResponse,
    },
  });

  // My Lifts
  registry.registerPath({
    method: 'get',
    path: '/api/v1/my-lifts',
    tags: ['My Lifts'],
    security: secured,
    summary: 'List pinned My Lifts in user sort order enriched with lastSession and nextTarget',
    responses: {
      200: {
        description: 'Pinned lifts list',
        content: { 'application/json': { schema: envelope(z.array(PinnedLiftSchema)) } },
      },
    },
  });

  registry.registerPath({
    method: 'put',
    path: '/api/v1/my-lifts',
    tags: ['My Lifts'],
    security: secured,
    summary: 'Replace pinned My Lifts selection and mark onboarding complete',
    request: {
      body: { content: { 'application/json': { schema: PutMyLiftsBodySchema } } },
    },
    responses: {
      200: {
        description: 'Updated pinned lifts list',
        content: { 'application/json': { schema: envelope(z.array(PinnedLiftSchema)) } },
      },
      400: ErrorResponse,
    },
  });

  registry.registerPath({
    method: 'patch',
    path: '/api/v1/my-lifts/reorder',
    tags: ['My Lifts'],
    security: secured,
    summary: 'Persist updated sort order for pinned My Lifts',
    request: {
      body: { content: { 'application/json': { schema: ReorderMyLiftsBodySchema } } },
    },
    responses: {
      200: {
        description: 'Reordered pinned lifts list',
        content: { 'application/json': { schema: envelope(z.array(PinnedLiftSchema)) } },
      },
      400: ErrorResponse,
    },
  });

  // Routines
  registry.registerPath({
    method: 'get',
    path: '/api/v1/routines',
    tags: ['Routines'],
    security: secured,
    summary: 'List active workout routines',
    responses: {
      200: {
        description: 'User routines',
        content: { 'application/json': { schema: envelope(z.array(RoutineSummarySchema)) } },
      },
    },
  });

  registry.registerPath({
    method: 'post',
    path: '/api/v1/routines',
    tags: ['Routines'],
    security: secured,
    summary: 'Create a workout routine',
    request: {
      body: { content: { 'application/json': { schema: CreateRoutineBodySchema } } },
    },
    responses: {
      201: {
        description: 'Routine created with progression targets',
        content: { 'application/json': { schema: envelope(RoutineDetailSchema) } },
      },
    },
  });

  registry.registerPath({
    method: 'get',
    path: '/api/v1/routines/{id}',
    tags: ['Routines'],
    security: secured,
    summary: 'Get routine enriched with lastSession and server-computed nextTarget per exercise',
    request: { params: RoutineIdParamsSchema },
    responses: {
      200: {
        description: 'Enriched routine detail',
        content: { 'application/json': { schema: envelope(RoutineDetailSchema) } },
      },
      404: ErrorResponse,
    },
  });

  registry.registerPath({
    method: 'put',
    path: '/api/v1/routines/{id}',
    tags: ['Routines'],
    security: secured,
    summary: 'Update a workout routine and its exercise prescriptions',
    request: {
      params: RoutineIdParamsSchema,
      body: { content: { 'application/json': { schema: UpdateRoutineBodySchema } } },
    },
    responses: {
      200: {
        description: 'Updated routine detail',
        content: { 'application/json': { schema: envelope(RoutineDetailSchema) } },
      },
      404: ErrorResponse,
    },
  });

  registry.registerPath({
    method: 'delete',
    path: '/api/v1/routines/{id}',
    tags: ['Routines'],
    security: secured,
    summary: 'Soft-archive a workout routine',
    request: { params: RoutineIdParamsSchema },
    responses: {
      200: {
        description: 'Routine archived',
        content: { 'application/json': { schema: envelope(ArchiveRoutineResponseSchema) } },
      },
      404: ErrorResponse,
    },
  });

  // Sessions
  registry.registerPath({
    method: 'post',
    path: '/api/v1/sessions/quick-log',
    tags: ['Sessions'],
    security: secured,
    summary:
      'Quick-log sets for one exercise, grouping automatically into an active same-visit session',
    request: {
      body: { content: { 'application/json': { schema: QuickLogExerciseBodySchema } } },
    },
    responses: {
      200: {
        description: 'Quick-logged sets saved and PRs evaluated',
        content: { 'application/json': { schema: envelope(CompleteSessionResponseSchema) } },
      },
      400: ErrorResponse,
      404: ErrorResponse,
    },
  });

  registry.registerPath({
    method: 'post',
    path: '/api/v1/sessions',
    tags: ['Sessions'],
    security: secured,
    summary: 'Start a new workout session (from a routine or blank quick workout)',
    request: {
      body: { content: { 'application/json': { schema: CreateSessionBodySchema } } },
    },
    responses: {
      201: {
        description: 'Session created',
        content: { 'application/json': { schema: envelope(WorkoutSessionSchema) } },
      },
    },
  });

  registry.registerPath({
    method: 'get',
    path: '/api/v1/sessions',
    tags: ['Sessions'],
    security: secured,
    summary: 'List workout sessions',
    request: { query: SessionListQuerySchema },
    responses: {
      200: {
        description: 'Paginated workout sessions',
        content: {
          'application/json': { schema: paginatedEnvelope(z.array(WorkoutSessionSchema)) },
        },
      },
    },
  });

  registry.registerPath({
    method: 'get',
    path: '/api/v1/sessions/{id}',
    tags: ['Sessions'],
    security: secured,
    summary: 'Get workout session details, sets, and awarded PRs',
    request: { params: SessionIdParamsSchema },
    responses: {
      200: {
        description: 'Workout session detail',
        content: { 'application/json': { schema: envelope(WorkoutSessionSchema) } },
      },
      404: ErrorResponse,
    },
  });

  registry.registerPath({
    method: 'put',
    path: '/api/v1/sessions/{id}/sets',
    tags: ['Sessions'],
    security: secured,
    summary: 'Idempotent batch upsert of workout sets for offline draft sync',
    request: {
      params: SessionIdParamsSchema,
      body: { content: { 'application/json': { schema: UpsertSessionSetsBodySchema } } },
    },
    responses: {
      200: {
        description: 'Upserted session sets',
        content: {
          'application/json': {
            schema: envelope(
              z.object({
                sessionId: z.string().uuid(),
                sets: z.array(WorkoutSetSchema),
              }),
            ),
          },
        },
      },
    },
  });

  registry.registerPath({
    method: 'post',
    path: '/api/v1/sessions/{id}/complete',
    tags: ['Sessions'],
    security: secured,
    summary: 'Complete a workout session, compute guarded e1RM, and detect transactional PRs',
    request: {
      params: SessionIdParamsSchema,
      body: { content: { 'application/json': { schema: CompleteSessionBodySchema } } },
    },
    responses: {
      200: {
        description: 'Completed session summary and new personal records',
        content: { 'application/json': { schema: envelope(CompleteSessionResponseSchema) } },
      },
    },
  });

  registry.registerPath({
    method: 'delete',
    path: '/api/v1/sessions/{id}',
    tags: ['Sessions'],
    security: secured,
    summary: 'Delete a workout session and transactionally recompute affected PRs',
    request: { params: SessionIdParamsSchema },
    responses: {
      200: {
        description: 'Session deleted and PRs recomputed',
        content: { 'application/json': { schema: envelope(DeleteSessionResponseSchema) } },
      },
      404: ErrorResponse,
    },
  });

  // Analytics
  registry.registerPath({
    method: 'get',
    path: '/api/v1/analytics/exercises/{id}',
    tags: ['Analytics'],
    security: secured,
    summary: 'Exercise progression series (top weight, guarded e1RM, volume) and PRs',
    request: {
      params: ExerciseAnalyticsParamsSchema,
      query: ExerciseAnalyticsQuerySchema,
    },
    responses: {
      200: {
        description: 'Exercise analytics data',
        content: { 'application/json': { schema: envelope(ExerciseAnalyticsResponseSchema) } },
      },
      404: ErrorResponse,
    },
  });

  registry.registerPath({
    method: 'get',
    path: '/api/v1/analytics/muscle-volume',
    tags: ['Analytics'],
    security: secured,
    summary: 'Weekly direct and fractional (0.5 secondary) muscle working sets',
    request: { query: MuscleVolumeQuerySchema },
    responses: {
      200: {
        description: 'Weekly muscle volume breakdown',
        content: { 'application/json': { schema: envelope(MuscleVolumeResponseSchema) } },
      },
    },
  });

  registry.registerPath({
    method: 'get',
    path: '/api/v1/analytics/summary',
    tags: ['Analytics'],
    security: secured,
    summary: 'Training summary, recent PRs, plateau alerts, and systemic deload recommendation',
    responses: {
      200: {
        description: 'Training summary dashboard payload',
        content: { 'application/json': { schema: envelope(AnalyticsSummaryResponseSchema) } },
      },
    },
  });

  return registry;
}

let cachedDocument: ReturnType<OpenApiGeneratorV31['generateDocument']> | null = null;

export function getOpenApiDocument() {
  if (!cachedDocument) {
    const registry = buildRegistry();
    const generator = new OpenApiGeneratorV31(registry.definitions);
    cachedDocument = generator.generateDocument({
      openapi: '3.1.0',
      info: {
        title: 'Kilo API',
        version: '1.0.0',
        description:
          'Personal weightlifting & progressive overload tracker API (Express 5 + PostgreSQL 17 + Drizzle ORM).',
      },
      servers: [{ url: '/' }],
    });
  }
  return cachedDocument;
}
