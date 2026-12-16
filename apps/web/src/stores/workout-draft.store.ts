import {
  type Equipment,
  type ExerciseDto,
  type LastSessionSummary,
  type MuscleGroup,
  type ProgressionTarget,
  type RoutineDetail,
  roundTo,
  type SetType,
} from '@kilo/shared';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';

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

interface WorkoutDraftState {
  sessionId: string | null;
  routineId: string | null;
  sessionName: string;
  startedAt: string | null;
  isDeload: boolean;
  notes: string;
  exercises: DraftExercise[];
  activeField: ActiveFieldRef | null;
  restEndsAtEpochMs: number | null;
  restTotalSeconds: number;
  syncStatus: DraftSyncStatus;

  startFromRoutine: (sessionId: string, routine: RoutineDetail) => void;
  startQuickWorkout: (sessionId: string, name?: string) => void;
  addExercise: (exercise: ExerciseDto) => void;
  removeExercise: (exerciseId: string) => void;
  addSet: (exerciseId: string) => void;
  removeSet: (exerciseId: string, setId: string) => void;
  toggleSetType: (exerciseId: string, setId: string) => void;
  updateSet: (
    exerciseId: string,
    setId: string,
    patch: Partial<Pick<DraftSet, 'weightKg' | 'reps' | 'rir'>>,
  ) => void;
  toggleSetCompleted: (exerciseId: string, setId: string) => boolean;
  setActiveField: (field: ActiveFieldRef | null) => void;
  stepActiveField: (delta: number) => void;
  toggleDeload: () => void;
  setNotes: (notes: string) => void;
  startRestTimer: (seconds: number) => void;
  adjustRestTimer: (deltaSeconds: number) => void;
  clearRestTimer: () => void;
  setSyncStatus: (status: DraftSyncStatus) => void;
  clearDraft: () => void;
}

