import {
  type AnalyticsRange,
  type AnalyticsSummaryResponse,
  type ExerciseAnalyticsPoint,
  type ExerciseAnalyticsResponse,
  type MuscleGroup,
  type MuscleVolumeItem,
  type MuscleVolumeResponse,
  type PersonalRecordDto,
  type PlateauAlert,
  roundTo,
  type SetType,
  type WeeklyMuscleVolume,
} from '@kilo/shared';
import { and, asc, desc, eq, gte, isNotNull, isNull, or } from 'drizzle-orm';
import { db } from '../db/index.js';
import {
  exercises,
  personalRecords,
  routineExercises,
  routines,
  workoutSessions,
  workoutSets,
} from '../db/schema.js';
import { NotFoundError } from '../errors/app-error.js';
import {
  evaluateExerciseProgression,
  evaluateSystemicDeload,
  getRecentNonDeloadSessionsByExercise,
} from './progression.service.js';

export interface MuscleVolumeSetInput {
  setType: SetType;
  primaryMuscle: MuscleGroup;
  secondaryMuscles: MuscleGroup[];
  completedAt: Date;
}

export function getIsoWeekStartUtc(date: Date): string {
  const utc = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  const day = utc.getUTCDay();
  const diffToMonday = day === 0 ? -6 : 1 - day;
  utc.setUTCDate(utc.getUTCDate() + diffToMonday);
  return utc.toISOString().slice(0, 10);
}

/**
 * Counts consecutive ISO training weeks without a deload walking backward from the current
 * (or most recently finished) week. Stops immediately on any gap week or deload week.
 */
export function countContinuousTrainingWeeksWithoutDeload(
  completedSessions: Array<{ completedAt: Date | null; isDeload: boolean }>,
  now = new Date(),
): number {
  const trainingWeeks = new Set<string>();
  const deloadWeeks = new Set<string>();

  for (const session of completedSessions) {
    if (!session.completedAt) continue;
    const weekKey = getIsoWeekStartUtc(session.completedAt);
    trainingWeeks.add(weekKey);
    if (session.isDeload) {
      deloadWeeks.add(weekKey);
    }
  }

  const cursor = new Date(`${getIsoWeekStartUtc(now)}T00:00:00.000Z`);
  const currentKey = cursor.toISOString().slice(0, 10);

  // If the current week has no sessions yet (e.g. Monday before lifting), check starting last week
  if (!trainingWeeks.has(currentKey) && !deloadWeeks.has(currentKey)) {
    cursor.setUTCDate(cursor.getUTCDate() - 7);
  }

  let streak = 0;
  while (true) {
    const key = cursor.toISOString().slice(0, 10);
    if (deloadWeeks.has(key) || !trainingWeeks.has(key)) {
      break;
    }
    streak += 1;
    cursor.setUTCDate(cursor.getUTCDate() - 7);
  }

  return streak;
}

/**
 * Pure weekly direct + fractional (+0.5 secondary) muscle set calculator.
 * Only counts working sets within the requested trailing `weeks` window.
 */
