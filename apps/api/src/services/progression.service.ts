import {
  calculateGuardedE1rm,
  type ProgressionAction,
  type ProgressionCue,
  type ProgressionModel,
  type ProgressionTarget,
  roundTo,
  type SetTarget,
} from '@kilo/shared';
import { and, desc, eq, inArray, isNotNull } from 'drizzle-orm';
import type { DbExecutor } from '../db/index.js';
import { workoutSessions, workoutSets } from '../db/schema.js';

export interface DefaultExercisePrescription {
  targetSets: number;
  repMin: number;
  repMax: number;
  progressionModel: ProgressionModel;
  weightIncrementKg: number;
  restSeconds: number;
}

export function defaultPrescriptionForExercise(exercise: {
  isCompound: boolean;
  defaultIncrementKg: number;
}): DefaultExercisePrescription {
  return {
    targetSets: 3,
    repMin: exercise.isCompound ? 6 : 10,
    repMax: exercise.isCompound ? 8 : 12,
    progressionModel: 'DOUBLE',
    weightIncrementKg: exercise.defaultIncrementKg,
    restSeconds: exercise.isCompound ? 150 : 90,
  };
}

export interface RoutineProgressionConfig {
  targetSets: number;
  repMin: number;
  repMax: number;
  progressionModel: ProgressionModel;
  weightIncrementKg: number;
}

export interface ProgressionSessionSet {
  setNumber: number;
  weightKg: number;
  reps: number;
  rir: number | null;
}

export interface ProgressionSessionRecord {
  sessionId: string;
  completedAt: Date;
  jointDiscomfort?: boolean;
  workingSets: ProgressionSessionSet[];
}

interface SessionSummaryMetrics {
  topWeight: number;
  meanReps: number;
  totalReps: number;
  bestE1rm: number | null;
}

function summarizeSession(session: ProgressionSessionRecord): SessionSummaryMetrics {
  const sets = session.workingSets;
  if (sets.length === 0) {
    return { topWeight: 0, meanReps: 0, totalReps: 0, bestE1rm: null };
  }

  let topWeight = 0;
  let totalReps = 0;
  let bestE1rm: number | null = null;

  for (const s of sets) {
    if (s.weightKg > topWeight) topWeight = s.weightKg;
    totalReps += s.reps;
    const e1rm = calculateGuardedE1rm(s.weightKg, s.reps, 'working');
    if (e1rm !== null && (bestE1rm === null || e1rm > bestE1rm)) {
      bestE1rm = e1rm;
    }
  }

  return {
    topWeight,
    meanReps: totalReps / sets.length,
    totalReps,
    bestE1rm,
  };
}

function didImprove(newer: SessionSummaryMetrics, older: SessionSummaryMetrics): boolean {
  if (newer.topWeight > older.topWeight) {
    return true;
  }
  if (newer.totalReps > older.totalReps) {
    return true;
  }
  if (newer.bestE1rm !== null && older.bestE1rm !== null && newer.bestE1rm > older.bestE1rm) {
    return true;
  }
  return false;
}

/**
 * Pure Progressive Overload Engine.
 * Evaluates up to the last 3 completed non-deload sessions (ordered newest-first).
 */
