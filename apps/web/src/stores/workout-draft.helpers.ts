import type {
  Equipment,
  ExerciseDto,
  ExerciseOverviewResponse,
  LastSessionSummary,
  MuscleGroup,
  ProgressionTarget,
  RoutineDetail,
  SetType,
  UnitPref,
} from '@kilo/shared';
import { formatVolume, toDisplayWeight } from '@/lib/utils';

export interface DraftSet {
  id: string;
  setNumber: number;
  setType: SetType;
  weightKg: number | null;
  reps: number | null;
  rir: number | null;
  completed: boolean;
  completedAt: string | null;
}

export interface DraftExercise {
  exerciseId: string;
  exerciseName: string;
  primaryMuscle: MuscleGroup;
  equipment: Equipment;
  weightIncrementKg: number;
  restSeconds: number;
  repMin: number;
  repMax: number;
  jointDiscomfort: boolean;
  lastSession: LastSessionSummary | null;
  nextTarget: ProgressionTarget | null;
  sets: DraftSet[];
}

export interface ActiveFieldRef {
  exerciseId: string;
  setId: string;
  field: 'weight' | 'reps';
}

export type DraftSyncStatus = 'idle' | 'syncing' | 'synced' | 'offline';

export function makeUuid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

export function renumberSets(sets: DraftSet[]): DraftSet[] {
  let workingNum = 0;
  let warmupNum = 0;
  return sets.map((s) => {
    if (s.setType === 'warmup') {
      warmupNum += 1;
      return { ...s, setNumber: warmupNum };
    }
    workingNum += 1;
    return { ...s, setNumber: workingNum };
  });
}

export function buildDraftSetsFromTarget(
  count: number,
  repMin: number,
  nextTarget: ProgressionTarget,
  lastSession: LastSessionSummary | null,
): DraftSet[] {
  const targets = nextTarget.setTargets;
  return Array.from({ length: count }, (_, idx) => {
    const target = targets[idx] ?? targets[targets.length - 1];
    const lastSet = lastSession?.sets[idx] ?? lastSession?.sets[0];
    const suggestedWeight =
      target && target.weightKg > 0 ? target.weightKg : (lastSet?.weightKg ?? null);
    return {
      id: makeUuid(),
      setNumber: idx + 1,
      setType: 'working',
      weightKg: suggestedWeight,
      reps: target ? target.reps : repMin,
      rir: null,
      completed: false,
      completedAt: null,
    };
  });
}

export function buildDraftExerciseFromRoutineItem(
  item: RoutineDetail['exercises'][number],
): DraftExercise {
  return {
    exerciseId: item.exerciseId,
    exerciseName: item.exerciseName,
    primaryMuscle: item.primaryMuscle,
    equipment: item.equipment,
    weightIncrementKg: item.weightIncrementKg,
    restSeconds: item.restSeconds,
    repMin: item.repMin,
    repMax: item.repMax,
    jointDiscomfort: false,
    lastSession: item.lastSession,
    nextTarget: item.nextTarget,
    sets: buildDraftSetsFromTarget(item.targetSets, item.repMin, item.nextTarget, item.lastSession),
  };
}

export function buildDraftExerciseFromOverview(
  overview: ExerciseOverviewResponse,
  minSetCount = 0,
): DraftExercise {
  const count = Math.max(minSetCount, overview.prescription.targetSets);
  return {
    exerciseId: overview.exercise.id,
    exerciseName: overview.exercise.name,
    primaryMuscle: overview.exercise.primaryMuscle,
    equipment: overview.exercise.equipment,
    weightIncrementKg: overview.prescription.weightIncrementKg,
    restSeconds: overview.prescription.restSeconds,
    repMin: overview.prescription.repMin,
    repMax: overview.prescription.repMax,
    jointDiscomfort: false,
    lastSession: overview.lastSession,
    nextTarget: overview.nextTarget,
    sets: buildDraftSetsFromTarget(
      count,
      overview.prescription.repMin,
      overview.nextTarget,
      overview.lastSession,
    ),
  };
}

export function buildBlankDraftExercise(exercise: ExerciseDto): DraftExercise {
  return {
    exerciseId: exercise.id,
    exerciseName: exercise.name,
    primaryMuscle: exercise.primaryMuscle,
    equipment: exercise.equipment,
    weightIncrementKg: exercise.defaultIncrementKg,
    restSeconds: exercise.isCompound ? 150 : 90,
    repMin: 8,
    repMax: 12,
    jointDiscomfort: false,
    lastSession: null,
    nextTarget: null,
    sets: [
      {
        id: makeUuid(),
        setNumber: 1,
        setType: 'working',
        weightKg: null,
        reps: 8,
        rir: null,
        completed: false,
        completedAt: null,
      },
    ],
  };
}

export function formatDraftLastSummary(ex: DraftExercise, unit: UnitPref): string {
  if (!ex.lastSession || ex.lastSession.sets.length === 0) {
    return 'First time logging this lift';
  }
  const setsStr = ex.lastSession.sets
    .map((s) => `${toDisplayWeight(s.weightKg, unit)}${unit}×${s.reps}`)
    .join(', ');
  return `Last: ${setsStr}`;
}

export function formatDraftExerciseTonnage(
  ex: DraftExercise,
  unit: UnitPref,
): { volumeLabel: string; deltaPct: number | null } | null {
  const workingSets = ex.sets.filter((s) => s.setType === 'working');
  const completedWorking = workingSets.filter((s) => s.completed);
  const active = completedWorking.length > 0 ? completedWorking : workingSets;
  let currentKg = 0;
  for (const s of active) {
    if (s.weightKg !== null && s.weightKg >= 0 && s.reps !== null && s.reps >= 1) {
      currentKg += s.weightKg * s.reps;
    }
  }
  const lastKg = (ex.lastSession?.sets ?? []).reduce((sum, s) => sum + s.weightKg * s.reps, 0);
  if (currentKg <= 0 && lastKg <= 0) return null;
  const deltaPct =
    lastKg > 0 && currentKg > 0 ? Math.round(((currentKg - lastKg) / lastKg) * 100) : null;
  return {
    volumeLabel: formatVolume(currentKg, unit),
    deltaPct,
  };
}
