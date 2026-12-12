import { z } from 'zod';
import { EquipmentSchema, MuscleGroupSchema, SetTypeSchema } from '../enums.js';
import { IsoDateTimeSchema, UuidSchema } from './common.js';

export const ExerciseIdParamsSchema = z.object({
  id: UuidSchema,
});

export const ExerciseQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
  muscle: MuscleGroupSchema.optional(),
  equipment: EquipmentSchema.optional(),
});

export const CreateExerciseBodySchema = z.object({
  name: z.string().trim().min(2).max(100),
  primaryMuscle: MuscleGroupSchema,
  secondaryMuscles: z.array(MuscleGroupSchema).max(6).default([]),
  equipment: EquipmentSchema,
  defaultIncrementKg: z.number().positive().max(50).default(2.5),
  isCompound: z.boolean().default(true),
});

export const ExerciseSchema = z.object({
  id: UuidSchema,
  userId: UuidSchema.nullable(),
  name: z.string(),
  primaryMuscle: MuscleGroupSchema,
  secondaryMuscles: z.array(MuscleGroupSchema),
  equipment: EquipmentSchema,
  defaultIncrementKg: z.number(),
  isCompound: z.boolean(),
  isCustom: z.boolean(),
  createdAt: IsoDateTimeSchema,
});

export const ExerciseHistoryQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(50).default(10),
});

export const ExerciseHistorySetSchema = z.object({
  id: UuidSchema,
  setNumber: z.number().int().positive(),
  setType: SetTypeSchema,
  weightKg: z.number().nonnegative(),
  reps: z.number().int().positive(),
  rir: z.number().int().min(0).max(10).nullable(),
  estimated1rmKg: z.number().nullable(),
  completedAt: IsoDateTimeSchema,
});

export const ExerciseHistorySessionSchema = z.object({
  sessionId: UuidSchema,
  sessionName: z.string(),
  completedAt: IsoDateTimeSchema,
  isDeload: z.boolean(),
  topWeightKg: z.number().nonnegative(),
  bestE1rmKg: z.number().nullable(),
  totalVolumeKg: z.number().nonnegative(),
  sets: z.array(ExerciseHistorySetSchema),
});

export type ExerciseQuery = z.infer<typeof ExerciseQuerySchema>;
export type CreateExerciseBody = z.infer<typeof CreateExerciseBodySchema>;
export type ExerciseDto = z.infer<typeof ExerciseSchema>;
export type ExerciseHistoryQuery = z.infer<typeof ExerciseHistoryQuerySchema>;
export type ExerciseHistorySession = z.infer<typeof ExerciseHistorySessionSchema>;
