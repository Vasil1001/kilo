import {
  type ExerciseDto,
  type ExerciseOverviewResponse,
  type RoutineDetail,
  roundTo,
  type SetType,
} from '@kilo/shared';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import {
  type ActiveFieldRef,
  buildBlankDraftExercise,
  buildDraftExerciseFromOverview,
  buildDraftExerciseFromRoutineItem,
  type DraftExercise,
  type DraftSet,
  type DraftSyncStatus,
  makeUuid,
  renumberSets,
} from './workout-draft.helpers';

export type { ActiveFieldRef, DraftExercise, DraftSet, DraftSyncStatus };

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
  addExerciseWithOverview: (overview: ExerciseOverviewResponse) => void;
  removeExercise: (exerciseId: string) => void;
  moveExercise: (fromIndex: number, toIndex: number) => void;
  swapExercise: (oldExerciseId: string, overview: ExerciseOverviewResponse) => void;
  toggleExerciseJointDiscomfort: (exerciseId: string) => void;
  applySameAsLast: (exerciseId: string) => void;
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
        const exercises = routine.exercises.map(buildDraftExerciseFromRoutineItem);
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
        if (current.some((ex) => ex.exerciseId === exercise.id)) return;
        set({ exercises: [...current, buildBlankDraftExercise(exercise)] });
      },

      addExerciseWithOverview: (overview) => {
        const current = get().exercises;
        if (current.some((ex) => ex.exerciseId === overview.exercise.id)) return;
        set({ exercises: [...current, buildDraftExerciseFromOverview(overview)] });
      },

      removeExercise: (exerciseId) => {
        const active = get().activeField;
        set({
          exercises: get().exercises.filter((ex) => ex.exerciseId !== exerciseId),
          activeField: active?.exerciseId === exerciseId ? null : active,
        });
      },

      moveExercise: (fromIndex, toIndex) => {
        const current = get().exercises;
        if (
          fromIndex < 0 ||
          toIndex < 0 ||
          fromIndex >= current.length ||
          toIndex >= current.length ||
          fromIndex === toIndex
        ) {
          return;
        }
        const copy = current.slice();
        const [moved] = copy.splice(fromIndex, 1);
        if (!moved) return;
        copy.splice(toIndex, 0, moved);
        set({ exercises: copy });
      },

      swapExercise: (oldExerciseId, overview) => {
        const current = get().exercises;
        if (
          overview.exercise.id !== oldExerciseId &&
          current.some((ex) => ex.exerciseId === overview.exercise.id)
        ) {
          return;
        }
        const active = get().activeField;
        set({
          exercises: current.map((ex) =>
            ex.exerciseId === oldExerciseId
              ? buildDraftExerciseFromOverview(overview, ex.sets.length)
              : ex,
          ),
          activeField: active?.exerciseId === oldExerciseId ? null : active,
        });
      },

      toggleExerciseJointDiscomfort: (exerciseId) => {
        set({
          exercises: get().exercises.map((ex) =>
            ex.exerciseId === exerciseId ? { ...ex, jointDiscomfort: !ex.jointDiscomfort } : ex,
          ),
        });
      },

      applySameAsLast: (exerciseId) => {
        set({
          exercises: get().exercises.map((ex) => {
            if (
              ex.exerciseId !== exerciseId ||
              !ex.lastSession ||
              ex.lastSession.sets.length === 0
            ) {
              return ex;
            }
            const lastSets = ex.lastSession.sets;
            let workingIdx = 0;
            const updatedSets = ex.sets.map((s) => {
              if (s.setType === 'warmup') return s;
              const src = lastSets[workingIdx] ?? lastSets[lastSets.length - 1];
              workingIdx += 1;
              return src ? { ...s, weightKg: src.weightKg, reps: src.reps } : s;
            });
            return { ...ex, sets: updatedSets };
          }),
        });
      },

      addSet: (exerciseId) => {
        set({
          exercises: get().exercises.map((ex) => {
            if (ex.exerciseId !== exerciseId) return ex;
            const prev = ex.sets[ex.sets.length - 1];
            return {
              ...ex,
              sets: renumberSets([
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
              ]),
            };
          }),
        });
      },

      removeSet: (exerciseId, setId) => {
        const active = get().activeField;
        set({
          exercises: get().exercises.map((ex) =>
            ex.exerciseId === exerciseId
              ? { ...ex, sets: renumberSets(ex.sets.filter((s) => s.id !== setId)) }
              : ex,
          ),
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
          exercises: get().exercises.map((ex) =>
            ex.exerciseId === exerciseId
              ? { ...ex, sets: ex.sets.map((s) => (s.id === setId ? { ...s, ...patch } : s)) }
              : ex,
          ),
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
                  return {
                    ...s,
                    weightKg: Math.min(1000, Math.max(0, roundTo((s.weightKg ?? 0) + delta, 2))),
                  };
                }
                return {
                  ...s,
                  reps: Math.min(200, Math.max(1, Math.round((s.reps ?? ex.repMin) + delta))),
                };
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
        set({ restEndsAtEpochMs: Math.max(Date.now(), currentEnd + deltaSeconds * 1000) });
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
