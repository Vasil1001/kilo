import { z } from 'zod';
import {
  EquipmentSchema,
  MuscleGroupSchema,
  ProgressionActionSchema,
  ProgressionCueSchema,
  ProgressionModelSchema,
} from '../enums.js';
import { IsoDateTimeSchema, UuidSchema } from './common.js';

export const RoutineIdParamsSchema = z.object({
  id: UuidSchema,
});

export const RoutineExerciseInputSchema = z
  .object({
    exerciseId: UuidSchema,
    sortOrder: z.number().int().min(0).max(100),
    targetSets: z.number().int().min(1).max(20).default(3),
    repMin: z.number().int().min(1).max(50).default(6),
    repMax: z.number().int().min(1).max(50).default(10),
    progressionModel: ProgressionModelSchema.default('DOUBLE'),
    weightIncrementKg: z.number().positive().max(50).default(2.5),
    restSeconds: z.number().int().min(15).max(600).default(120),
  })
  .refine((data) => data.repMin <= data.repMax, {
    message: 'repMin must be less than or equal to repMax',
    path: ['repMin'],
  });

export const CreateRoutineBodySchema = z.object({
  name: z.string().trim().min(1).max(100),
  notes: z.string().trim().max(500).nullable().optional(),
  exercises: z.array(RoutineExerciseInputSchema).min(1).max(30),
});

export const UpdateRoutineBodySchema = CreateRoutineBodySchema;

export const SetTargetSchema = z.object({
  setNumber: z.number().int().positive(),
  weightKg: z.number().nonnegative(),
  reps: z.number().int().positive(),
  action: ProgressionActionSchema,
});

export const ProgressionTargetSchema = z.object({
  action: ProgressionActionSchema,
  cues: z.array(ProgressionCueSchema),
  reason: z.string(),
  setTargets: z.array(SetTargetSchema),
});

export const LastSessionSetSummarySchema = z.object({
  setNumber: z.number().int().positive(),
  weightKg: z.number().nonnegative(),
  reps: z.number().int().positive(),
  rir: z.number().int().min(0).max(10).nullable(),
});

export const LastSessionSummarySchema = z.object({
  sessionId: UuidSchema,
  completedAt: IsoDateTimeSchema,
  jointDiscomfort: z.boolean(),
  sets: z.array(LastSessionSetSummarySchema),
});

export const RoutineExerciseItemSchema = z.object({
  id: UuidSchema,
  exerciseId: UuidSchema,
  exerciseName: z.string(),
  primaryMuscle: MuscleGroupSchema,
  secondaryMuscles: z.array(MuscleGroupSchema),
  equipment: EquipmentSchema,
  sortOrder: z.number().int().nonnegative(),
  targetSets: z.number().int().positive(),
  repMin: z.number().int().positive(),
  repMax: z.number().int().positive(),
  progressionModel: ProgressionModelSchema,
  weightIncrementKg: z.number().positive(),
  restSeconds: z.number().int().positive(),
});

export const EnrichedRoutineExerciseSchema = RoutineExerciseItemSchema.extend({
  lastSession: LastSessionSummarySchema.nullable(),
  nextTarget: ProgressionTargetSchema,
});

export const RoutineSummarySchema = z.object({
  id: UuidSchema,
  name: z.string(),
  notes: z.string().nullable(),
  archivedAt: IsoDateTimeSchema.nullable(),
  createdAt: IsoDateTimeSchema,
  updatedAt: IsoDateTimeSchema,
  exerciseCount: z.number().int().nonnegative(),
  exercises: z.array(RoutineExerciseItemSchema),
});

export const RoutineDetailSchema = RoutineSummarySchema.extend({
  exercises: z.array(EnrichedRoutineExerciseSchema),
});

export const ArchiveRoutineResponseSchema = z.object({
  id: UuidSchema,
  archivedAt: IsoDateTimeSchema,
});

export type RoutineExerciseInput = z.infer<typeof RoutineExerciseInputSchema>;
export type CreateRoutineBody = z.infer<typeof CreateRoutineBodySchema>;
export type UpdateRoutineBody = z.infer<typeof UpdateRoutineBodySchema>;
export type SetTarget = z.infer<typeof SetTargetSchema>;
export type ProgressionTarget = z.infer<typeof ProgressionTargetSchema>;
export type LastSessionSummary = z.infer<typeof LastSessionSummarySchema>;
export type RoutineExerciseItem = z.infer<typeof RoutineExerciseItemSchema>;
export type EnrichedRoutineExercise = z.infer<typeof EnrichedRoutineExerciseSchema>;
export type RoutineSummary = z.infer<typeof RoutineSummarySchema>;
export type RoutineDetail = z.infer<typeof RoutineDetailSchema>;
