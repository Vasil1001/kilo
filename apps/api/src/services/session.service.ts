import {
  type CompleteSessionBody,
  type CompleteSessionResponse,
  type CreateSessionBody,
  calculateGuardedE1rm,
  calculateSetVolume,
  type PersonalRecordDto,
  type QuickLogExerciseBody,
  roundTo,
  type SessionExerciseSummary,
  type SessionListQuery,
  type UpsertSessionSetsBody,
  type WorkoutSessionDto,
  type WorkoutSetDto,
} from '@kilo/shared';
import {
  and,
  asc,
  desc,
  eq,
  gt,
  gte,
  inArray,
  isNotNull,
  isNull,
  notInArray,
  or,
  sql,
} from 'drizzle-orm';
import { type DbExecutor, db } from '../db/index.js';
import {
  exercises,
  personalRecords,
  routines,
  workoutSessions,
  workoutSets,
} from '../db/schema.js';
import { BadRequestError, NotFoundError } from '../errors/app-error.js';
import { detectAndRecordSessionPrs, recomputeExercisePrs } from './pr.service.js';

async function fetchSessionSets(executor: DbExecutor, sessionId: string): Promise<WorkoutSetDto[]> {
  const rows = await executor
    .select({
      id: workoutSets.id,
      sessionId: workoutSets.sessionId,
      exerciseId: workoutSets.exerciseId,
      exerciseName: exercises.name,
      primaryMuscle: exercises.primaryMuscle,
      setNumber: workoutSets.setNumber,
      setType: workoutSets.setType,
      weightKg: workoutSets.weightKg,
      reps: workoutSets.reps,
      rir: workoutSets.rir,
      jointDiscomfort: workoutSets.jointDiscomfort,
      estimated1rmKg: workoutSets.estimated1rmKg,
      completedAt: workoutSets.completedAt,
    })
    .from(workoutSets)
    .innerJoin(exercises, eq(workoutSets.exerciseId, exercises.id))
    .where(eq(workoutSets.sessionId, sessionId))
    .orderBy(asc(workoutSets.completedAt), asc(workoutSets.exerciseId), asc(workoutSets.setNumber));

  return rows.map((row) => ({
    id: row.id,
    sessionId: row.sessionId,
    exerciseId: row.exerciseId,
    exerciseName: row.exerciseName,
    primaryMuscle: row.primaryMuscle,
    setNumber: row.setNumber,
    setType: row.setType,
    weightKg: row.weightKg,
    reps: row.reps,
    rir: row.rir,
    jointDiscomfort: row.jointDiscomfort,
    estimated1rmKg: row.estimated1rmKg,
    completedAt: row.completedAt.toISOString(),
  }));
}

async function fetchSessionPrs(
  executor: DbExecutor,
  sessionId: string,
): Promise<PersonalRecordDto[]> {
  const rows = await executor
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
    .innerJoin(workoutSets, eq(personalRecords.workoutSetId, workoutSets.id))
    .innerJoin(exercises, eq(personalRecords.exerciseId, exercises.id))
    .where(eq(workoutSets.sessionId, sessionId))
    .orderBy(asc(personalRecords.achievedAt));

  return rows.map((pr) => ({
    id: pr.id,
    exerciseId: pr.exerciseId,
    exerciseName: pr.exerciseName,
    workoutSetId: pr.workoutSetId,
    recordType: pr.recordType,
    weightKg: pr.weightKg,
    reps: pr.reps,
    value: pr.value,
    achievedAt: pr.achievedAt.toISOString(),
  }));
}

function summarizeVolumeAndCount(
  sets: Array<Pick<WorkoutSetDto, 'weightKg' | 'reps' | 'setType'>>,
) {
  let totalVolumeKg = 0;
  let workingSetsCount = 0;
  for (const s of sets) {
    if (s.setType === 'working') {
      workingSetsCount += 1;
      totalVolumeKg += calculateSetVolume(s.weightKg, s.reps, 'working');
    }
  }
  return {
    totalVolumeKg: roundTo(totalVolumeKg, 2),
    workingSetsCount,
  };
}

