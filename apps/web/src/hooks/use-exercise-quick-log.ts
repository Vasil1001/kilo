import type { CompleteSessionResponse, ExerciseOverviewResponse, UnitPref } from '@kilo/shared';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { QuickLogSet } from '@/components/exercise/ExerciseQuickLogCard';
import { useQuickLogExercise } from '@/hooks/queries';
import { fromDisplayWeight, toDisplayWeight } from '@/lib/utils';
import { useWorkoutDraftStore } from '@/stores/workout-draft.store';

function makeSetId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

export function useExerciseQuickLog(
  exerciseId: string | undefined,
  overview: ExerciseOverviewResponse | undefined,
  unit: UnitPref,
) {
  const quickLogMutation = useQuickLogExercise();
  const [todaySets, setTodaySets] = useState<QuickLogSet[]>([]);
  const [jointDiscomfort, setJointDiscomfort] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [savedToast, setSavedToast] = useState<string | null>(null);
  const [prModalResult, setPrModalResult] = useState<CompleteSessionResponse | null>(null);
  const lastInitKeyRef = useRef<string | null>(null);
  const prevExerciseIdRef = useRef<string | undefined>(exerciseId);

  useEffect(() => {
    if (prevExerciseIdRef.current !== exerciseId) {
      prevExerciseIdRef.current = exerciseId;
      setSaveError(null);
      setSavedToast(null);
    }
  }, [exerciseId]);

  useEffect(() => {
    if (!overview) return;
    const { prescription, nextTarget, lastSession } = overview;
    const initKey = `${overview.exercise.id}:${lastSession?.sessionId ?? 'none'}:${unit}:${prescription.targetSets}:${prescription.repMin}-${prescription.repMax}:${prescription.weightIncrementKg}:${prescription.progressionModel}`;
    if (lastInitKeyRef.current === initKey) return;
    lastInitKeyRef.current = initKey;

    const count = Math.max(prescription.targetSets, lastSession?.sets.length ?? 0);
    setTodaySets(
      Array.from({ length: count }, (_, idx) => {
        const target =
          nextTarget.setTargets[idx] ?? nextTarget.setTargets[nextTarget.setTargets.length - 1];
        const prev = lastSession?.sets[idx] ?? lastSession?.sets[lastSession.sets.length - 1];
        const weightKg = target && target.weightKg > 0 ? target.weightKg : (prev?.weightKg ?? null);
        return {
          id: makeSetId(),
          weightText: weightKg !== null ? String(toDisplayWeight(weightKg, unit)) : '',
          repsText: String(target ? target.reps : prescription.repMin),
          done: false,
        };
      }),
    );
    setJointDiscomfort(false);
  }, [overview, unit]);

  const applySameAsLast = () => {
    if (!overview?.lastSession || overview.lastSession.sets.length === 0) return;
    const lastSets = overview.lastSession.sets;
    setTodaySets((prev) => {
      const count = Math.max(prev.length, lastSets.length);
      return Array.from({ length: count }, (_, idx) => {
        const src = lastSets[idx] ?? lastSets[lastSets.length - 1];
        const existing = prev[idx];
        return {
          id: existing?.id ?? makeSetId(),
          weightText: src ? String(toDisplayWeight(src.weightKg, unit)) : '',
          repsText: src ? String(src.reps) : String(overview.prescription.repMin),
          done: existing?.done ?? false,
        };
      });
    });
  };

  const applyTargetSets = () => {
    if (!overview) return;
    const { nextTarget, lastSession, prescription } = overview;
    setTodaySets((prev) =>
      prev.map((row, idx) => {
        const target =
          nextTarget.setTargets[idx] ?? nextTarget.setTargets[nextTarget.setTargets.length - 1];
        const prevSet = lastSession?.sets[idx] ?? lastSession?.sets[0];
        const weightKg =
          target && target.weightKg > 0 ? target.weightKg : (prevSet?.weightKg ?? null);
        return {
          ...row,
          weightText: weightKg !== null ? String(toDisplayWeight(weightKg, unit)) : row.weightText,
          repsText: target ? String(target.reps) : String(prescription.repMin),
        };
      }),
    );
  };

  const updateSetField = (setId: string, field: 'weightText' | 'repsText', value: string) => {
    setTodaySets((prev) => prev.map((r) => (r.id === setId ? { ...r, [field]: value } : r)));
  };

  const toggleDone = (setId: string) => {
    let turnedOn = false;
    setTodaySets((prev) =>
      prev.map((row) => {
        if (row.id !== setId) return row;
        turnedOn = !row.done;
        return { ...row, done: turnedOn };
      }),
    );
    if (turnedOn && overview) {
      useWorkoutDraftStore.getState().startRestTimer(overview.prescription.restSeconds);
    }
  };

  const addSet = () => {
    if (!overview) return;
    setTodaySets((prev) => {
      const last = prev[prev.length - 1];
      return [
        ...prev,
        {
          id: makeSetId(),
          weightText: last?.weightText ?? '',
          repsText: last?.repsText ?? String(overview.prescription.repMin),
          done: false,
        },
      ];
    });
  };

  const removeLastSet = () => setTodaySets((prev) => prev.slice(0, -1));

  const saveQuickLog = async () => {
    if (!overview) return;
    setSaveError(null);
    setSavedToast(null);

    const activeRows = todaySets.filter((r) => r.done);
    const rowsToSave = activeRows.length > 0 ? activeRows : todaySets;

    const validSets = rowsToSave
      .map((row, idx) => {
        const parsedWeight = Number.parseFloat(row.weightText);
        const parsedReps = Number.parseInt(row.repsText, 10);
        if (!Number.isFinite(parsedWeight) || parsedWeight < 0) return null;
        if (!Number.isInteger(parsedReps) || parsedReps < 1 || parsedReps > 200) return null;
        const weightKg = fromDisplayWeight(parsedWeight, unit);
        if (weightKg < 0 || weightKg > 1000) return null;
        return {
          setNumber: idx + 1,
          setType: 'working' as const,
          weightKg,
          reps: parsedReps,
          rir: null,
          jointDiscomfort,
        };
      })
      .filter((s): s is NonNullable<typeof s> => s !== null);

    if (validSets.length === 0) {
      setSaveError('Enter valid weights (0–1000 kg) and reps (1–200) for at least one set.');
      return;
    }

    try {
      const completed = await quickLogMutation.mutateAsync({
        exerciseId: overview.exercise.id,
        sets: validSets,
      });
      useWorkoutDraftStore.getState().clearRestTimer();

      if (completed.newPersonalRecords.length > 0) {
        setPrModalResult(completed);
      } else {
        setSavedToast(
          jointDiscomfort
            ? 'Saved to today’s workout with joint caution.'
            : 'Saved to today’s workout — targets updated.',
        );
      }
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Unable to save sets right now.');
    }
  };

  const tonnageMetrics = useMemo(() => {
    const activeRows = todaySets.filter((r) => r.done);
    const rows = activeRows.length > 0 ? activeRows : todaySets;
    let todayKg = 0;
    for (const row of rows) {
      const w = Number.parseFloat(row.weightText);
      const reps = Number.parseInt(row.repsText, 10);
      if (Number.isFinite(w) && w >= 0 && Number.isInteger(reps) && reps >= 1) {
        todayKg += fromDisplayWeight(w, unit) * reps;
      }
    }
    const lastSets = overview?.lastSession?.sets ?? [];
    const lastKg = lastSets.reduce((sum, s) => sum + s.weightKg * s.reps, 0);
    const deltaPct =
      lastKg > 0 && todayKg > 0 ? Math.round(((todayKg - lastKg) / lastKg) * 100) : null;
    return { todayKg, deltaPct };
  }, [todaySets, overview?.lastSession?.sets, unit]);

  const firstWorkingWeightKg = useMemo(() => {
    const first = Number.parseFloat(todaySets[0]?.weightText ?? '');
    if (!Number.isFinite(first) || first <= 0) return 0;
    return fromDisplayWeight(first, unit);
  }, [todaySets, unit]);

  return {
    todaySets,
    jointDiscomfort,
    toggleJointDiscomfort: () => setJointDiscomfort((v) => !v),
    saveError,
    savedToast,
    savingBusy: quickLogMutation.isPending,
    completedCount: todaySets.filter((r) => r.done).length,
    prModalResult,
    clearPrModal: () => setPrModalResult(null),
    tonnageMetrics,
    firstWorkingWeightKg,
    applySameAsLast,
    applyTargetSets,
    updateSetField,
    toggleDone,
    addSet,
    removeLastSet,
    saveQuickLog,
  };
}
