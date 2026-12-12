import { z } from 'zod';
import { AnalyticsRangeSchema, MuscleGroupSchema } from '../enums.js';
import { IsoDateTimeSchema, UuidSchema } from './common.js';
import { PersonalRecordSchema } from './sessions.js';

export const ExerciseAnalyticsParamsSchema = z.object({
  id: UuidSchema,
});

export const ExerciseAnalyticsQuerySchema = z.object({
  range: AnalyticsRangeSchema.default('90d'),
});

export const MuscleVolumeQuerySchema = z.object({
  weeks: z.coerce.number().int().min(1).max(52).default(4),
});

export const ExerciseAnalyticsPointSchema = z.object({
  sessionId: UuidSchema,
  completedAt: IsoDateTimeSchema,
  isDeload: z.boolean(),
  topWeightKg: z.number().nonnegative(),
  bestE1rmKg: z.number().nullable(),
  totalVolumeKg: z.number().nonnegative(),
  totalWorkingSets: z.number().int().nonnegative(),
  totalWorkingReps: z.number().int().nonnegative(),
});

export const ExerciseAnalyticsResponseSchema = z.object({
  exerciseId: UuidSchema,
  exerciseName: z.string(),
  range: AnalyticsRangeSchema,
  points: z.array(ExerciseAnalyticsPointSchema),
  records: z.object({
    weightPr: PersonalRecordSchema.nullable(),
    repPr: PersonalRecordSchema.nullable(),
    e1rmPr: PersonalRecordSchema.nullable(),
  }),
});

export const MuscleVolumeItemSchema = z.object({
  muscle: MuscleGroupSchema,
  directSets: z.number().nonnegative(),
  fractionalSets: z.number().nonnegative(),
});

export const WeeklyMuscleVolumeSchema = z.object({
  weekStart: z.string(),
  muscles: z.array(MuscleVolumeItemSchema),
});

export const MuscleVolumeResponseSchema = z.object({
  weeks: z.number().int().positive(),
  weeklyBreakdown: z.array(WeeklyMuscleVolumeSchema),
  totals: z.array(MuscleVolumeItemSchema),
});

export const PlateauAlertSchema = z.object({
  routineId: UuidSchema,
  routineName: z.string(),
  exerciseId: UuidSchema,
  exerciseName: z.string(),
  reason: z.string(),
});

export const AnalyticsSummaryResponseSchema = z.object({
  totalCompletedSessions: z.number().int().nonnegative(),
  totalVolume30dKg: z.number().nonnegative(),
  sessionsLast7Days: z.number().int().nonnegative(),
  continuousTrainingWeeksWithoutDeload: z.number().int().nonnegative(),
  systemicDeloadSuggested: z.boolean(),
  deloadRecommendation: z.string().nullable(),
  plateauAlerts: z.array(PlateauAlertSchema),
  recentPersonalRecords: z.array(PersonalRecordSchema),
});

export type ExerciseAnalyticsQuery = z.infer<typeof ExerciseAnalyticsQuerySchema>;
export type MuscleVolumeQuery = z.infer<typeof MuscleVolumeQuerySchema>;
export type ExerciseAnalyticsPoint = z.infer<typeof ExerciseAnalyticsPointSchema>;
export type ExerciseAnalyticsResponse = z.infer<typeof ExerciseAnalyticsResponseSchema>;
export type MuscleVolumeItem = z.infer<typeof MuscleVolumeItemSchema>;
export type WeeklyMuscleVolume = z.infer<typeof WeeklyMuscleVolumeSchema>;
export type MuscleVolumeResponse = z.infer<typeof MuscleVolumeResponseSchema>;
export type PlateauAlert = z.infer<typeof PlateauAlertSchema>;
export type AnalyticsSummaryResponse = z.infer<typeof AnalyticsSummaryResponseSchema>;