export async function createSession(
  userId: string,
  input: CreateSessionBody,
): Promise<WorkoutSessionDto> {
  let resolvedName = input.name?.trim();
  const routineId = input.routineId ?? null;

  if (routineId) {
    const [routine] = await db
      .select({ id: routines.id, name: routines.name })
      .from(routines)
      .where(
        and(eq(routines.id, routineId), eq(routines.userId, userId), isNull(routines.archivedAt)),
      )
      .limit(1);

    if (!routine) {
      throw new NotFoundError('Routine not found', 'ROUTINE_NOT_FOUND');
    }
    if (!resolvedName) {
      resolvedName = routine.name;
    }
  }

  const [created] = await db
    .insert(workoutSessions)
    .values({
      userId,
      routineId,
      name: resolvedName || 'Quick Workout',
      startedAt: input.startedAt ? new Date(input.startedAt) : new Date(),
      isDeload: input.isDeload,
      notes: input.notes ?? null,
    })
    .returning();

  if (!created) {
    throw new Error('Failed to create workout session');
  }

  return {
    id: created.id,
    userId: created.userId,
    routineId: created.routineId,
    name: created.name,
    startedAt: created.startedAt.toISOString(),
    completedAt: created.completedAt ? created.completedAt.toISOString() : null,
    isDeload: created.isDeload,
    notes: created.notes,
    totalVolumeKg: 0,
    workingSetsCount: 0,
    sets: [],
    personalRecords: [],
  };
}

export async function listSessions(
  userId: string,
  query: SessionListQuery,
): Promise<{ items: WorkoutSessionDto[]; total: number }> {
  const conditions = [eq(workoutSessions.userId, userId)];
  if (query.status === 'completed') {
    conditions.push(isNotNull(workoutSessions.completedAt));
  } else if (query.status === 'in_progress') {
    conditions.push(isNull(workoutSessions.completedAt));
  }

  const [countRow] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(workoutSessions)
    .where(and(...conditions));

  const sessionRows = await db
    .select()
    .from(workoutSessions)
    .where(and(...conditions))
    .orderBy(
      sql`COALESCE(${workoutSessions.completedAt}, ${workoutSessions.startedAt}) DESC`,
      desc(workoutSessions.id),
    )
    .limit(query.limit)
    .offset(query.offset);

  const sessionIds = sessionRows.map((s) => s.id);
  const volumeBySession = new Map<string, { totalVolumeKg: number; workingSetsCount: number }>();
  const summaryBySession = new Map<string, Map<string, SessionExerciseSummary>>();
  const prCountBySession = new Map<string, number>();

  if (sessionIds.length > 0) {
    const setRows = await db
      .select({
        sessionId: workoutSets.sessionId,
        exerciseId: workoutSets.exerciseId,
        exerciseName: exercises.name,
        primaryMuscle: exercises.primaryMuscle,
        setNumber: workoutSets.setNumber,
        setType: workoutSets.setType,
        weightKg: workoutSets.weightKg,
        reps: workoutSets.reps,
      })
      .from(workoutSets)
      .innerJoin(exercises, eq(workoutSets.exerciseId, exercises.id))
      .where(inArray(workoutSets.sessionId, sessionIds))
      .orderBy(asc(workoutSets.completedAt), asc(workoutSets.setNumber));

    for (const s of setRows) {
      const entry = volumeBySession.get(s.sessionId) ?? { totalVolumeKg: 0, workingSetsCount: 0 };
      if (s.setType === 'working') {
        entry.workingSetsCount += 1;
        entry.totalVolumeKg = roundTo(
          entry.totalVolumeKg + calculateSetVolume(s.weightKg, s.reps, 'working'),
          2,
        );

        let exMap = summaryBySession.get(s.sessionId);
        if (!exMap) {
          exMap = new Map<string, SessionExerciseSummary>();
          summaryBySession.set(s.sessionId, exMap);
        }
        let exSummary = exMap.get(s.exerciseId);
        if (!exSummary) {
          exSummary = {
            exerciseId: s.exerciseId,
            exerciseName: s.exerciseName,
            primaryMuscle: s.primaryMuscle,
            workingSetsCount: 0,
            sets: [],
          };
          exMap.set(s.exerciseId, exSummary);
        }
        exSummary.workingSetsCount += 1;
        exSummary.sets.push({ weightKg: s.weightKg, reps: s.reps });
      }
      volumeBySession.set(s.sessionId, entry);
    }

    const prRows = await db
      .select({
        sessionId: workoutSets.sessionId,
        count: sql<number>`count(*)::int`,
      })
      .from(personalRecords)
      .innerJoin(workoutSets, eq(personalRecords.workoutSetId, workoutSets.id))
      .where(inArray(workoutSets.sessionId, sessionIds))
      .groupBy(workoutSets.sessionId);

    for (const row of prRows) {
      prCountBySession.set(row.sessionId, row.count);
    }
  }

  const items: WorkoutSessionDto[] = sessionRows.map((s) => {
    const stats = volumeBySession.get(s.id) ?? { totalVolumeKg: 0, workingSetsCount: 0 };
    const exMap = summaryBySession.get(s.id);
    return {
      id: s.id,
      userId: s.userId,
      routineId: s.routineId,
      name: s.name,
      startedAt: s.startedAt.toISOString(),
      completedAt: s.completedAt ? s.completedAt.toISOString() : null,
      isDeload: s.isDeload,
      notes: s.notes,
      totalVolumeKg: stats.totalVolumeKg,
      workingSetsCount: stats.workingSetsCount,
      prCount: prCountBySession.get(s.id) ?? 0,
      exercisesSummary: exMap ? [...exMap.values()] : [],
    };
  });

  return {
    items,
    total: countRow?.count ?? 0,
  };
}

