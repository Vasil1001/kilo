import type { PinnedLiftDto, PutMyLiftsBody, ReorderMyLiftsBody } from '@kilo/shared';
import { and, asc, eq, inArray, isNull, or, sql } from 'drizzle-orm';
import { db } from '../db/index.js';
import { exercises, userPinnedExercises, users } from '../db/schema.js';
import { BadRequestError } from '../errors/app-error.js';
import {
  defaultPrescriptionForExercise,
  evaluateExerciseProgression,
  getRecentNonDeloadSessionsByExercise,
} from './progression.service.js';

export async function listMyLifts(userId: string): Promise<PinnedLiftDto[]> {
  const rows = await db
    .select({
      id: userPinnedExercises.id,
      exerciseId: userPinnedExercises.exerciseId,
      exerciseName: exercises.name,
      primaryMuscle: exercises.primaryMuscle,
      secondaryMuscles: exercises.secondaryMuscles,
      equipment: exercises.equipment,
      isCompound: exercises.isCompound,
      sortOrder: userPinnedExercises.sortOrder,
      targetSets: userPinnedExercises.targetSets,
      repMin: userPinnedExercises.repMin,
      repMax: userPinnedExercises.repMax,
      progressionModel: userPinnedExercises.progressionModel,
      weightIncrementKg: userPinnedExercises.weightIncrementKg,
      restSeconds: userPinnedExercises.restSeconds,
    })
    .from(userPinnedExercises)
    .innerJoin(exercises, eq(userPinnedExercises.exerciseId, exercises.id))
    .where(eq(userPinnedExercises.userId, userId))
    .orderBy(asc(userPinnedExercises.sortOrder), asc(exercises.name));

  if (rows.length === 0) {
    return [];
  }

  const exerciseIds = rows.map((r) => r.exerciseId);
  const recentByExercise = await getRecentNonDeloadSessionsByExercise(db, userId, exerciseIds);

  return rows.map((row) => {
    const recentSessions = recentByExercise.get(row.exerciseId) ?? [];
    const latest = recentSessions[0];
    const nextTarget = evaluateExerciseProgression(
      {
        targetSets: row.targetSets,
        repMin: row.repMin,
        repMax: row.repMax,
        progressionModel: row.progressionModel,
        weightIncrementKg: row.weightIncrementKg,
      },
      recentSessions,
    );

    return {
      id: row.id,
      exerciseId: row.exerciseId,
      exerciseName: row.exerciseName,
      primaryMuscle: row.primaryMuscle,
      secondaryMuscles: row.secondaryMuscles,
      equipment: row.equipment,
      isCompound: row.isCompound,
      sortOrder: row.sortOrder,
      targetSets: row.targetSets,
      repMin: row.repMin,
      repMax: row.repMax,
      progressionModel: row.progressionModel,
      weightIncrementKg: row.weightIncrementKg,
      restSeconds: row.restSeconds,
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
}

export async function replaceMyLifts(
  userId: string,
  input: PutMyLiftsBody,
): Promise<PinnedLiftDto[]> {
  const requestedIds = input.lifts.map((l) => l.exerciseId);
  if (new Set(requestedIds).size !== requestedIds.length) {
    throw new BadRequestError(
      'Duplicate exerciseId in My Lifts payload',
      'DUPLICATE_PINNED_EXERCISE',
    );
  }

  await db.transaction(async (tx) => {
    await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext('my_lifts'), hashtext(${userId}))`);

    const existingRows = await tx
      .select()
      .from(userPinnedExercises)
      .where(eq(userPinnedExercises.userId, userId));
    const existingByExerciseId = new Map(existingRows.map((r) => [r.exerciseId, r]));

    const visibleMap = new Map<
      string,
      { id: string; isCompound: boolean; defaultIncrementKg: number }
    >();

    if (requestedIds.length > 0) {
      const visible = await tx
        .select({
          id: exercises.id,
          isCompound: exercises.isCompound,
          defaultIncrementKg: exercises.defaultIncrementKg,
        })
        .from(exercises)
        .where(
          and(
            inArray(exercises.id, requestedIds),
            or(isNull(exercises.userId), eq(exercises.userId, userId)),
          ),
        );

      if (visible.length !== requestedIds.length) {
        throw new BadRequestError(
          'One or more exerciseId values do not exist or are not accessible',
          'INVALID_EXERCISE_REFERENCE',
        );
      }

      for (const row of visible) {
        visibleMap.set(row.id, row);
      }
    }

    await tx.delete(userPinnedExercises).where(eq(userPinnedExercises.userId, userId));

    if (input.lifts.length > 0) {
      const valuesToInsert = input.lifts.map((item, idx) => {
        const exMeta = visibleMap.get(item.exerciseId);
        if (!exMeta) {
          throw new BadRequestError('Invalid exercise reference', 'INVALID_EXERCISE_REFERENCE');
        }
        const prev = existingByExerciseId.get(item.exerciseId);
        const defaults = defaultPrescriptionForExercise(exMeta);

        const targetSets = item.targetSets ?? prev?.targetSets ?? defaults.targetSets;
        const repMin = item.repMin ?? prev?.repMin ?? defaults.repMin;
        const repMax = item.repMax ?? prev?.repMax ?? defaults.repMax;
        if (repMin > repMax) {
          throw new BadRequestError(
            'repMin must be less than or equal to repMax',
            'INVALID_REP_RANGE',
          );
        }

        return {
          userId,
          exerciseId: item.exerciseId,
          sortOrder: idx,
          targetSets,
          repMin,
          repMax,
          progressionModel:
            item.progressionModel ?? prev?.progressionModel ?? defaults.progressionModel,
          weightIncrementKg:
            item.weightIncrementKg ?? prev?.weightIncrementKg ?? defaults.weightIncrementKg,
          restSeconds: item.restSeconds ?? prev?.restSeconds ?? defaults.restSeconds,
        };
      });

      await tx.insert(userPinnedExercises).values(valuesToInsert);
    }

    await tx.update(users).set({ hasCompletedOnboarding: true }).where(eq(users.id, userId));
  });

  return listMyLifts(userId);
}

export async function reorderMyLifts(
  userId: string,
  input: ReorderMyLiftsBody,
): Promise<PinnedLiftDto[]> {
  if (new Set(input.exerciseIds).size !== input.exerciseIds.length) {
    throw new BadRequestError(
      'Duplicate exerciseId in reorder payload',
      'DUPLICATE_PINNED_EXERCISE',
    );
  }

  await db.transaction(async (tx) => {
    await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext('my_lifts'), hashtext(${userId}))`);

    const existingRows = await tx
      .select({ exerciseId: userPinnedExercises.exerciseId })
      .from(userPinnedExercises)
      .where(eq(userPinnedExercises.userId, userId));

    const existingIds = new Set(existingRows.map((r) => r.exerciseId));
    if (
      existingIds.size !== input.exerciseIds.length ||
      input.exerciseIds.some((id) => !existingIds.has(id))
    ) {
      throw new BadRequestError(
        'exerciseIds must match the exact set of currently pinned exercises',
        'INVALID_REORDER_SET',
      );
    }

    for (let idx = 0; idx < input.exerciseIds.length; idx++) {
      const exId = input.exerciseIds[idx];
      if (!exId) continue;
      await tx
        .update(userPinnedExercises)
        .set({ sortOrder: idx })
        .where(
          and(eq(userPinnedExercises.userId, userId), eq(userPinnedExercises.exerciseId, exId)),
        );
    }
  });

  return listMyLifts(userId);
}
