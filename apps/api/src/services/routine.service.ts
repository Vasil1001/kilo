import type {
  CreateRoutineBody,
  EnrichedRoutineExercise,
  RoutineDetail,
  RoutineExerciseInput,
  RoutineExerciseItem,
  RoutineSummary,
  UpdateRoutineBody,
} from '@kilo/shared';
import { and, asc, desc, eq, inArray, isNull, or } from 'drizzle-orm';
import { type DbExecutor, db } from '../db/index.js';
import { exercises, routineExercises, routines } from '../db/schema.js';
import { BadRequestError, NotFoundError } from '../errors/app-error.js';
import {
  evaluateExerciseProgression,
  getRecentNonDeloadSessionsByExercise,
} from './progression.service.js';

async function validateVisibleExercises(
  executor: DbExecutor,
  userId: string,
  items: RoutineExerciseInput[],
): Promise<void> {
  const uniqueIds = [...new Set(items.map((item) => item.exerciseId))];
  const visible = await executor
    .select({ id: exercises.id })
    .from(exercises)
    .where(
      and(
        inArray(exercises.id, uniqueIds),
        or(isNull(exercises.userId), eq(exercises.userId, userId)),
      ),
    );

  if (visible.length !== uniqueIds.length) {
    throw new BadRequestError(
      'One or more exerciseId values do not exist or are not accessible',
      'INVALID_EXERCISE_REFERENCE',
    );
  }
}

async function fetchRoutineItemsMap(
  executor: DbExecutor,
  routineIds: string[],
): Promise<Map<string, RoutineExerciseItem[]>> {
  const map = new Map<string, RoutineExerciseItem[]>();
  if (routineIds.length === 0) {
    return map;
  }

  const rows = await executor
    .select({
      id: routineExercises.id,
      routineId: routineExercises.routineId,
      exerciseId: routineExercises.exerciseId,
      exerciseName: exercises.name,
      primaryMuscle: exercises.primaryMuscle,
      secondaryMuscles: exercises.secondaryMuscles,
      equipment: exercises.equipment,
      sortOrder: routineExercises.sortOrder,
      targetSets: routineExercises.targetSets,
      repMin: routineExercises.repMin,
      repMax: routineExercises.repMax,
      progressionModel: routineExercises.progressionModel,
      weightIncrementKg: routineExercises.weightIncrementKg,
      restSeconds: routineExercises.restSeconds,
    })
    .from(routineExercises)
    .innerJoin(exercises, eq(routineExercises.exerciseId, exercises.id))
    .where(inArray(routineExercises.routineId, routineIds))
    .orderBy(asc(routineExercises.sortOrder));

  for (const row of rows) {
    let list = map.get(row.routineId);
    if (!list) {
      list = [];
      map.set(row.routineId, list);
    }
    list.push({
      id: row.id,
      exerciseId: row.exerciseId,
      exerciseName: row.exerciseName,
      primaryMuscle: row.primaryMuscle,
      secondaryMuscles: row.secondaryMuscles,
      equipment: row.equipment,
      sortOrder: row.sortOrder,
      targetSets: row.targetSets,
      repMin: row.repMin,
      repMax: row.repMax,
      progressionModel: row.progressionModel,
      weightIncrementKg: row.weightIncrementKg,
      restSeconds: row.restSeconds,
    });
  }

  return map;
}

export async function listRoutines(userId: string): Promise<RoutineSummary[]> {
  const routineRows = await db
    .select()
    .from(routines)
    .where(and(eq(routines.userId, userId), isNull(routines.archivedAt)))
    .orderBy(desc(routines.updatedAt), asc(routines.name));

  const itemsMap = await fetchRoutineItemsMap(
    db,
    routineRows.map((r) => r.id),
  );

  return routineRows.map((r) => {
    const items = itemsMap.get(r.id) ?? [];
    return {
      id: r.id,
      name: r.name,
      notes: r.notes,
      archivedAt: r.archivedAt ? r.archivedAt.toISOString() : null,
      createdAt: r.createdAt.toISOString(),
      updatedAt: r.updatedAt.toISOString(),
      exerciseCount: items.length,
      exercises: items,
    };
  });
}

