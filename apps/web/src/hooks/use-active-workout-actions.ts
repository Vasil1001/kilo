import type {
  CompleteSessionResponse,
  ExerciseDto,
  ExerciseOverviewResponse,
  RoutineDetail,
  UpsertSetItem,
} from '@kilo/shared';
import { useEffect, useState } from 'react';
import {
  useCompleteSession,
  useDeleteSession,
  useStartSession,
  useSyncSessionSets,
} from '@/hooks/queries';
import { apiFetch } from '@/lib/api-client';
import { useWorkoutDraftStore } from '@/stores/workout-draft.store';

function buildSetPayload(): UpsertSetItem[] {
  const payload: UpsertSetItem[] = [];
  for (const ex of useWorkoutDraftStore.getState().exercises) {
    for (const s of ex.sets) {
      if (!s.completed || s.weightKg === null || s.reps === null || s.reps < 1) continue;
      payload.push({
        id: s.id,
        exerciseId: ex.exerciseId,
        setNumber: s.setNumber,
        setType: s.setType,
        weightKg: s.weightKg,
        reps: s.reps,
        rir: s.rir,
        jointDiscomfort: ex.jointDiscomfort,
        completedAt: s.completedAt ?? new Date().toISOString(),
      });
    }
  }
  return payload;
}

export function useActiveWorkoutActions(
  sessionId: string | null,
  startedAt: string | null,
  isDeload: boolean,
) {
  const startSessionMutation = useStartSession();
  const syncSetsMutation = useSyncSessionSets();
  const completeSessionMutation = useCompleteSession();
  const deleteSessionMutation = useDeleteSession();

  const [elapsedMinutes, setElapsedMinutes] = useState(0);
  const [swappingId, setSwappingId] = useState<string | null>(null);
  const [completionResult, setCompletionResult] = useState<CompleteSessionResponse | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  useEffect(() => {
    if (!startedAt) return;
    const updateElapsed = () => {
      const mins = Math.max(0, Math.floor((Date.now() - new Date(startedAt).getTime()) / 60_000));
      setElapsedMinutes(mins);
    };
    updateElapsed();
    const id = window.setInterval(updateElapsed, 30_000);
    return () => window.clearInterval(id);
  }, [startedAt]);

  const syncDraftToApi = async () => {
    const currentSessionId = useWorkoutDraftStore.getState().sessionId;
    if (!currentSessionId) return;
    const sets = buildSetPayload();
    useWorkoutDraftStore.getState().setSyncStatus('syncing');
    try {
      await syncSetsMutation.mutateAsync({ sessionId: currentSessionId, sets });
      useWorkoutDraftStore.getState().setSyncStatus('synced');
    } catch {
      useWorkoutDraftStore.getState().setSyncStatus('offline');
    }
  };

  const handleStartQuickWorkout = async () => {
    setActionError(null);
    try {
      const session = await startSessionMutation.mutateAsync({
        name: 'Quick Workout',
        isDeload: false,
      });
      useWorkoutDraftStore.getState().startQuickWorkout(session.id, session.name);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to start quick workout.');
    }
  };

  const handleLaunchRoutine = async (routineId: string) => {
    setActionError(null);
    try {
      const detail = await apiFetch<RoutineDetail>(`/routines/${routineId}`);
      const session = await startSessionMutation.mutateAsync({
        routineId: detail.id,
        name: detail.name,
        isDeload: false,
      });
      useWorkoutDraftStore.getState().startFromRoutine(session.id, detail);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to start routine.');
    }
  };

  const handleFinishWorkout = async () => {
    if (!sessionId) return;
    setActionError(null);
    const sets = buildSetPayload();
    if (sets.length === 0) {
      setActionError('Check off at least one set before finishing the workout.');
      return;
    }

    try {
      await syncSetsMutation.mutateAsync({ sessionId, sets });
      const result = await completeSessionMutation.mutateAsync({
        sessionId,
        body: { isDeload },
      });
      useWorkoutDraftStore.getState().clearDraft();
      setCompletionResult(result);
    } catch (err) {
      setActionError(
        err instanceof Error
          ? err.message
          : 'Could not sync workout. Your draft is saved locally—retry when back online.',
      );
    }
  };

  const handleDiscardWorkout = async () => {
    if (!sessionId) return;
    const idToDelete = sessionId;
    useWorkoutDraftStore.getState().clearDraft();
    try {
      await deleteSessionMutation.mutateAsync(idToDelete);
    } catch {
      // Draft is already cleared locally
    }
  };

  const handleMidWorkoutSwap = async (
    oldExerciseId: string,
    newExerciseId: string,
    onDone: () => void,
  ) => {
    setSwappingId(newExerciseId);
    try {
      const overview = await apiFetch<ExerciseOverviewResponse>(`/exercises/${newExerciseId}`);
      useWorkoutDraftStore.getState().swapExercise(oldExerciseId, overview);
      onDone();
      void syncDraftToApi();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to swap exercise.');
    } finally {
      setSwappingId(null);
    }
  };

  const handleAddExercise = async (ex: ExerciseDto) => {
    try {
      const overview = await apiFetch<ExerciseOverviewResponse>(`/exercises/${ex.id}`);
      useWorkoutDraftStore.getState().addExerciseWithOverview(overview);
    } catch {
      useWorkoutDraftStore.getState().addExercise(ex);
    }
  };

  return {
    elapsedMinutes,
    swappingId,
    completionResult,
    clearCompletionResult: () => setCompletionResult(null),
    actionError,
    isStarting: startSessionMutation.isPending,
    isCompleting: completeSessionMutation.isPending,
    syncDraftToApi,
    handleStartQuickWorkout,
    handleLaunchRoutine,
    handleFinishWorkout,
    handleDiscardWorkout,
    handleMidWorkoutSwap,
    handleAddExercise,
  };
}