export async function getSessionById(
  userId: string,
  sessionId: string,
): Promise<WorkoutSessionDto> {
  const [session] = await db
    .select()
    .from(workoutSessions)
    .where(and(eq(workoutSessions.id, sessionId), eq(workoutSessions.userId, userId)))
    .limit(1);

  if (!session) {
    throw new NotFoundError('Workout session not found', 'SESSION_NOT_FOUND');
  }

  const sets = await fetchSessionSets(db, session.id);
  const prs = await fetchSessionPrs(db, session.id);
  const stats = summarizeVolumeAndCount(sets);

  return {
    id: session.id,
    userId: session.userId,
    routineId: session.routineId,
    name: session.name,
    startedAt: session.startedAt.toISOString(),
    completedAt: session.completedAt ? session.completedAt.toISOString() : null,
    isDeload: session.isDeload,
    notes: session.notes,
    totalVolumeKg: stats.totalVolumeKg,
    workingSetsCount: stats.workingSetsCount,
    prCount: prs.length,
    sets,
    personalRecords: prs,
  };
}

export async function upsertSessionSets(
  userId: string,
  sessionId: string,
  input: UpsertSessionSetsBody,
): Promise<{ sessionId: string; sets: WorkoutSetDto[] }> {
  await db.transaction(async (tx) => {
    const [session] = await tx
      .select()
      .from(workoutSessions)
      .where(and(eq(workoutSessions.id, sessionId), eq(workoutSessions.userId, userId)))
      .limit(1);

    if (!session) {
      throw new NotFoundError('Workout session not found', 'SESSION_NOT_FOUND');
    }

    if (input.sets.length > 0) {
      const uniqueExerciseIds = [...new Set(input.sets.map((s) => s.exerciseId))];
      const visibleExercises = await tx
        .select({ id: exercises.id })
        .from(exercises)
        .where(
          and(
            inArray(exercises.id, uniqueExerciseIds),
            or(isNull(exercises.userId), eq(exercises.userId, userId)),
          ),
        );

      if (visibleExercises.length !== uniqueExerciseIds.length) {
        throw new BadRequestError(
          'One or more exerciseId values do not exist or are not accessible',
          'INVALID_EXERCISE_REFERENCE',
        );
      }

      const providedIds = input.sets.map((s) => s.id).filter((id): id is string => Boolean(id));
      if (new Set(providedIds).size !== providedIds.length) {
        throw new BadRequestError('Duplicate set IDs in request payload', 'DUPLICATE_SET_ID');
      }
      if (providedIds.length > 0) {
        const conflicting = await tx
          .select({
            id: workoutSets.id,
            sessionId: workoutSets.sessionId,
            userId: workoutSets.userId,
          })
          .from(workoutSets)
          .where(inArray(workoutSets.id, providedIds));

        for (const row of conflicting) {
          if (row.sessionId !== sessionId || row.userId !== userId) {
            throw new BadRequestError(
              `Set id ${row.id} belongs to another session`,
              'INVALID_SET_ID',
            );
          }
        }
      }
    }

    const existingSets = await tx
      .select({
        id: workoutSets.id,
        exerciseId: workoutSets.exerciseId,
        setType: workoutSets.setType,
        setNumber: workoutSets.setNumber,
      })
      .from(workoutSets)
      .where(eq(workoutSets.sessionId, sessionId));

    const existingIdSet = new Set(existingSets.map((s) => s.id));
    const existingByNaturalKey = new Map<string, string>();
    for (const s of existingSets) {
      existingByNaturalKey.set(`${s.exerciseId}:${s.setType}:${s.setNumber}`, s.id);
    }

    const affectedExerciseIds = new Set<string>(existingSets.map((s) => s.exerciseId));
    const keptIds: string[] = [];

    for (const item of input.sets) {
      affectedExerciseIds.add(item.exerciseId);
      const estimated1rmKg = calculateGuardedE1rm(item.weightKg, item.reps, item.setType);
      const completedAt = item.completedAt ? new Date(item.completedAt) : new Date();
      const naturalKey = `${item.exerciseId}:${item.setType}:${item.setNumber}`;
      const matchedId =
        item.id && existingIdSet.has(item.id)
          ? item.id
          : !item.id
            ? existingByNaturalKey.get(naturalKey)
            : undefined;

      if (matchedId) {
        await tx
          .update(workoutSets)
          .set({
            exerciseId: item.exerciseId,
            setNumber: item.setNumber,
            setType: item.setType,
            weightKg: item.weightKg,
            reps: item.reps,
            rir: item.rir ?? null,
            jointDiscomfort: item.jointDiscomfort ?? false,
            estimated1rmKg,
            completedAt,
          })
          .where(and(eq(workoutSets.id, matchedId), eq(workoutSets.sessionId, sessionId)));
        keptIds.push(matchedId);
      } else {
        const [inserted] = await tx
          .insert(workoutSets)
          .values({
            ...(item.id ? { id: item.id } : {}),
            sessionId,
            userId,
            exerciseId: item.exerciseId,
            setNumber: item.setNumber,
            setType: item.setType,
            weightKg: item.weightKg,
            reps: item.reps,
            rir: item.rir ?? null,
            jointDiscomfort: item.jointDiscomfort ?? false,
            estimated1rmKg,
            completedAt,
          })
          .returning({ id: workoutSets.id });

        if (inserted) {
          existingIdSet.add(inserted.id);
          existingByNaturalKey.set(naturalKey, inserted.id);
          keptIds.push(inserted.id);
        }
      }
    }

    // Prune sets removed from the client's draft snapshot
    if (keptIds.length === 0) {
      await tx.delete(workoutSets).where(eq(workoutSets.sessionId, sessionId));
    } else {
      await tx
        .delete(workoutSets)
        .where(and(eq(workoutSets.sessionId, sessionId), notInArray(workoutSets.id, keptIds)));
    }

    // If a completed historical session's sets were edited, recompute PRs transactionally
    if (session.completedAt !== null && affectedExerciseIds.size > 0) {
      await recomputeExercisePrs(tx, userId, [...affectedExerciseIds]);
    }
  });

  const sets = await fetchSessionSets(db, sessionId);
  return { sessionId, sets };
}