export function calculateWeeklyMuscleVolume(
  sets: MuscleVolumeSetInput[],
  weeks: number,
  now = new Date(),
): MuscleVolumeResponse {
  const currentWeekStart = getIsoWeekStartUtc(now);
  const currentWeekDate = new Date(`${currentWeekStart}T00:00:00.000Z`);
  const weekStarts: string[] = [];

  for (let i = weeks - 1; i >= 0; i--) {
    const d = new Date(currentWeekDate);
    d.setUTCDate(d.getUTCDate() - i * 7);
    weekStarts.push(d.toISOString().slice(0, 10));
  }

  const weekMap = new Map<string, Map<MuscleGroup, { direct: number; fractional: number }>>();
  for (const ws of weekStarts) {
    weekMap.set(ws, new Map());
  }

  const totalMap = new Map<MuscleGroup, { direct: number; fractional: number }>();

  const addVolume = (
    target: Map<MuscleGroup, { direct: number; fractional: number }>,
    muscle: MuscleGroup,
    directDelta: number,
    fractionalDelta: number,
  ) => {
    const existing = target.get(muscle) ?? { direct: 0, fractional: 0 };
    existing.direct = roundTo(existing.direct + directDelta, 2);
    existing.fractional = roundTo(existing.fractional + fractionalDelta, 2);
    target.set(muscle, existing);
  };

  for (const s of sets) {
    if (s.setType !== 'working') continue;
    const weekKey = getIsoWeekStartUtc(s.completedAt);
    const bucket = weekMap.get(weekKey);
    if (!bucket) continue;

    addVolume(bucket, s.primaryMuscle, 1.0, 1.0);
    addVolume(totalMap, s.primaryMuscle, 1.0, 1.0);

    const uniqueSecondary = new Set(s.secondaryMuscles.filter((m) => m !== s.primaryMuscle));
    for (const sec of uniqueSecondary) {
      addVolume(bucket, sec, 0, 0.5);
      addVolume(totalMap, sec, 0, 0.5);
    }
  }

  const toSortedItems = (
    map: Map<MuscleGroup, { direct: number; fractional: number }>,
  ): MuscleVolumeItem[] =>
    [...map.entries()]
      .map(([muscle, val]) => ({
        muscle,
        directSets: val.direct,
        fractionalSets: val.fractional,
      }))
      .sort((a, b) => b.fractionalSets - a.fractionalSets || a.muscle.localeCompare(b.muscle));

  const weeklyBreakdown: WeeklyMuscleVolume[] = weekStarts.map((weekStart) => ({
    weekStart,
    muscles: toSortedItems(weekMap.get(weekStart) ?? new Map()),
  }));

  return {
    weeks,
    weeklyBreakdown,
    totals: toSortedItems(totalMap),
  };
}

function getRangeStartDate(range: AnalyticsRange, now = new Date()): Date | null {
  const dayMs = 24 * 60 * 60 * 1000;
  switch (range) {
    case '30d':
      return new Date(now.getTime() - 30 * dayMs);
    case '90d':
      return new Date(now.getTime() - 90 * dayMs);
    case '1y':
      return new Date(now.getTime() - 365 * dayMs);
    case 'all':
      return null;
  }
}

export async function getExerciseAnalytics(
  userId: string,
  exerciseId: string,
  range: AnalyticsRange,
): Promise<ExerciseAnalyticsResponse> {
  const [exercise] = await db
    .select({ id: exercises.id, name: exercises.name })
    .from(exercises)
    .where(
      and(eq(exercises.id, exerciseId), or(isNull(exercises.userId), eq(exercises.userId, userId))),
    )
    .limit(1);

  if (!exercise) {
    throw new NotFoundError('Exercise not found', 'EXERCISE_NOT_FOUND');
  }

  const rangeStart = getRangeStartDate(range);
  const conditions = [
    eq(workoutSets.userId, userId),
    eq(workoutSets.exerciseId, exerciseId),
    eq(workoutSets.setType, 'working'),
    isNotNull(workoutSessions.completedAt),
  ];

  if (rangeStart) {
    conditions.push(gte(workoutSessions.completedAt, rangeStart));
  }

  const rows = await db
    .select({
      sessionId: workoutSessions.id,
      completedAt: workoutSessions.completedAt,
      isDeload: workoutSessions.isDeload,
      weightKg: workoutSets.weightKg,
      reps: workoutSets.reps,
      estimated1rmKg: workoutSets.estimated1rmKg,
    })
    .from(workoutSets)
    .innerJoin(workoutSessions, eq(workoutSets.sessionId, workoutSessions.id))
    .where(and(...conditions))
    .orderBy(asc(workoutSessions.completedAt), asc(workoutSets.setNumber));

  const pointsBySession = new Map<string, ExerciseAnalyticsPoint>();
  for (const row of rows) {
    if (!row.completedAt) continue;
    let point = pointsBySession.get(row.sessionId);
    if (!point) {
      point = {
        sessionId: row.sessionId,
        completedAt: row.completedAt.toISOString(),
        isDeload: row.isDeload,
        topWeightKg: 0,
        bestE1rmKg: null,
        totalVolumeKg: 0,
        totalWorkingSets: 0,
        totalWorkingReps: 0,
      };
      pointsBySession.set(row.sessionId, point);
    }

    if (row.weightKg > point.topWeightKg) {
      point.topWeightKg = row.weightKg;
    }
    if (
      row.estimated1rmKg !== null &&
      (point.bestE1rmKg === null || row.estimated1rmKg > point.bestE1rmKg)
    ) {
      point.bestE1rmKg = row.estimated1rmKg;
    }
    point.totalVolumeKg = roundTo(point.totalVolumeKg + row.weightKg * row.reps, 2);
    point.totalWorkingSets += 1;
    point.totalWorkingReps += row.reps;
  }

  const prRows = await db
    .select()
    .from(personalRecords)
    .where(and(eq(personalRecords.userId, userId), eq(personalRecords.exerciseId, exerciseId)))
    .orderBy(desc(personalRecords.value), desc(personalRecords.achievedAt));

  const mapPr = (pr: typeof personalRecords.$inferSelect): PersonalRecordDto => ({
    id: pr.id,
    exerciseId: pr.exerciseId,
    exerciseName: exercise.name,
    workoutSetId: pr.workoutSetId,
    recordType: pr.recordType,
    weightKg: pr.weightKg,
    reps: pr.reps,
    value: pr.value,
    achievedAt: pr.achievedAt.toISOString(),
  });

  const weightPrRow = prRows.find((r) => r.recordType === 'WEIGHT_PR');
  const repPrRow = prRows.find((r) => r.recordType === 'REP_PR');
  const e1rmPrRow = prRows.find((r) => r.recordType === 'E1RM_PR');

  return {
    exerciseId: exercise.id,
    exerciseName: exercise.name,
    range,
    points: [...pointsBySession.values()],
    records: {
      weightPr: weightPrRow ? mapPr(weightPrRow) : null,
      repPr: repPrRow ? mapPr(repPrRow) : null,
      e1rmPr: e1rmPrRow ? mapPr(e1rmPrRow) : null,
    },
  };
}

