import {
  type CreateExerciseBody,
  type ExerciseDto,
  type ExerciseHistorySession,
  type ExerciseOverviewResponse,
  type ExerciseQuery,
  roundTo,
} from '@kilo/shared';
import { and, asc, desc, eq, ilike, isNotNull, isNull, ne, or, sql } from 'drizzle-orm';
import { db } from '../db/index.js';
import { exercises, userPinnedExercises, workoutSessions, workoutSets } from '../db/schema.js';
import { ConflictError, NotFoundError } from '../errors/app-error.js';
import {
  defaultPrescriptionForExercise,
  evaluateExerciseProgression,
  getRecentNonDeloadSessionsByExercise,
} from './progression.service.js';

function mapExerciseRow(row: typeof exercises.$inferSelect): ExerciseDto {
  return {
    id: row.id,
    userId: row.userId,
    name: row.name,
    primaryMuscle: row.primaryMuscle,
    secondaryMuscles: row.secondaryMuscles,
    equipment: row.equipment,
    defaultIncrementKg: row.defaultIncrementKg,
    isCompound: row.isCompound,
    isCustom: row.userId !== null,
    createdAt: row.createdAt.toISOString(),
  };
}

export async function listExercises(userId: string, query: ExerciseQuery): Promise<ExerciseDto[]> {
  const conditions = [or(isNull(exercises.userId), eq(exercises.userId, userId))];

  if (query.search) {
    const escaped = query.search.replace(/[\\%_]/g, '\\$&');
    conditions.push(ilike(exercises.name, `%${escaped}%`));
  }
  if (query.muscle) {
    conditions.push(eq(exercises.primaryMuscle, query.muscle));
  }
  if (query.equipment) {
    conditions.push(eq(exercises.equipment, query.equipment));
  }

  const rows = await db
    .select()
    .from(exercises)
    .where(and(...conditions))
    .orderBy(asc(exercises.name));

  return rows.map(mapExerciseRow);
}

export async function createCustomExercise(
  userId: string,
  input: CreateExerciseBody,
): Promise<ExerciseDto> {
  const normalizedName = input.name.trim();

  const existing = await db
    .select({ id: exercises.id })
    .from(exercises)
    .where(
      and(
        or(isNull(exercises.userId), eq(exercises.userId, userId)),
        sql`lower(${exercises.name}) = lower(${normalizedName})`,
      ),
    )
    .limit(1);

  if (existing.length > 0) {
    throw new ConflictError(
      `An exercise named "${normalizedName}" already exists`,
      'DUPLICATE_EXERCISE',
    );
  }

  const secondaryMuscles = [...new Set(input.secondaryMuscles)].filter(
    (m) => m !== input.primaryMuscle,
  );

  const [created] = await db
    .insert(exercises)
    .values({
      userId,
      name: normalizedName,
      primaryMuscle: input.primaryMuscle,
      secondaryMuscles,
      equipment: input.equipment,
      defaultIncrementKg: input.defaultIncrementKg,
      isCompound: input.isCompound,
    })
    .returning();

  if (!created) {
    throw new Error('Failed to create custom exercise');
  }

  return mapExerciseRow(created);
}

