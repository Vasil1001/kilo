import type { PersonalRecordDto, PrType, SetType } from '@kilo/shared';
import { and, asc, eq, inArray, isNotNull, lt, ne, or, sql } from 'drizzle-orm';
import type { DbExecutor } from '../db/index.js';
import { exercises, personalRecords, workoutSessions, workoutSets } from '../db/schema.js';

export interface PriorWorkingSetRecord {
  exerciseId: string;
  weightKg: number;
  reps: number;
  estimated1rmKg: number | null;
}

export interface CandidateWorkingSet {
  id: string;
  exerciseId: string;
  setType: SetType;
  weightKg: number;
  reps: number;
  estimated1rmKg: number | null;
  completedAt: Date;
}

export interface EvaluatedPrInsert {
  exerciseId: string;
  workoutSetId: string;
  recordType: PrType;
  weightKg: number;
  reps: number;
  value: number;
  achievedAt: Date;
}

interface ExercisePrState {
  maxWeight: number;
  bestE1rm: number;
  priorSets: Array<{ weightKg: number; reps: number }>;
}

/**
 * Pure PR evaluation against strictly prior working sets.
 * Evaluates working sets in deterministic order and updates state sequentially
 * so multiple sets within a single session don't award duplicate identical records.
 */
export function evaluateSessionPrs(
  priorWorkingSets: PriorWorkingSetRecord[],
  currentSets: CandidateWorkingSet[],
): EvaluatedPrInsert[] {
  const stateByExercise = new Map<string, ExercisePrState>();

  const getState = (exerciseId: string): ExercisePrState => {
    let state = stateByExercise.get(exerciseId);
    if (!state) {
      state = { maxWeight: 0, bestE1rm: 0, priorSets: [] };
      stateByExercise.set(exerciseId, state);
    }
    return state;
  };

  for (const prior of priorWorkingSets) {
    if (prior.weightKg <= 0 || prior.reps < 1) continue;
    const state = getState(prior.exerciseId);
    if (prior.weightKg > state.maxWeight) {
      state.maxWeight = prior.weightKg;
    }
    if (prior.estimated1rmKg !== null && prior.estimated1rmKg > state.bestE1rm) {
      state.bestE1rm = prior.estimated1rmKg;
    }
    state.priorSets.push({ weightKg: prior.weightKg, reps: prior.reps });
  }

  const orderedWorkingSets = currentSets
    .filter((s) => s.setType === 'working' && s.weightKg > 0 && s.reps >= 1)
    .slice()
    .sort((a, b) => {
      const timeDiff = a.completedAt.getTime() - b.completedAt.getTime();
      return timeDiff !== 0 ? timeDiff : a.id.localeCompare(b.id);
    });

  const awarded: EvaluatedPrInsert[] = [];

  for (const set of orderedWorkingSets) {
    const state = getState(set.exerciseId);

    if (set.weightKg > state.maxWeight) {
      awarded.push({
        exerciseId: set.exerciseId,
        workoutSetId: set.id,
        recordType: 'WEIGHT_PR',
        weightKg: set.weightKg,
        reps: set.reps,
        value: set.weightKg,
        achievedAt: set.completedAt,
      });
      state.maxWeight = set.weightKg;
    }

    const repsAtOrAboveWeight = state.priorSets
      .filter((p) => p.weightKg >= set.weightKg)
      .map((p) => p.reps);
    if (repsAtOrAboveWeight.length > 0) {
      const priorMaxReps = Math.max(...repsAtOrAboveWeight);
      if (set.reps > priorMaxReps) {
        awarded.push({
          exerciseId: set.exerciseId,
          workoutSetId: set.id,
          recordType: 'REP_PR',
          weightKg: set.weightKg,
          reps: set.reps,
          value: set.reps,
          achievedAt: set.completedAt,
        });
      }
    }

    if (set.reps <= 12 && set.estimated1rmKg !== null && set.estimated1rmKg > state.bestE1rm) {
      awarded.push({
        exerciseId: set.exerciseId,
        workoutSetId: set.id,
        recordType: 'E1RM_PR',
        weightKg: set.weightKg,
        reps: set.reps,
        value: set.estimated1rmKg,
        achievedAt: set.completedAt,
      });
      state.bestE1rm = set.estimated1rmKg;
    }

    state.priorSets.push({ weightKg: set.weightKg, reps: set.reps });
  }

  return awarded;
}

