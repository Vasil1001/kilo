import type {
  Equipment,
  MuscleGroup,
  ProgressionModel,
  PrType,
  SetType,
  UnitPref,
} from '@kilo/shared';
import { isNull, sql } from 'drizzle-orm';
import {
  boolean,
  char,
  check,
  index,
  numeric,
  pgTable,
  smallint,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';

export const users = pgTable(
  'users',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    email: text('email').notNull(),
    passwordHash: text('password_hash').notNull(),
    unitPref: text('unit_pref').$type<UnitPref>().notNull().default('kg'),
    hasCompletedOnboarding: boolean('has_completed_onboarding').notNull().default(false),
    isDemo: boolean('is_demo').notNull().default(false),
    demoExpiresAt: timestamp('demo_expires_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('users_email_lower_uq').on(sql`lower(${table.email})`),
    index('users_demo_expires_idx').on(table.demoExpiresAt).where(sql`${table.isDemo} = true`),
  ],
);

export const refreshTokens = pgTable(
  'refresh_tokens',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    tokenHash: char('token_hash', { length: 64 }).notNull().unique(),
    familyId: uuid('family_id').notNull(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    revokedAt: timestamp('revoked_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('refresh_tokens_user_idx').on(table.userId),
    index('refresh_tokens_family_idx').on(table.familyId),
  ],
);

export const exercises = pgTable(
  'exercises',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id').references(() => users.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    primaryMuscle: text('primary_muscle').$type<MuscleGroup>().notNull(),
    secondaryMuscles: text('secondary_muscles')
      .array()
      .$type<MuscleGroup[]>()
      .notNull()
      .default(sql`'{}'::text[]`),
    equipment: text('equipment').$type<Equipment>().notNull(),
    defaultIncrementKg: numeric('default_increment_kg', {
      precision: 5,
      scale: 2,
      mode: 'number',
    })
      .notNull()
      .default(2.5),
    isCompound: boolean('is_compound').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('exercises_global_name_lower_uq')
      .on(sql`lower(${table.name})`)
      .where(isNull(table.userId)),
    uniqueIndex('exercises_user_name_lower_uq')
      .on(table.userId, sql`lower(${table.name})`)
      .where(sql`${table.userId} IS NOT NULL`),
    index('exercises_primary_muscle_idx').on(table.primaryMuscle),
  ],
);

export const routines = pgTable(
  'routines',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    notes: text('notes'),
    archivedAt: timestamp('archived_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index('routines_user_archived_idx').on(table.userId, table.archivedAt)],
);

export const routineExercises = pgTable(
  'routine_exercises',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    routineId: uuid('routine_id')
      .notNull()
      .references(() => routines.id, { onDelete: 'cascade' }),
    exerciseId: uuid('exercise_id')
      .notNull()
      .references(() => exercises.id, { onDelete: 'restrict' }),
    sortOrder: smallint('sort_order').notNull(),
    targetSets: smallint('target_sets').notNull().default(3),
    repMin: smallint('rep_min').notNull().default(6),
    repMax: smallint('rep_max').notNull().default(10),
    progressionModel: text('progression_model')
      .$type<ProgressionModel>()
      .notNull()
      .default('DOUBLE'),
    weightIncrementKg: numeric('weight_increment_kg', {
      precision: 5,
      scale: 2,
      mode: 'number',
    })
      .notNull()
      .default(2.5),
    restSeconds: smallint('rest_seconds').notNull().default(120),
  },
  (table) => [
    index('routine_exercises_routine_order_idx').on(table.routineId, table.sortOrder),
    check(
      'routine_exercises_rep_range_chk',
      sql`${table.repMin} > 0 AND ${table.repMin} <= ${table.repMax}`,
    ),
  ],
);

export const workoutSessions = pgTable(
  'workout_sessions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    routineId: uuid('routine_id').references(() => routines.id, { onDelete: 'set null' }),
    name: text('name').notNull(),
    startedAt: timestamp('started_at', { withTimezone: true }).notNull().defaultNow(),
    completedAt: timestamp('completed_at', { withTimezone: true }),
    isDeload: boolean('is_deload').notNull().default(false),
    notes: text('notes'),
  },
  (table) => [
    index('workout_sessions_user_completed_idx').on(table.userId, table.completedAt.desc()),
  ],
);

export const workoutSets = pgTable(
  'workout_sets',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    sessionId: uuid('session_id')
      .notNull()
      .references(() => workoutSessions.id, { onDelete: 'cascade' }),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    exerciseId: uuid('exercise_id')
      .notNull()
      .references(() => exercises.id, { onDelete: 'restrict' }),
    setNumber: smallint('set_number').notNull(),
    setType: text('set_type').$type<SetType>().notNull().default('working'),
    weightKg: numeric('weight_kg', {
      precision: 6,
      scale: 2,
      mode: 'number',
    }).notNull(),
    reps: smallint('reps').notNull(),
    rir: smallint('rir'),
    jointDiscomfort: boolean('joint_discomfort').notNull().default(false),
    estimated1rmKg: numeric('estimated_1rm_kg', {
      precision: 6,
      scale: 2,
      mode: 'number',
    }),
    completedAt: timestamp('completed_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('workout_sets_working_hot_idx')
      .on(table.userId, table.exerciseId, table.completedAt.desc())
      .where(sql`${table.setType} = 'working'`),
    index('workout_sets_session_order_idx').on(table.sessionId, table.exerciseId, table.setNumber),
  ],
);

export const personalRecords = pgTable(
  'personal_records',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    exerciseId: uuid('exercise_id')
      .notNull()
      .references(() => exercises.id, { onDelete: 'cascade' }),
    workoutSetId: uuid('workout_set_id')
      .notNull()
      .references(() => workoutSets.id, { onDelete: 'cascade' }),
    recordType: text('record_type').$type<PrType>().notNull(),
    weightKg: numeric('weight_kg', {
      precision: 6,
      scale: 2,
      mode: 'number',
    }).notNull(),
    reps: smallint('reps').notNull(),
    value: numeric('value', {
      precision: 8,
      scale: 2,
      mode: 'number',
    }).notNull(),
    achievedAt: timestamp('achieved_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('personal_records_set_type_uq').on(table.workoutSetId, table.recordType),
    index('personal_records_lookup_idx').on(
      table.userId,
      table.exerciseId,
      table.recordType,
      table.achievedAt.desc(),
    ),
  ],
);

export const userPinnedExercises = pgTable(
  'user_pinned_exercises',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    exerciseId: uuid('exercise_id')
      .notNull()
      .references(() => exercises.id, { onDelete: 'cascade' }),
    sortOrder: smallint('sort_order').notNull(),
    targetSets: smallint('target_sets').notNull().default(3),
    repMin: smallint('rep_min').notNull().default(8),
    repMax: smallint('rep_max').notNull().default(12),
    progressionModel: text('progression_model')
      .$type<ProgressionModel>()
      .notNull()
      .default('DOUBLE'),
    weightIncrementKg: numeric('weight_increment_kg', {
      precision: 5,
      scale: 2,
      mode: 'number',
    })
      .notNull()
      .default(2.5),
    restSeconds: smallint('rest_seconds').notNull().default(120),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('user_pinned_exercises_user_exercise_uq').on(table.userId, table.exerciseId),
    index('user_pinned_exercises_user_order_idx').on(table.userId, table.sortOrder),
    check(
      'user_pinned_exercises_rep_range_chk',
      sql`${table.repMin} > 0 AND ${table.repMin} <= ${table.repMax}`,
    ),
  ],
);
