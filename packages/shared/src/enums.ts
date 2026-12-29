import { z } from 'zod';

export const MUSCLE_GROUPS = [
  'chest',
  'back',
  'shoulders',
  'quads',
  'hamstrings',
  'glutes',
  'biceps',
  'triceps',
  'calves',
  'core',
  'forearms',
  'traps',
] as const;

export type MuscleGroup = (typeof MUSCLE_GROUPS)[number];
export const MuscleGroupSchema = z.enum(MUSCLE_GROUPS);

export const EQUIPMENT_TYPES = [
  'barbell',
  'dumbbell',
  'cable',
  'machine',
  'bodyweight',
  'kettlebell',
  'ez_bar',
  'smith_machine',
  'band',
] as const;

export type Equipment = (typeof EQUIPMENT_TYPES)[number];
export const EquipmentSchema = z.enum(EQUIPMENT_TYPES);

export const PROGRESSION_MODELS = ['DOUBLE', 'DYNAMIC'] as const;
export type ProgressionModel = (typeof PROGRESSION_MODELS)[number];
export const ProgressionModelSchema = z.enum(PROGRESSION_MODELS);

export const SET_TYPES = ['warmup', 'working'] as const;
export type SetType = (typeof SET_TYPES)[number];
export const SetTypeSchema = z.enum(SET_TYPES);

export const PR_TYPES = ['WEIGHT_PR', 'REP_PR', 'E1RM_PR'] as const;
export type PrType = (typeof PR_TYPES)[number];
export const PrTypeSchema = z.enum(PR_TYPES);

export const UNIT_PREFS = ['kg', 'lb'] as const;
export type UnitPref = (typeof UNIT_PREFS)[number];
export const UnitPrefSchema = z.enum(UNIT_PREFS);

export const ANALYTICS_RANGES = ['30d', '90d', '1y', 'all'] as const;
export type AnalyticsRange = (typeof ANALYTICS_RANGES)[number];
export const AnalyticsRangeSchema = z.enum(ANALYTICS_RANGES);

export const PROGRESSION_ACTIONS = [
  'INCREASE_WEIGHT',
  'INCREASE_REPS',
  'HOLD',
  'STEP_BACK',
  'BASELINE',
] as const;
export type ProgressionAction = (typeof PROGRESSION_ACTIONS)[number];
export const ProgressionActionSchema = z.enum(PROGRESSION_ACTIONS);

export const PROGRESSION_CUES = [
  'PLATEAU_CUE',
  'DELOAD_CUE',
  'STEP_BACK_CUE',
  'JOINT_CAUTION_CUE',
] as const;
export type ProgressionCue = (typeof PROGRESSION_CUES)[number];
export const ProgressionCueSchema = z.enum(PROGRESSION_CUES);