/**
 * Acquires transaction-scoped PgBouncer-safe advisory locks in sorted order
 * to prevent race conditions and deadlocks on (userId, exerciseId).
 */
export async function acquireExerciseLocks(
  tx: DbExecutor,
  userId: string,
  exerciseIds: string[],
): Promise<void> {
  const sorted = [...new Set(exerciseIds)].sort();
  for (const exerciseId of sorted) {
    await tx.execute(
      sql`SELECT pg_advisory_xact_lock(hashtext(${userId}), hashtext(${exerciseId}))`,
    );
  }
}

export async function detectAndRecordSessionPrs(
  tx: DbExecutor,
  userId: string,
  sessionId: string,
): Promise<PersonalRecordDto[]> {
  const [session] = await tx
    .select({
      id: workoutSessions.id,
      completedAt: workoutSessions.completedAt,
      isDeload: workoutSessions.isDeload,
    })
    .from(workoutSessions)
    .where(and(eq(workoutSessions.id, sessionId), eq(workoutSessions.userId, userId)));

  if (!session?.completedAt || session.isDeload) {
    return [];
  }

  const sessionWorkingSets = await tx
    .select({
      id: workoutSets.id,
      exerciseId: workoutSets.exerciseId,
      setType: workoutSets.setType,
      weightKg: workoutSets.weightKg,
      reps: workoutSets.reps,
      estimated1rmKg: workoutSets.estimated1rmKg,
      completedAt: workoutSets.completedAt,
    })
    .from(workoutSets)
    .where(
      and(
        eq(workoutSets.sessionId, sessionId),
        eq(workoutSets.userId, userId),
        eq(workoutSets.setType, 'working'),
      ),
    )
    .orderBy(asc(workoutSets.completedAt), asc(workoutSets.setNumber));

  if (sessionWorkingSets.length === 0) {
    return [];
  }

  const exerciseIds = [...new Set(sessionWorkingSets.map((s) => s.exerciseId))];
  await acquireExerciseLocks(tx, userId, exerciseIds);

  // Clear any existing PRs tied to sets of this session (idempotency on re-complete)
  const setIds = sessionWorkingSets.map((s) => s.id);
  await tx
    .delete(personalRecords)
    .where(and(eq(personalRecords.userId, userId), inArray(personalRecords.workoutSetId, setIds)));

  // Query all strictly earlier completed non-deload working sets for these exercises
  const sessionCompletedAt = session.completedAt;
  const priorSets = await tx
    .select({
      exerciseId: workoutSets.exerciseId,
      weightKg: workoutSets.weightKg,
      reps: workoutSets.reps,
      estimated1rmKg: workoutSets.estimated1rmKg,
    })
    .from(workoutSets)
    .innerJoin(workoutSessions, eq(workoutSets.sessionId, workoutSessions.id))
    .where(
      and(
        eq(workoutSets.userId, userId),
        inArray(workoutSets.exerciseId, exerciseIds),
        eq(workoutSets.setType, 'working'),
        eq(workoutSessions.isDeload, false),
        isNotNull(workoutSessions.completedAt),
        ne(workoutSessions.id, sessionId),
        or(
          lt(workoutSessions.completedAt, sessionCompletedAt),
          and(
            eq(workoutSessions.completedAt, sessionCompletedAt),
            lt(workoutSessions.id, sessionId),
          ),
        ),
      ),
    );

  const candidates: CandidateWorkingSet[] = sessionWorkingSets.map((s) => ({
    ...s,
    completedAt: s.completedAt,
  }));

  const inserts = evaluateSessionPrs(priorSets, candidates);
  if (inserts.length === 0) {
    return [];
  }

  const inserted = await tx
    .insert(personalRecords)
    .values(
      inserts.map((item) => ({
        userId,
        exerciseId: item.exerciseId,
        workoutSetId: item.workoutSetId,
        recordType: item.recordType,
        weightKg: item.weightKg,
        reps: item.reps,
        value: item.value,
        achievedAt: item.achievedAt,
      })),
    )
    .returning();

  const exerciseRows = await tx
    .select({ id: exercises.id, name: exercises.name })
    .from(exercises)
    .where(inArray(exercises.id, exerciseIds));
  const exerciseNameMap = new Map(exerciseRows.map((e) => [e.id, e.name]));

  return inserted.map((pr) => ({
    id: pr.id,
    exerciseId: pr.exerciseId,
    exerciseName: exerciseNameMap.get(pr.exerciseId),
    workoutSetId: pr.workoutSetId,
    recordType: pr.recordType,
    weightKg: pr.weightKg,
    reps: pr.reps,
    value: pr.value,
    achievedAt: pr.achievedAt.toISOString(),
  }));
}