export async function completeSession(
  userId: string,
  sessionId: string,
  input?: CompleteSessionBody,
): Promise<CompleteSessionResponse> {
  const newPersonalRecords = await db.transaction(async (tx) => {
    const [session] = await tx
      .select()
      .from(workoutSessions)
      .where(and(eq(workoutSessions.id, sessionId), eq(workoutSessions.userId, userId)))
      .limit(1);

    if (!session) {
      throw new NotFoundError('Workout session not found', 'SESSION_NOT_FOUND');
    }

    const completedAt = input?.completedAt
      ? new Date(input.completedAt)
      : (session.completedAt ?? new Date());
    const isDeload = input?.isDeload ?? session.isDeload;
    const notes = input?.notes !== undefined ? input.notes : session.notes;

    await tx
      .update(workoutSessions)
      .set({
        completedAt,
        isDeload,
        notes,
      })
      .where(eq(workoutSessions.id, sessionId));

    // Ensure estimated_1rm_kg is accurately computed on all sets of this session
    const sessionSetRows = await tx
      .select()
      .from(workoutSets)
      .where(eq(workoutSets.sessionId, sessionId));

    for (const setRow of sessionSetRows) {
      const expectedE1rm = calculateGuardedE1rm(setRow.weightKg, setRow.reps, setRow.setType);
      if (setRow.estimated1rmKg !== expectedE1rm) {
        await tx
          .update(workoutSets)
          .set({ estimated1rmKg: expectedE1rm })
          .where(eq(workoutSets.id, setRow.id));
      }
    }

    const affectedExIds = [...new Set(sessionSetRows.map((s) => s.exerciseId))];

    if (isDeload) {
      // If session was switched to deload, clear any PRs on its sets & recompute affected exercises
      if (affectedExIds.length > 0) {
        await recomputeExercisePrs(tx, userId, affectedExIds);
      }
      return [];
    }

    if (affectedExIds.length > 0) {
      const laterSessions = await tx
        .select({ id: workoutSessions.id })
        .from(workoutSets)
        .innerJoin(workoutSessions, eq(workoutSets.sessionId, workoutSessions.id))
        .where(
          and(
            eq(workoutSets.userId, userId),
            inArray(workoutSets.exerciseId, affectedExIds),
            eq(workoutSets.setType, 'working'),
            eq(workoutSessions.isDeload, false),
            isNotNull(workoutSessions.completedAt),
            or(
              gt(workoutSessions.completedAt, completedAt),
              and(eq(workoutSessions.completedAt, completedAt), gt(workoutSessions.id, sessionId)),
            ),
          ),
        )
        .limit(1);

      if (laterSessions.length > 0) {
        await recomputeExercisePrs(tx, userId, affectedExIds);
        return fetchSessionPrs(tx, sessionId);
      }
    }

    return detectAndRecordSessionPrs(tx, userId, sessionId);
  });

  const sessionDto = await getSessionById(userId, sessionId);
  const sets = sessionDto.sets ?? [];

  return {
    session: sessionDto,
    sets,
    newPersonalRecords,
    totalVolumeKg: sessionDto.totalVolumeKg,
  };
}