export async function getExerciseHistory(
  userId: string,
  exerciseId: string,
  limit: number,
): Promise<ExerciseHistorySession[]> {
  const [exercise] = await db
    .select({ id: exercises.id })
    .from(exercises)
    .where(
      and(eq(exercises.id, exerciseId), or(isNull(exercises.userId), eq(exercises.userId, userId))),
    )
    .limit(1);

  if (!exercise) {
    throw new NotFoundError('Exercise not found', 'EXERCISE_NOT_FOUND');
  }

  const rows = await db
    .select({
      sessionId: workoutSessions.id,
      sessionName: workoutSessions.name,
      sessionCompletedAt: workoutSessions.completedAt,
      isDeload: workoutSessions.isDeload,
      setId: workoutSets.id,
      setNumber: workoutSets.setNumber,
      setType: workoutSets.setType,
      weightKg: workoutSets.weightKg,
      reps: workoutSets.reps,
      rir: workoutSets.rir,
      jointDiscomfort: workoutSets.jointDiscomfort,
      estimated1rmKg: workoutSets.estimated1rmKg,
      setCompletedAt: workoutSets.completedAt,
    })
    .from(workoutSets)
    .innerJoin(workoutSessions, eq(workoutSets.sessionId, workoutSessions.id))
    .where(
      and(
        eq(workoutSets.userId, userId),
        eq(workoutSets.exerciseId, exerciseId),
        isNotNull(workoutSessions.completedAt),
      ),
    )
    .orderBy(desc(workoutSessions.completedAt), asc(workoutSets.setNumber));

  const sessionsMap = new Map<string, ExerciseHistorySession>();

  for (const row of rows) {
    if (!row.sessionCompletedAt) continue;
    let entry = sessionsMap.get(row.sessionId);
    if (!entry) {
      if (sessionsMap.size >= limit) {
        continue;
      }
      entry = {
        sessionId: row.sessionId,
        sessionName: row.sessionName,
        completedAt: row.sessionCompletedAt.toISOString(),
        isDeload: row.isDeload,
        jointDiscomfort: false,
        topWeightKg: 0,
        bestE1rmKg: null,
        totalVolumeKg: 0,
        sets: [],
      };
      sessionsMap.set(row.sessionId, entry);
    }

    entry.sets.push({
      id: row.setId,
      setNumber: row.setNumber,
      setType: row.setType,
      weightKg: row.weightKg,
      reps: row.reps,
      rir: row.rir,
      jointDiscomfort: row.jointDiscomfort,
      estimated1rmKg: row.estimated1rmKg,
      completedAt: row.setCompletedAt.toISOString(),
    });

    if (row.setType === 'working') {
      if (row.jointDiscomfort) {
        entry.jointDiscomfort = true;
      }
      if (row.weightKg > entry.topWeightKg) {
        entry.topWeightKg = row.weightKg;
      }
      if (
        row.estimated1rmKg !== null &&
        (entry.bestE1rmKg === null || row.estimated1rmKg > entry.bestE1rmKg)
      ) {
        entry.bestE1rmKg = row.estimated1rmKg;
      }
      entry.totalVolumeKg = roundTo(entry.totalVolumeKg + row.weightKg * row.reps, 2);
    }
  }

  return [...sessionsMap.values()];
}

export async function getExerciseOverview(
  userId: string,
  exerciseId: string,
): Promise<ExerciseOverviewResponse> {
  const [exerciseRow] = await db
    .select()
    .from(exercises)
    .where(
      and(eq(exercises.id, exerciseId), or(isNull(exercises.userId), eq(exercises.userId, userId))),
    )
    .limit(1);

  if (!exerciseRow) {
    throw new NotFoundError('Exercise not found', 'EXERCISE_NOT_FOUND');
  }

  const [pinnedRow] = await db
    .select()
    .from(userPinnedExercises)
    .where(
      and(eq(userPinnedExercises.userId, userId), eq(userPinnedExercises.exerciseId, exerciseId)),
    )
    .limit(1);

  const prescription = pinnedRow
    ? {
        targetSets: pinnedRow.targetSets,
        repMin: pinnedRow.repMin,
        repMax: pinnedRow.repMax,
        progressionModel: pinnedRow.progressionModel,
        weightIncrementKg: pinnedRow.weightIncrementKg,
        restSeconds: pinnedRow.restSeconds,
      }
    : defaultPrescriptionForExercise(exerciseRow);

  const recentByExercise = await getRecentNonDeloadSessionsByExercise(db, userId, [exerciseId]);
  const recentSessions = recentByExercise.get(exerciseId) ?? [];
  const latest = recentSessions[0];

  const nextTarget = evaluateExerciseProgression(
    {
      targetSets: prescription.targetSets,
      repMin: prescription.repMin,
      repMax: prescription.repMax,
      progressionModel: prescription.progressionModel,
      weightIncrementKg: prescription.weightIncrementKg,
    },
    recentSessions,
  );

  const alternativeRows = await db
    .select()
    .from(exercises)
    .where(
      and(
        eq(exercises.primaryMuscle, exerciseRow.primaryMuscle),
        ne(exercises.id, exerciseId),
        or(isNull(exercises.userId), eq(exercises.userId, userId)),
      ),
    )
    .orderBy(asc(exercises.name))
    .limit(12);

  return {
    exercise: mapExerciseRow(exerciseRow),
    isPinned: Boolean(pinnedRow),
    prescription,
    lastSession: latest
      ? {
          sessionId: latest.sessionId,
          completedAt: latest.completedAt.toISOString(),
          jointDiscomfort: Boolean(latest.jointDiscomfort),
          sets: latest.workingSets
            .slice()
            .sort((a, b) => a.setNumber - b.setNumber)
            .map((s) => ({
              setNumber: s.setNumber,
              weightKg: s.weightKg,
              reps: s.reps,
              rir: s.rir,
            })),
        }
      : null,
    nextTarget,
    alternatives: alternativeRows.map(mapExerciseRow),
  };
}