export function evaluateExerciseProgression(
  config: RoutineProgressionConfig,
  recentNonDeloadSessions: ProgressionSessionRecord[],
): ProgressionTarget {
  const sessions = recentNonDeloadSessions.filter((s) => s.workingSets.length > 0).slice(0, 3);

  if (sessions.length === 0) {
    const setTargets: SetTarget[] = Array.from({ length: config.targetSets }, (_, i) => ({
      setNumber: i + 1,
      weightKg: 0,
      reps: config.repMin,
      action: 'BASELINE',
    }));
    return {
      action: 'BASELINE',
      cues: [],
      reason: 'No prior non-deload working sets logged yet. Establish a baseline load.',
      setTargets,
    };
  }

  const latest = sessions[0];
  if (!latest) {
    throw new Error('Unexpected empty sessions after length check');
  }

  const metrics = sessions.map(summarizeSession);
  const m0 = metrics[0];
  const m1 = metrics[1];
  const m2 = metrics[2];
  const cues: ProgressionCue[] = [];
  const latestHasJointDiscomfort = Boolean(latest.jointDiscomfort);

  if (latestHasJointDiscomfort) {
    cues.push('JOINT_CAUTION_CUE');
  }

  // 3-session plateau detection at equal/greater load
  if (m0 && m1 && m2) {
    const hasWeightDrop = m0.topWeight < m1.topWeight || m1.topWeight < m2.topWeight;
    if (!hasWeightDrop && !didImprove(m0, m1) && !didImprove(m1, m2)) {
      cues.push('PLATEAU_CUE');
    }
  }

  const latestSets = latest.workingSets.slice().sort((a, b) => a.setNumber - b.setNumber);
  const fallbackSet = latestSets[latestSets.length - 1];
  const baseTopWeight = m0 ? m0.topWeight : 0;

  // 2-session failure guardrail -> STEP_BACK
  if (
    m0 &&
    m1 &&
    m0.meanReps < config.repMin &&
    m1.meanReps < config.repMin &&
    m0.topWeight >= m1.topWeight
  ) {
    const afterBumpOrHeavyStart =
      !m2 ||
      m1.topWeight > m2.topWeight ||
      m0.topWeight > m1.topWeight ||
      m2.meanReps >= config.repMin;
    if (afterBumpOrHeavyStart) {
      cues.push('STEP_BACK_CUE');
      const steppedWeight = Math.max(0, roundTo(baseTopWeight - config.weightIncrementKg, 2));
      const setTargets: SetTarget[] = Array.from({ length: config.targetSets }, (_, idx) => {
        const prevSet = latestSets[idx] ?? fallbackSet;
        const setWeight = prevSet
          ? Math.max(0, roundTo(prevSet.weightKg - config.weightIncrementKg, 2))
          : steppedWeight;
        return {
          setNumber: idx + 1,
          weightKg: setWeight,
          reps: config.repMin,
          action: 'STEP_BACK',
        };
      });

      return {
        action: 'STEP_BACK',
        cues,
        reason: `Mean reps fell below ${config.repMin} for 2 consecutive sessions. Step back by ${config.weightIncrementKg} kg.`,
        setTargets,
      };
    }
  }

  // 1-session decline guardrail -> HOLD (never drop weight on a single off-day)
  const isSingleSessionBelowMin = m0 !== undefined && m0.meanReps < config.repMin;
  const isSingleSessionRepDeclineAtSameLoad =
    m0 !== undefined &&
    m1 !== undefined &&
    m0.topWeight === m1.topWeight &&
    m0.totalReps < m1.totalReps;

  if (isSingleSessionBelowMin || isSingleSessionRepDeclineAtSameLoad) {
    const setTargets: SetTarget[] = Array.from({ length: config.targetSets }, (_, idx) => {
      const prevSet = latestSets[idx] ?? fallbackSet;
      const weightKg = prevSet ? prevSet.weightKg : baseTopWeight;
      const targetReps = prevSet
        ? Math.max(config.repMin, Math.min(config.repMax, prevSet.reps))
        : config.repMin;
      return {
        setNumber: idx + 1,
        weightKg,
        reps: targetReps,
        action: 'HOLD',
      };
    });

    return {
      action: 'HOLD',
      cues,
      reason: latestHasJointDiscomfort
        ? 'Single-session dip with joint discomfort flagged. Hold weight steady and prioritize comfortable reps.'
        : 'Single-session dip detected. Holding working weight steady before adjusting load.',
      setTargets,
    };
  }

  // Dynamic Double Progression: each set index progresses independently
  if (config.progressionModel === 'DYNAMIC') {
    const setTargets: SetTarget[] = Array.from({ length: config.targetSets }, (_, idx) => {
      const prevSet = latestSets[idx] ?? fallbackSet;
      const prevWeight = prevSet ? prevSet.weightKg : baseTopWeight;
      const prevReps = prevSet ? prevSet.reps : config.repMin;
      const prevRir = prevSet ? prevSet.rir : null;

      if (prevReps >= config.repMax && (prevRir === null || prevRir >= 1)) {
        if (latestHasJointDiscomfort) {
          return {
            setNumber: idx + 1,
            weightKg: prevWeight,
            reps: config.repMax,
            action: 'HOLD',
          };
        }
        return {
          setNumber: idx + 1,
          weightKg: roundTo(prevWeight + config.weightIncrementKg, 2),
          reps: config.repMin,
          action: 'INCREASE_WEIGHT',
        };
      }

      if (prevReps < config.repMax) {
        return {
          setNumber: idx + 1,
          weightKg: prevWeight,
          reps: Math.min(config.repMax, Math.max(config.repMin, prevReps + 1)),
          action: 'INCREASE_REPS',
        };
      }

      return {
        setNumber: idx + 1,
        weightKg: prevWeight,
        reps: config.repMax,
        action: 'HOLD',
      };
    });

    const hasWeightBump = setTargets.some((t) => t.action === 'INCREASE_WEIGHT');
    const hasRepNudge = setTargets.some((t) => t.action === 'INCREASE_REPS');
    const overallAction: ProgressionAction = hasWeightBump
      ? 'INCREASE_WEIGHT'
      : hasRepNudge
        ? 'INCREASE_REPS'
        : 'HOLD';

    const reason = latestHasJointDiscomfort
      ? hasRepNudge
        ? `Joint discomfort flagged last session. Hold load steady and add controlled reps toward ${config.repMax} before increasing weight.`
        : `Joint discomfort flagged last session. Hold current load at ${config.repMax} controlled reps before increasing weight.`
      : hasWeightBump
        ? `Dynamic progression: sets hitting ${config.repMax} reps (RIR >= 1) bump by +${config.weightIncrementKg} kg.`
        : hasRepNudge
          ? `Dynamic progression: holding load and nudging remaining sets toward ${config.repMax} reps.`
          : 'Holding current load until RIR >= 1 at top of rep range.';

    return {
      action: overallAction,
      cues,
      reason,
      setTargets,
    };
  }

  // Basic Double Progression (DOUBLE): all prescribed sets must hit repMax with rir >= 1 (if logged)
  const prescribedSets = latestSets.slice(0, config.targetSets);
  const allPrescribedHitMax =
    !latestHasJointDiscomfort &&
    prescribedSets.length >= config.targetSets &&
    prescribedSets.every((s) => s.reps >= config.repMax && (s.rir === null || s.rir >= 1));

  if (allPrescribedHitMax) {
    const bumpedWeight = roundTo(baseTopWeight + config.weightIncrementKg, 2);
    const setTargets: SetTarget[] = Array.from({ length: config.targetSets }, (_, idx) => ({
      setNumber: idx + 1,
      weightKg: bumpedWeight,
      reps: config.repMin,
      action: 'INCREASE_WEIGHT',
    }));

    return {
      action: 'INCREASE_WEIGHT',
      cues,
      reason: `All ${config.targetSets} working sets hit ${config.repMax}+ reps with RIR >= 1. Increase to ${bumpedWeight} kg.`,
      setTargets,
    };
  }

  const setTargets: SetTarget[] = Array.from({ length: config.targetSets }, (_, idx) => {
    const prevSet = latestSets[idx] ?? fallbackSet;
    const prevReps = prevSet ? prevSet.reps : config.repMin;
    if (prevReps < config.repMax) {
      return {
        setNumber: idx + 1,
        weightKg: baseTopWeight,
        reps: Math.min(config.repMax, Math.max(config.repMin, prevReps + 1)),
        action: 'INCREASE_REPS',
      };
    }
    return {
      setNumber: idx + 1,
      weightKg: baseTopWeight,
      reps: config.repMax,
      action: 'HOLD',
    };
  });

  const anyNudge = setTargets.some((t) => t.action === 'INCREASE_REPS');
  const blockedByRir =
    !latestHasJointDiscomfort &&
    prescribedSets.length >= config.targetSets &&
    prescribedSets.every((s) => s.reps >= config.repMax) &&
    !anyNudge;

  return {
    action: anyNudge ? 'INCREASE_REPS' : 'HOLD',
    cues,
    reason: latestHasJointDiscomfort
      ? anyNudge
        ? `Joint discomfort flagged last session. Hold ${baseTopWeight} kg and add controlled reps toward ${config.repMax} before increasing weight.`
        : `Joint discomfort flagged last session. Hold ${baseTopWeight} kg at ${config.repMax} controlled reps before increasing weight.`
      : blockedByRir
        ? `All sets hit ${config.repMax} reps, but logged RIR is 0. Hold ${baseTopWeight} kg until RIR >= 1.`
        : `Hold ${baseTopWeight} kg and aim for +1 rep on lagging sets toward ${config.repMax}.`,
    setTargets,
  };
}