function makeUuid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function renumberSets(sets: DraftSet[]): DraftSet[] {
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

const initialDraftData = {
  sessionId: null as string | null,
  routineId: null as string | null,
  sessionName: '',
  startedAt: null as string | null,
  isDeload: false,
  notes: '',
  exercises: [] as DraftExercise[],
  activeField: null as ActiveFieldRef | null,
  restEndsAtEpochMs: null as number | null,
  restTotalSeconds: 120,
  syncStatus: 'idle' as DraftSyncStatus,
};

export const useWorkoutDraftStore = create<WorkoutDraftState>()(
  persist(
    (set, get) => ({
      ...initialDraftData,

      startFromRoutine: (sessionId, routine) => {
        const exercises: DraftExercise[] = routine.exercises.map((item) => {
          const targets = item.nextTarget.setTargets;
          const sets: DraftSet[] = Array.from({ length: item.targetSets }, (_, idx) => {
            const target = targets[idx] ?? targets[targets.length - 1];
            const lastSet = item.lastSession?.sets[idx] ?? item.lastSession?.sets[0];
            const suggestedWeight =
              target && target.weightKg > 0 ? target.weightKg : (lastSet?.weightKg ?? null);
            const suggestedReps = target ? target.reps : item.repMin;
            return {
              id: makeUuid(),
              setNumber: idx + 1,
              setType: 'working',
              weightKg: suggestedWeight,
              reps: suggestedReps,
              rir: null,
              completed: false,
              completedAt: null,
            };
          });

          return {
            exerciseId: item.exerciseId,
            exerciseName: item.exerciseName,
            primaryMuscle: item.primaryMuscle,
            equipment: item.equipment,
            weightIncrementKg: item.weightIncrementKg,
            restSeconds: item.restSeconds,
            repMin: item.repMin,
            repMax: item.repMax,
            lastSession: item.lastSession,
            nextTarget: item.nextTarget,
            sets,
          };
        });

        set({
          sessionId,
          routineId: routine.id,
          sessionName: routine.name,
          startedAt: new Date().toISOString(),
          isDeload: false,
          notes: '',
          exercises,
          activeField: null,
          restEndsAtEpochMs: null,
          restTotalSeconds: exercises[0]?.restSeconds ?? 120,
          syncStatus: 'idle',
        });
      },

      startQuickWorkout: (sessionId, name = 'Quick Workout') => {
        set({
          ...initialDraftData,
          sessionId,
          sessionName: name,
          startedAt: new Date().toISOString(),
        });
      },

      addExercise: (exercise) => {
        const current = get().exercises;
        if (current.some((ex) => ex.exerciseId === exercise.id)) {
          return;
        }
        const newExercise: DraftExercise = {
          exerciseId: exercise.id,
          exerciseName: exercise.name,
          primaryMuscle: exercise.primaryMuscle,
          equipment: exercise.equipment,
          weightIncrementKg: exercise.defaultIncrementKg,
          restSeconds: exercise.isCompound ? 150 : 90,
          repMin: 8,
          repMax: 12,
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
        set({ exercises: [...current, newExercise] });
      },

      removeExercise: (exerciseId) => {
        const active = get().activeField;
        set({
          exercises: get().exercises.filter((ex) => ex.exerciseId !== exerciseId),
          activeField: active?.exerciseId === exerciseId ? null : active,
        });
      },

      addSet: (exerciseId) => {
        set({
          exercises: get().exercises.map((ex) => {
            if (ex.exerciseId !== exerciseId) return ex;
            const prev = ex.sets[ex.sets.length - 1];
            const nextSets = renumberSets([
              ...ex.sets,
              {
                id: makeUuid(),
                setNumber: ex.sets.length + 1,
                setType: 'working',
                weightKg: prev?.weightKg ?? null,
                reps: prev?.reps ?? ex.repMin,
                rir: null,
                completed: false,
                completedAt: null,
              },
            ]);
            return { ...ex, sets: nextSets };
          }),
        });
      },

      removeSet: (exerciseId, setId) => {
        const active = get().activeField;
        set({
          exercises: get().exercises.map((ex) => {
            if (ex.exerciseId !== exerciseId) return ex;
            return { ...ex, sets: renumberSets(ex.sets.filter((s) => s.id !== setId)) };
          }),
          activeField: active?.setId === setId ? null : active,
        });
      },

      toggleSetType: (exerciseId, setId) => {
        set({
          exercises: get().exercises.map((ex) => {
            if (ex.exerciseId !== exerciseId) return ex;
            const toggled = ex.sets.map((s) =>
              s.id === setId
                ? { ...s, setType: (s.setType === 'working' ? 'warmup' : 'working') as SetType }
                : s,
            );
            return { ...ex, sets: renumberSets(toggled) };
          }),
        });
      },

      updateSet: (exerciseId, setId, patch) => {
        set({
          exercises: get().exercises.map((ex) => {
            if (ex.exerciseId !== exerciseId) return ex;
            return {
              ...ex,
              sets: ex.sets.map((s) => (s.id === setId ? { ...s, ...patch } : s)),
            };
          }),
        });
      },

      toggleSetCompleted: (exerciseId, setId) => {
        let becameCompleted = false;
        let restDuration = 120;

        const nextExercises = get().exercises.map((ex) => {
          if (ex.exerciseId !== exerciseId) return ex;
          restDuration = ex.restSeconds;
          return {
            ...ex,
            sets: ex.sets.map((s) => {
              if (s.id !== setId) return s;
              const nextCompleted = !s.completed;
              becameCompleted = nextCompleted;
              return {
                ...s,
                completed: nextCompleted,
                completedAt: nextCompleted ? new Date().toISOString() : null,
                weightKg: s.weightKg ?? 0,
                reps: s.reps ?? ex.repMin,
              };
            }),
          };
        });

        set({
          exercises: nextExercises,
          ...(becameCompleted
            ? {
                restEndsAtEpochMs: Date.now() + restDuration * 1000,
                restTotalSeconds: restDuration,
              }
            : {}),
        });

        return becameCompleted;
      },

      setActiveField: (field) => set({ activeField: field }),

      stepActiveField: (delta) => {
        const active = get().activeField;
        if (!active) return;

        set({
          exercises: get().exercises.map((ex) => {
            if (ex.exerciseId !== active.exerciseId) return ex;
            return {
              ...ex,
              sets: ex.sets.map((s) => {
                if (s.id !== active.setId) return s;
                if (active.field === 'weight') {
                  const nextWeight = Math.max(0, roundTo((s.weightKg ?? 0) + delta, 2));
                  return { ...s, weightKg: nextWeight };
                }
                const nextReps = Math.max(1, Math.round((s.reps ?? ex.repMin) + delta));
                return { ...s, reps: nextReps };
              }),
            };
          }),
        });
      },

      toggleDeload: () => set({ isDeload: !get().isDeload }),
      setNotes: (notes) => set({ notes }),

      startRestTimer: (seconds) =>
        set({
          restEndsAtEpochMs: Date.now() + seconds * 1000,
          restTotalSeconds: seconds,
        }),

      adjustRestTimer: (deltaSeconds) => {
        const currentEnd = get().restEndsAtEpochMs;
        if (!currentEnd) return;
        const nextEnd = Math.max(Date.now(), currentEnd + deltaSeconds * 1000);
        set({ restEndsAtEpochMs: nextEnd });
      },

      clearRestTimer: () => set({ restEndsAtEpochMs: null }),
      setSyncStatus: (syncStatus) => set({ syncStatus }),
      clearDraft: () => set({ ...initialDraftData }),
    }),
    {
      name: 'kilo-workout-draft-v1',
      partialize: (state) => ({
        sessionId: state.sessionId,
        routineId: state.routineId,
        sessionName: state.sessionName,
        startedAt: state.startedAt,
        isDeload: state.isDeload,
        notes: state.notes,
        exercises: state.exercises,
        restEndsAtEpochMs: state.restEndsAtEpochMs,
        restTotalSeconds: state.restTotalSeconds,
      }),
    },
  ),
);
