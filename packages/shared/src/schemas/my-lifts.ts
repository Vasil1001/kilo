import { z } from 'zod';
import { EquipmentSchema, MuscleGroupSchema, ProgressionModelSchema } from '../enums.js';
import { UuidSchema } from './common.js';
import { LastSessionSummarySchema, ProgressionTargetSchema } from './routines.js';

export const PinnedLiftInputSchema = z
  .object({
    exerciseId: UuidSchema,
    targetSets: z.number().int().min(1).max(20).optional(),
    repMin: z.number().int().min(1).max(50).optional(),
    repMax: z.number().int().min(1).max(50).optional(),
    progressionModel: ProgressionModelSchema.optional(),
    weightIncrementKg: z.number().positive().max(50).optional(),
    restSeconds: z.number().int().min(15).max(600).optional(),
  })
  .refine((d) => (d.repMin !== undefined && d.repMax !== undefined ? d.repMin <= d.repMax : true), {
    message: 'repMin must be less than or equal to repMax',
    path: ['repMin'],
  });

export const PutMyLiftsBodySchema = z.object({
  lifts: z.array(PinnedLiftInputSchema).max(40),
});

export const ReorderMyLiftsBodySchema = z.object({
  exerciseIds: z.array(UuidSchema).max(40),
});

export const PinnedLiftSchema = z.object({
  id: UuidSchema,
  exerciseId: UuidSchema,
  exerciseName: z.string(),
  primaryMuscle: MuscleGroupSchema,
  secondaryMuscles: z.array(MuscleGroupSchema),
  equipment: EquipmentSchema,
  isCompound: z.boolean(),
  sortOrder: z.number().int().nonnegative(),
  targetSets: z.number().int().positive(),
  repMin: z.number().int().positive(),
  repMax: z.number().int().positive(),
  progressionModel: ProgressionModelSchema,
  weightIncrementKg: z.number().positive(),
  restSeconds: z.number().int().positive(),
  lastSession: LastSessionSummarySchema.nullable(),
  nextTarget: ProgressionTargetSchema,
});

export type PinnedLiftInput = z.infer<typeof PinnedLiftInputSchema>;
export type PutMyLiftsBody = z.infer<typeof PutMyLiftsBodySchema>;
export type ReorderMyLiftsBody = z.infer<typeof ReorderMyLiftsBodySchema>;
export type PinnedLiftDto = z.infer<typeof PinnedLiftSchema>;