export function evaluateSystemicDeload(params: {
  activePlateauCount: number;
  continuousTrainingWeeksWithoutDeload: number;
}): { suggested: boolean; recommendation: string | null } {
  const { activePlateauCount, continuousTrainingWeeksWithoutDeload } = params;
  if (activePlateauCount >= 2 || continuousTrainingWeeksWithoutDeload >= 5) {
    const reasons: string[] = [];
    if (activePlateauCount >= 2) {
      reasons.push(`${activePlateauCount} lifts showing a 3-session plateau`);
    }
    if (continuousTrainingWeeksWithoutDeload >= 5) {
      reasons.push(`${continuousTrainingWeeksWithoutDeload} continuous weeks without a deload`);
    }
    return {
      suggested: true,
      recommendation: `Consider a 1-week Active Volume-Cut Deload (keep 90–100% load, cut working sets by 40–50%) due to ${reasons.join(' and ')}.`,
    };
  }
  return { suggested: false, recommendation: null };
}

/**
 * Fetches up to the last 3 completed non-deload sessions per exercise for a user.
 */
export async function getRecentNonDeloadSessionsByExercise(
  executor: DbExecutor,
  userId: string,
  exerciseIds: string[],
): Promise<Map<string, ProgressionSessionRecord[]>> {
  const result = new Map<string, ProgressionSessionRecord[]>();
  const uniqueIds = [...new Set(exerciseIds)];
  if (uniqueIds.length === 0) {
    return result;
  }

  const rows = await executor
    .select({
      sessionId: workoutSessions.id,
      sessionCompletedAt: workoutSessions.completedAt,
      exerciseId: workoutSets.exerciseId,
      setNumber: workoutSets.setNumber,
      weightKg: workoutSets.weightKg,
      reps: workoutSets.reps,
      rir: workoutSets.rir,
      jointDiscomfort: workoutSets.jointDiscomfort,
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
    .orderBy(desc(workoutSessions.completedAt), desc(workoutSessions.id), workoutSets.setNumber);

  for (const row of rows) {
    if (!row.sessionCompletedAt) continue;
    let exerciseSessions = result.get(row.exerciseId);
    if (!exerciseSessions) {
      exerciseSessions = [];
      result.set(row.exerciseId, exerciseSessions);
    }

    let sessionRecord = exerciseSessions.find((s) => s.sessionId === row.sessionId);
    if (!sessionRecord) {
      if (exerciseSessions.length >= 3) {
        continue;
      }
      sessionRecord = {
        sessionId: row.sessionId,
        completedAt: row.sessionCompletedAt,
        jointDiscomfort: false,
        workingSets: [],
      };
      exerciseSessions.push(sessionRecord);
    }

    if (row.jointDiscomfort) {
      sessionRecord.jointDiscomfort = true;
    }

    sessionRecord.workingSets.push({
      setNumber: row.setNumber,
      weightKg: row.weightKg,
      reps: row.reps,
      rir: row.rir,
    });
  }

  return result;
}