export async function getMuscleVolume(
  userId: string,
  weeks: number,
): Promise<MuscleVolumeResponse> {
  const now = new Date();
  const currentWeekStart = getIsoWeekStartUtc(now);
  const windowStart = new Date(`${currentWeekStart}T00:00:00.000Z`);
  windowStart.setUTCDate(windowStart.getUTCDate() - (weeks - 1) * 7);

  const rows = await db
    .select({
      setType: workoutSets.setType,
      primaryMuscle: exercises.primaryMuscle,
      secondaryMuscles: exercises.secondaryMuscles,
      completedAt: workoutSessions.completedAt,
    })
    .from(workoutSets)
    .innerJoin(workoutSessions, eq(workoutSets.sessionId, workoutSessions.id))
    .innerJoin(exercises, eq(workoutSets.exerciseId, exercises.id))
    .where(
      and(
        eq(workoutSets.userId, userId),
        eq(workoutSets.setType, 'working'),
        isNotNull(workoutSessions.completedAt),
        gte(workoutSessions.completedAt, windowStart),
      ),
    );

  const inputs: MuscleVolumeSetInput[] = [];
  for (const row of rows) {
    if (!row.completedAt) continue;
    inputs.push({
      setType: row.setType,
      primaryMuscle: row.primaryMuscle,
      secondaryMuscles: row.secondaryMuscles,
      completedAt: row.completedAt,
    });
  }

  return calculateWeeklyMuscleVolume(inputs, weeks, now);
}