export async function deleteSession(
  userId: string,
  sessionId: string,
): Promise<{ deletedSessionId: string; recomputedExerciseIds: string[] }> {
  const recomputedExerciseIds = await db.transaction(async (tx) => {
    const [session] = await tx
      .select({ id: workoutSessions.id })
      .from(workoutSessions)
      .where(and(eq(workoutSessions.id, sessionId), eq(workoutSessions.userId, userId)))
      .limit(1);

    if (!session) {
      throw new NotFoundError('Workout session not found', 'SESSION_NOT_FOUND');
    }

    const setExerciseRows = await tx
      .selectDistinct({ exerciseId: workoutSets.exerciseId })
      .from(workoutSets)
      .where(eq(workoutSets.sessionId, sessionId));

    const affectedExerciseIds = setExerciseRows.map((r) => r.exerciseId);

    await tx.delete(workoutSessions).where(eq(workoutSessions.id, sessionId));

    if (affectedExerciseIds.length > 0) {
      await recomputeExercisePrs(tx, userId, affectedExerciseIds);
    }

    return affectedExerciseIds;
  });

  return {
    deletedSessionId: sessionId,
    recomputedExerciseIds,
  };
}

const QUICK_LOG_WINDOW_MS = 4 * 60 * 60 * 1000;

function prSnapshotKey(pr: Pick<PersonalRecordDto, 'recordType' | 'value' | 'weightKg' | 'reps'>) {
  return `${pr.recordType}:${pr.value}:${pr.weightKg}:${pr.reps}`;
}