export async function createRoutine(
  userId: string,
  input: CreateRoutineBody,
): Promise<RoutineDetail> {
  const createdId = await db.transaction(async (tx) => {
    await validateVisibleExercises(tx, userId, input.exercises);

    const [created] = await tx
      .insert(routines)
      .values({
        userId,
        name: input.name.trim(),
        notes: input.notes ?? null,
      })
      .returning({ id: routines.id });

    if (!created) {
      throw new Error('Failed to create routine');
    }

    await tx.insert(routineExercises).values(
      input.exercises.map((ex, idx) => ({
        routineId: created.id,
        exerciseId: ex.exerciseId,
        sortOrder: ex.sortOrder ?? idx,
        targetSets: ex.targetSets,
        repMin: ex.repMin,
        repMax: ex.repMax,
        progressionModel: ex.progressionModel,
        weightIncrementKg: ex.weightIncrementKg,
        restSeconds: ex.restSeconds,
      })),
    );

    return created.id;
  });

  return getRoutineById(userId, createdId);
}

export async function getRoutineById(userId: string, routineId: string): Promise<RoutineDetail> {
  const [routineRow] = await db
    .select()
    .from(routines)
    .where(and(eq(routines.id, routineId), eq(routines.userId, userId)))
    .limit(1);

  if (!routineRow) {
    throw new NotFoundError('Routine not found', 'ROUTINE_NOT_FOUND');
  }

  const itemsMap = await fetchRoutineItemsMap(db, [routineRow.id]);
  const items = itemsMap.get(routineRow.id) ?? [];
  const exerciseIds = items.map((item) => item.exerciseId);
  const recentByExercise = await getRecentNonDeloadSessionsByExercise(db, userId, exerciseIds);

  const enrichedExercises: EnrichedRoutineExercise[] = items.map((item) => {
    const recentSessions = recentByExercise.get(item.exerciseId) ?? [];
    const latest = recentSessions[0];
    const nextTarget = evaluateExerciseProgression(
      {
        targetSets: item.targetSets,
        repMin: item.repMin,
        repMax: item.repMax,
        progressionModel: item.progressionModel,
        weightIncrementKg: item.weightIncrementKg,
      },
      recentSessions,
    );

    return {
      ...item,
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
    };
  });

  return {
    id: routineRow.id,
    name: routineRow.name,
    notes: routineRow.notes,
    archivedAt: routineRow.archivedAt ? routineRow.archivedAt.toISOString() : null,
    createdAt: routineRow.createdAt.toISOString(),
    updatedAt: routineRow.updatedAt.toISOString(),
    exerciseCount: enrichedExercises.length,
    exercises: enrichedExercises,
  };
}

export async function updateRoutine(
  userId: string,
  routineId: string,
  input: UpdateRoutineBody,
): Promise<RoutineDetail> {
  await db.transaction(async (tx) => {
    const [existing] = await tx
      .select({ id: routines.id })
      .from(routines)
      .where(
        and(eq(routines.id, routineId), eq(routines.userId, userId), isNull(routines.archivedAt)),
      )
      .limit(1);

    if (!existing) {
      throw new NotFoundError('Routine not found', 'ROUTINE_NOT_FOUND');
    }

    await validateVisibleExercises(tx, userId, input.exercises);

    await tx
      .update(routines)
      .set({
        name: input.name.trim(),
        notes: input.notes ?? null,
        updatedAt: new Date(),
      })
      .where(eq(routines.id, routineId));

    await tx.delete(routineExercises).where(eq(routineExercises.routineId, routineId));

    await tx.insert(routineExercises).values(
      input.exercises.map((ex, idx) => ({
        routineId,
        exerciseId: ex.exerciseId,
        sortOrder: ex.sortOrder ?? idx,
        targetSets: ex.targetSets,
        repMin: ex.repMin,
        repMax: ex.repMax,
        progressionModel: ex.progressionModel,
        weightIncrementKg: ex.weightIncrementKg,
        restSeconds: ex.restSeconds,
      })),
    );
  });

  return getRoutineById(userId, routineId);
}

export async function archiveRoutine(
  userId: string,
  routineId: string,
): Promise<{ id: string; archivedAt: string }> {
  const archivedAt = new Date();
  const [updated] = await db
    .update(routines)
    .set({
      archivedAt,
      updatedAt: archivedAt,
    })
    .where(
      and(eq(routines.id, routineId), eq(routines.userId, userId), isNull(routines.archivedAt)),
    )
    .returning({ id: routines.id, archivedAt: routines.archivedAt });

  if (!updated?.archivedAt) {
    throw new NotFoundError('Routine not found', 'ROUTINE_NOT_FOUND');
  }

  return {
    id: updated.id,
    archivedAt: updated.archivedAt.toISOString(),
  };
}
