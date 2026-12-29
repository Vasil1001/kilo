import { z } from 'zod';
import { MuscleGroupSchema, PrTypeSchema, SetTypeSchema } from '../enums.js';
import { IsoDateTimeSchema, UuidSchema } from './common.js';

export const SessionIdParamsSchema = z.object({
  id: UuidSchema,
});

export const CreateSessionBodySchema = z.object({
  routineId: UuidSchema.nullable().optional(),
  name: z.string().trim().min(1).max(120).optional(),
  isDeload: z.boolean().default(false),
  notes: z.string().trim().max(1000).nullable().optional(),
  startedAt: IsoDateTimeSchema.optional(),
});

export const SessionListQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(20),
  offset: z.coerce.number().int().min(0).default(0),
  status: z.enum(['all', 'completed', 'in_progress']).default('all'),
});

export const UpsertSetItemSchema = z.object({
  id: UuidSchema.optional(),
  exerciseId: UuidSchema,
  setNumber: z.number().int().min(1).max(50),
  setType: SetTypeSchema.default('working'),
  weightKg: z.number().min(0).max(1000),
  reps: z.number().int().min(1).max(200),
  rir: z.number().int().min(0).max(10).nullable().optional(),
  jointDiscomfort: z.boolean().optional(),
  completedAt: IsoDateTimeSchema.optional(),
});

export const UpsertSessionSetsBodySchema = z.object({
  sets: z.array(UpsertSetItemSchema).max(200),
});

export const CompleteSessionBodySchema = z
  .object({
    isDeload: z.boolean().optional(),
    notes: z.string().trim().max(1000).nullable().optional(),
    completedAt: IsoDateTimeSchema.optional(),
  })
  .optional();

export const WorkoutSetSchema = z.object({
  id: UuidSchema,
  sessionId: UuidSchema,
  exerciseId: UuidSchema,
  exerciseName: z.string(),
  primaryMuscle: MuscleGroupSchema,
  setNumber: z.number().int().positive(),
  setType: SetTypeSchema,
  weightKg: z.number().nonnegative(),
  reps: z.number().int().positive(),
  rir: z.number().int().min(0).max(10).nullable(),
  jointDiscomfort: z.boolean(),
  estimated1rmKg: z.number().nullable(),
  completedAt: IsoDateTimeSchema,
});

export const PersonalRecordSchema = z.object({
  id: UuidSchema,
  exerciseId: UuidSchema,
  exerciseName: z.string().optional(),
  workoutSetId: UuidSchema,
  recordType: PrTypeSchema,
  weightKg: z.number().nonnegative(),
  reps: z.number().int().positive(),
  value: z.number().nonnegative(),
  achievedAt: IsoDateTimeSchema,
});

export const SessionExerciseSummarySetSchema = z.object({
  weightKg: z.number().nonnegative(),
  reps: z.number().int().positive(),
});

export const SessionExerciseSummarySchema = z.object({
  exerciseId: UuidSchema,
  exerciseName: z.string(),
  primaryMuscle: MuscleGroupSchema,
  workingSetsCount: z.number().int().nonnegative(),
  sets: z.array(SessionExerciseSummarySetSchema),
});

export const QuickLogSetItemSchema = z.object({
  setNumber: z.number().int().min(1).max(50),
  setType: SetTypeSchema.default('working'),
  weightKg: z.number().min(0).max(1000),
  reps: z.number().int().min(1).max(200),
  rir: z.number().int().min(0).max(10).nullable().optional(),
  jointDiscomfort: z.boolean().optional(),
});

export const QuickLogExerciseBodySchema = z.object({
  exerciseId: UuidSchema,
  sets: z.array(QuickLogSetItemSchema).min(1).max(50),
  sessionId: UuidSchema.optional(),
});

export const WorkoutSessionSchema = z.object({
  id: UuidSchema,
  userId: UuidSchema,
  routineId: UuidSchema.nullable(),
  name: z.string(),
  startedAt: IsoDateTimeSchema,
  completedAt: IsoDateTimeSchema.nullable(),
  isDeload: z.boolean(),
  notes: z.string().nullable(),
  totalVolumeKg: z.number().nonnegative(),
  workingSetsCount: z.number().int().nonnegative(),
  prCount: z.number().int().nonnegative().optional(),
  sets: z.array(WorkoutSetSchema).optional(),
  personalRecords: z.array(PersonalRecordSchema).optional(),
  exercisesSummary: z.array(SessionExerciseSummarySchema).optional(),
});

export const CompleteSessionResponseSchema = z.object({
  session: WorkoutSessionSchema,
  sets: z.array(WorkoutSetSchema),
  newPersonalRecords: z.array(PersonalRecordSchema),
  totalVolumeKg: z.number().nonnegative(),
});

export const DeleteSessionResponseSchema = z.object({
  deletedSessionId: UuidSchema,
  recomputedExerciseIds: z.array(UuidSchema),
});

export type CreateSessionBody = z.infer<typeof CreateSessionBodySchema>;
export type SessionListQuery = z.infer<typeof SessionListQuerySchema>;
export type UpsertSetItem = z.infer<typeof UpsertSetItemSchema>;
export type UpsertSessionSetsBody = z.infer<typeof UpsertSessionSetsBodySchema>;
export type CompleteSessionBody = z.infer<typeof CompleteSessionBodySchema>;
export type WorkoutSetDto = z.infer<typeof WorkoutSetSchema>;
export type PersonalRecordDto = z.infer<typeof PersonalRecordSchema>;
export type SessionExerciseSummary = z.infer<typeof SessionExerciseSummarySchema>;
export type QuickLogSetItem = z.infer<typeof QuickLogSetItemSchema>;
export type QuickLogExerciseBody = z.infer<typeof QuickLogExerciseBodySchema>;
export type WorkoutSessionDto = z.infer<typeof WorkoutSessionSchema>;
export type CompleteSessionResponse = z.infer<typeof CompleteSessionResponseSchema>;