export async function quickLogExerciseSets(
  userId: string,
  input: QuickLogExerciseBody,
): Promise<CompleteSessionResponse> {
  const { targetSessionId, newPersonalRecords } = await db.transaction(async (tx) => {
    await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext('quick_log'), hashtext(${userId}))`);

    const [exercise] = await tx
      .select({ id: exercises.id, name: exercises.name })
      .from(exercises)
      .where(
        and(
          eq(exercises.id, input.exerciseId),
          or(isNull(exercises.userId), eq(exercises.userId, userId)),
        ),
      )
      .limit(1);

    if (!exercise) {
      throw new BadRequestError(
        'One or more exerciseId values do not exist or are not accessible',
        'INVALID_EXERCISE_REFERENCE',
      );
    }

    const now = new Date();
    let sessionRecord:
      | {
          id: string;
          name: string;
          routineId: string | null;
          isDeload: boolean;
          completedAt: Date | null;
        }
      | undefined;

    if (input.sessionId) {
      const [explicitSession] = await tx
        .select({
          id: workoutSessions.id,
          name: workoutSessions.name,
          routineId: workoutSessions.routineId,
          isDeload: workoutSessions.isDeload,
          completedAt: workoutSessions.completedAt,
        })
        .from(workoutSessions)
        .where(and(eq(workoutSessions.id, input.sessionId), eq(workoutSessions.userId, userId)))
        .limit(1);

      if (!explicitSession) {
        throw new NotFoundError('Workout session not found', 'SESSION_NOT_FOUND');
      }
      sessionRecord = explicitSession;
    } else {
      const windowStart = new Date(now.getTime() - QUICK_LOG_WINDOW_MS);
      const [recentSession] = await tx
        .select({
          id: workoutSessions.id,
          name: workoutSessions.name,
          routineId: workoutSessions.routineId,
          isDeload: workoutSessions.isDeload,
          completedAt: workoutSessions.completedAt,
        })
        .from(workoutSessions)
        .where(
          and(
            eq(workoutSessions.userId, userId),
            isNull(workoutSessions.routineId),
            eq(workoutSessions.isDeload, false),
            isNotNull(workoutSessions.completedAt),
            gte(workoutSessions.completedAt, windowStart),
          ),
        )
        .orderBy(desc(workoutSessions.completedAt), desc(workoutSessions.id))
        .limit(1);

      if (recentSession) {
        sessionRecord = recentSession;
      } else {
        const [created] = await tx
          .insert(workoutSessions)
          .values({
            userId,
            routineId: null,
            name: exercise.name,
            startedAt: now,
            completedAt: now,
            isDeload: false,
            notes: null,
          })
          .returning({
            id: workoutSessions.id,
            name: workoutSessions.name,
            routineId: workoutSessions.routineId,
            isDeload: workoutSessions.isDeload,
            completedAt: workoutSessions.completedAt,
          });

        if (!created) {
          throw new Error('Failed to create quick-log workout session');
        }
        sessionRecord = created;
      }
    }

    const sessionId = sessionRecord.id;
    const preserveCompletedAt =
      input.sessionId !== undefined && sessionRecord.completedAt !== null
        ? sessionRecord.completedAt
        : null;
    const effectiveCompletedAt = preserveCompletedAt ?? now;

    const preUpdatePrs = (await fetchSessionPrs(tx, sessionId)).filter(
      (pr) => pr.exerciseId === input.exerciseId,
    );
    const preUpdateKeys = new Set(preUpdatePrs.map(prSnapshotKey));

    await tx
      .delete(workoutSets)
      .where(
        and(eq(workoutSets.sessionId, sessionId), eq(workoutSets.exerciseId, input.exerciseId)),
      );

    await tx.insert(workoutSets).values(
      input.sets.map((s) => ({
        sessionId,
        userId,
        exerciseId: input.exerciseId,
        setNumber: s.setNumber,
        setType: s.setType,
        weightKg: s.weightKg,
        reps: s.reps,
        rir: s.rir ?? null,
        jointDiscomfort: s.jointDiscomfort ?? false,
        estimated1rmKg: calculateGuardedE1rm(s.weightKg, s.reps, s.setType),
        completedAt: effectiveCompletedAt,
      })),
    );

    const distinctExerciseRows = await tx
      .selectDistinct({ exerciseId: workoutSets.exerciseId })
      .from(workoutSets)
      .where(eq(workoutSets.sessionId, sessionId));

    const shouldRenameToQuickWorkout =
      sessionRecord.routineId === null &&
      distinctExerciseRows.length >= 2 &&
      sessionRecord.name !== 'Quick Workout';

    const sessionUpdates: Partial<typeof workoutSessions.$inferInsert> = {};
    if (preserveCompletedAt === null) {
      sessionUpdates.completedAt = now;
    }
    if (shouldRenameToQuickWorkout) {
      sessionUpdates.name = 'Quick Workout';
    }

    if (Object.keys(sessionUpdates).length > 0) {
      await tx.update(workoutSessions).set(sessionUpdates).where(eq(workoutSessions.id, sessionId));
    }

    await recomputeExercisePrs(tx, userId, [input.exerciseId]);

    const postUpdatePrs = (await fetchSessionPrs(tx, sessionId)).filter(
      (pr) => pr.exerciseId === input.exerciseId,
    );
    const freshlyAwarded = sessionRecord.isDeload
      ? []
      : postUpdatePrs.filter((pr) => !preUpdateKeys.has(prSnapshotKey(pr)));

    return {
      targetSessionId: sessionId,
      newPersonalRecords: freshlyAwarded,
    };
  });

  const sessionDto = await getSessionById(userId, targetSessionId);
  const sets = sessionDto.sets ?? [];

  return {
    session: sessionDto,
    sets,
    newPersonalRecords,
    totalVolumeKg: sessionDto.totalVolumeKg,
  };
}