export async function getAnalyticsSummary(userId: string): Promise<AnalyticsSummaryResponse> {
  const now = new Date();
  const dayMs = 24 * 60 * 60 * 1000;
  const thirtyDaysAgo = new Date(now.getTime() - 30 * dayMs);
  const sevenDaysAgo = new Date(now.getTime() - 7 * dayMs);

  const completedSessions = await db
    .select({
      id: workoutSessions.id,
      completedAt: workoutSessions.completedAt,
      isDeload: workoutSessions.isDeload,
    })
    .from(workoutSessions)
    .where(and(eq(workoutSessions.userId, userId), isNotNull(workoutSessions.completedAt)))
    .orderBy(desc(workoutSessions.completedAt));

  const sessionsLast7Days = completedSessions.filter(
    (s) => s.completedAt && s.completedAt >= sevenDaysAgo,
  ).length;

  const continuousTrainingWeeksWithoutDeload = countContinuousTrainingWeeksWithoutDeload(
    completedSessions,
    now,
  );

  const recentSetRows = await db
    .select({
      weightKg: workoutSets.weightKg,
      reps: workoutSets.reps,
    })
    .from(workoutSets)
    .innerJoin(workoutSessions, eq(workoutSets.sessionId, workoutSessions.id))
    .where(
      and(
        eq(workoutSets.userId, userId),
        eq(workoutSets.setType, 'working'),
        isNotNull(workoutSessions.completedAt),
        gte(workoutSessions.completedAt, thirtyDaysAgo),
      ),
    );

  let totalVolume30dKg = 0;
  for (const row of recentSetRows) {
    totalVolume30dKg += row.weightKg * row.reps;
  }
  totalVolume30dKg = roundTo(totalVolume30dKg, 2);

  // Detect active plateau alerts across active (non-archived) routines
  const activeRoutineExRows = await db
    .select({
      routineId: routines.id,
      routineName: routines.name,
      exerciseId: exercises.id,
      exerciseName: exercises.name,
      targetSets: routineExercises.targetSets,
      repMin: routineExercises.repMin,
      repMax: routineExercises.repMax,
      progressionModel: routineExercises.progressionModel,
      weightIncrementKg: routineExercises.weightIncrementKg,
    })
    .from(routineExercises)
    .innerJoin(routines, eq(routineExercises.routineId, routines.id))
    .innerJoin(exercises, eq(routineExercises.exerciseId, exercises.id))
    .where(and(eq(routines.userId, userId), isNull(routines.archivedAt)));

  const exerciseIds = [...new Set(activeRoutineExRows.map((r) => r.exerciseId))];
  const sessionsByExercise = await getRecentNonDeloadSessionsByExercise(db, userId, exerciseIds);

  const plateauAlerts: PlateauAlert[] = [];
  const plateauedExerciseIds = new Set<string>();

  for (const row of activeRoutineExRows) {
    const target = evaluateExerciseProgression(
      {
        targetSets: row.targetSets,
        repMin: row.repMin,
        repMax: row.repMax,
        progressionModel: row.progressionModel,
        weightIncrementKg: row.weightIncrementKg,
      },
      sessionsByExercise.get(row.exerciseId) ?? [],
    );

    if (target.cues.includes('PLATEAU_CUE')) {
      plateauedExerciseIds.add(row.exerciseId);
      plateauAlerts.push({
        routineId: row.routineId,
        routineName: row.routineName,
        exerciseId: row.exerciseId,
        exerciseName: row.exerciseName,
        reason: target.reason,
      });
    }
  }

  const deloadEval = evaluateSystemicDeload({
    activePlateauCount: plateauedExerciseIds.size,
    continuousTrainingWeeksWithoutDeload,
  });

  const recentPrRows = await db
    .select({
      id: personalRecords.id,
      exerciseId: personalRecords.exerciseId,
      exerciseName: exercises.name,
      workoutSetId: personalRecords.workoutSetId,
      recordType: personalRecords.recordType,
      weightKg: personalRecords.weightKg,
      reps: personalRecords.reps,
      value: personalRecords.value,
      achievedAt: personalRecords.achievedAt,
    })
    .from(personalRecords)
    .innerJoin(exercises, eq(personalRecords.exerciseId, exercises.id))
    .where(eq(personalRecords.userId, userId))
    .orderBy(desc(personalRecords.achievedAt))
    .limit(10);

  return {
    totalCompletedSessions: completedSessions.length,
    totalVolume30dKg,
    sessionsLast7Days,
    continuousTrainingWeeksWithoutDeload,
    systemicDeloadSuggested: deloadEval.suggested,
    deloadRecommendation: deloadEval.recommendation,
    plateauAlerts,
    recentPersonalRecords: recentPrRows.map((pr) => ({
      id: pr.id,
      exerciseId: pr.exerciseId,
      exerciseName: pr.exerciseName,
      workoutSetId: pr.workoutSetId,
      recordType: pr.recordType,
      weightKg: pr.weightKg,
      reps: pr.reps,
      value: pr.value,
      achievedAt: pr.achievedAt.toISOString(),
    })),
  };
}