/**
 * Fully recomputes all Personal Records for the given (userId, exerciseIds) pairs
 * by replaying completed non-deload sessions chronologically.
 */
export async function recomputeExercisePrs(
  tx: DbExecutor,
  userId: string,
  exerciseIds: string[],
): Promise<string[]> {
  const uniqueIds = [...new Set(exerciseIds)].sort();
  if (uniqueIds.length === 0) {
    return [];
  }

  await acquireExerciseLocks(tx, userId, uniqueIds);

  await tx
    .delete(personalRecords)
    .where(and(eq(personalRecords.userId, userId), inArray(personalRecords.exerciseId, uniqueIds)));

  const rows = await tx
    .select({
      sessionId: workoutSessions.id,
      sessionCompletedAt: workoutSessions.completedAt,
      setId: workoutSets.id,
      exerciseId: workoutSets.exerciseId,
      setType: workoutSets.setType,
      weightKg: workoutSets.weightKg,
      reps: workoutSets.reps,
      estimated1rmKg: workoutSets.estimated1rmKg,
      setCompletedAt: workoutSets.completedAt,
      setNumber: workoutSets.setNumber,
    })
    .from(workoutSets)
    .innerJoin(workoutSessions, eq(workoutSets.sessionId, workoutSessions.id))
    .where(
      and(
        eq(workoutSets.userId, userId),
        inArray(workoutSets.exerciseId, uniqueIds),
        eq(workoutSets.setType, 'working'),
        eq(workoutSessions.isDeload, false),
        isNotNull(workoutSessions.completedAt),
      ),
    )
    .orderBy(
      asc(workoutSessions.completedAt),
      asc(workoutSessions.id),
      asc(workoutSets.setNumber),
      asc(workoutSets.id),
    );

  if (rows.length === 0) {
    return uniqueIds;
  }

  // Group chronologically by session and replay through evaluateSessionPrs
  const accumulatedPrior: PriorWorkingSetRecord[] = [];
  const allInserts: EvaluatedPrInsert[] = [];

  let index = 0;
  while (index < rows.length) {
    const currentSessionId = rows[index]?.sessionId;
    const sessionSets: CandidateWorkingSet[] = [];
    while (index < rows.length && rows[index]?.sessionId === currentSessionId) {
      const row = rows[index];
      if (row) {
        sessionSets.push({
          id: row.setId,
          exerciseId: row.exerciseId,
          setType: row.setType,
          weightKg: row.weightKg,
          reps: row.reps,
          estimated1rmKg: row.estimated1rmKg,
          completedAt: row.setCompletedAt,
        });
      }
      index += 1;
    }

    const sessionAwarded = evaluateSessionPrs(accumulatedPrior, sessionSets);
    allInserts.push(...sessionAwarded);

    for (const s of sessionSets) {
      accumulatedPrior.push({
        exerciseId: s.exerciseId,
        weightKg: s.weightKg,
        reps: s.reps,
        estimated1rmKg: s.estimated1rmKg,
      });
    }
  }

  if (allInserts.length > 0) {
    await tx.insert(personalRecords).values(
      allInserts.map((item) => ({
        userId,
        exerciseId: item.exerciseId,
        workoutSetId: item.workoutSetId,
        recordType: item.recordType,
        weightKg: item.weightKg,
        reps: item.reps,
        value: item.value,
        achievedAt: item.achievedAt,
      })),
    );
  }

  return uniqueIds;
}
