import type { UnitPref } from '@kilo/shared';
import { Eye, EyeOff, Plus } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { ExerciseHistorySheet } from '@/components/workout/ExerciseHistorySheet';
import { PrCelebrationModal } from '@/components/workout/PrCelebrationModal';
import { WorkoutExerciseCard } from '@/components/workout/WorkoutExerciseCard';
import { WorkoutLauncherView } from '@/components/workout/WorkoutLauncherView';
import {
  WorkoutPickerSheets,
  type WorkoutSwapTarget,
} from '@/components/workout/WorkoutPickerSheets';
import { WorkoutRestTimerBar, WorkoutStepperBar } from '@/components/workout/WorkoutStickyBar';
import { useExercises, useMe, useRoutines } from '@/hooks/queries';
import { useActiveWorkoutActions } from '@/hooks/use-active-workout-actions';
import { useRestTimer } from '@/hooks/use-rest-timer';
import { useWakeLock } from '@/hooks/use-wake-lock';
import { useWorkoutDraftStore } from '@/stores/workout-draft.store';

export function ActiveWorkoutPage() {
  const navigate = useNavigate();
  const { data: user } = useMe();
  const { data: routines } = useRoutines();
  const { data: allExercises } = useExercises();

  const unit: UnitPref = user?.unitPref ?? 'kg';
  const wakeLock = useWakeLock();
  const { isRunning: restRunning, remainingSeconds } = useRestTimer();

  const sessionId = useWorkoutDraftStore((s) => s.sessionId);
  const sessionName = useWorkoutDraftStore((s) => s.sessionName);
  const startedAt = useWorkoutDraftStore((s) => s.startedAt);
  const isDeload = useWorkoutDraftStore((s) => s.isDeload);
  const exercises = useWorkoutDraftStore((s) => s.exercises);
  const activeField = useWorkoutDraftStore((s) => s.activeField);
  const syncStatus = useWorkoutDraftStore((s) => s.syncStatus);

  const actions = useActiveWorkoutActions(sessionId, startedAt, isDeload);

  const [addExerciseOpen, setAddExerciseOpen] = useState(false);
  const [exerciseSearch, setExerciseSearch] = useState('');
  const [swapTarget, setSwapTarget] = useState<WorkoutSwapTarget | null>(null);
  const [historyTarget, setHistoryTarget] = useState<{ id: string; name: string } | null>(null);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [showRir, setShowRir] = useState(false);

  if (!sessionId) {
    return (
      <WorkoutLauncherView
        routines={routines}
        isStarting={actions.isStarting}
        error={actions.actionError}
        completionResult={actions.completionResult}
        unit={unit}
        onStartQuickWorkout={() => void actions.handleStartQuickWorkout()}
        onLaunchRoutine={(routineId) => void actions.handleLaunchRoutine(routineId)}
        onClosePrModal={() => {
          actions.clearCompletionResult();
          navigate('/history');
        }}
      />
    );
  }

  const activeExercise = activeField
    ? exercises.find((ex) => ex.exerciseId === activeField.exerciseId)
    : undefined;

  const filteredCatalog = (allExercises ?? []).filter((e) =>
    exerciseSearch.trim()
      ? e.name.toLowerCase().includes(exerciseSearch.trim().toLowerCase())
      : true,
  );

  const swapAlternatives = swapTarget
    ? (allExercises ?? []).filter(
        (e) =>
          e.primaryMuscle === swapTarget.primaryMuscle &&
          e.id !== swapTarget.exerciseId &&
          !exercises.some((draftEx) => draftEx.exerciseId === e.id),
      )
    : [];

  return (
    <div className="space-y-4 pb-24">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-bold tracking-tight">{sessionName}</h1>
          <div className="flex items-center gap-2 text-xs tabular-nums text-[var(--ink-muted)]">
            <span>{actions.elapsedMinutes}m elapsed</span>
            <span>&bull;</span>
            <span
              className={
                syncStatus === 'offline'
                  ? 'text-[var(--accent-amber-ink)]'
                  : syncStatus === 'synced'
                    ? 'text-[var(--accent-mint-ink)]'
                    : 'text-[var(--ink-muted)]'
              }
            >
              {syncStatus === 'syncing'
                ? 'Syncing...'
                : syncStatus === 'synced'
                  ? 'Synced'
                  : syncStatus === 'offline'
                    ? 'Saved offline'
                    : 'Draft ready'}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {wakeLock.supported ? (
            <Button
              variant={wakeLock.enabled ? 'secondary' : 'outline'}
              size="sm"
              onClick={() => void wakeLock.toggle()}
              title="Keep screen awake"
            >
              {wakeLock.active ? (
                <Eye className="h-4 w-4 text-[var(--accent-mint)]" />
              ) : (
                <EyeOff className="h-4 w-4 text-[var(--ink-muted)]" />
              )}
              Awake
            </Button>
          ) : null}

          <Button
            variant={showRir ? 'secondary' : 'outline'}
            size="sm"
            onClick={() => setShowRir((v) => !v)}
            title="Show optional RIR column"
          >
            RIR
          </Button>

          <Button
            variant={isDeload ? 'secondary' : 'outline'}
            size="sm"
            onClick={() => useWorkoutDraftStore.getState().toggleDeload()}
            className={
              isDeload
                ? 'border-amber-500/40 bg-[var(--accent-amber-soft)] text-[var(--accent-amber-ink)]'
                : ''
            }
          >
            Deload
          </Button>

          <Button
            size="sm"
            onClick={() => void actions.handleFinishWorkout()}
            disabled={actions.isCompleting}
          >
            {actions.isCompleting ? 'Saving...' : 'Finish'}
          </Button>
        </div>
      </div>

      {restRunning ? <WorkoutRestTimerBar remainingSeconds={remainingSeconds} /> : null}

      {actions.actionError ? (
        <div className="rounded-2xl border border-rose-500/30 bg-[var(--accent-rose-soft)] p-3 text-xs text-[var(--accent-rose-ink)]">
          {actions.actionError}
        </div>
      ) : null}

      <div className="space-y-4">
        {exercises.map((ex, idx) => (
          <WorkoutExerciseCard
            key={ex.exerciseId}
            exercise={ex}
            index={idx}
            totalExercises={exercises.length}
            unit={unit}
            showRir={showRir}
            activeField={activeField}
            onSyncDraft={() => void actions.syncDraftToApi()}
            onOpenSwap={() =>
              setSwapTarget({
                exerciseId: ex.exerciseId,
                exerciseName: ex.exerciseName,
                primaryMuscle: ex.primaryMuscle,
              })
            }
            onOpenHistory={() => setHistoryTarget({ id: ex.exerciseId, name: ex.exerciseName })}
          />
        ))}
      </div>

      <div className="flex gap-2">
        <Button variant="secondary" className="flex-1" onClick={() => setAddExerciseOpen(true)}>
          <Plus className="h-4 w-4" />
          Add Exercise
        </Button>

        {confirmDiscard ? (
          <Button
            variant="danger"
            onClick={() => {
              setConfirmDiscard(false);
              void actions.handleDiscardWorkout();
            }}
          >
            Confirm Discard
          </Button>
        ) : (
          <Button variant="ghost" onClick={() => setConfirmDiscard(true)}>
            Discard
          </Button>
        )}
      </div>

      {activeField ? (
        <WorkoutStepperBar
          activeField={activeField}
          weightIncrementKg={activeExercise?.weightIncrementKg ?? 2.5}
          unit={unit}
        />
      ) : null}

      <WorkoutPickerSheets
        addExerciseOpen={addExerciseOpen}
        onCloseAddExercise={() => setAddExerciseOpen(false)}
        exerciseSearch={exerciseSearch}
        onSearchChange={setExerciseSearch}
        filteredCatalog={filteredCatalog}
        onAddExercise={(ex) => {
          setAddExerciseOpen(false);
          void actions.handleAddExercise(ex);
        }}
        swapTarget={swapTarget}
        onCloseSwap={() => setSwapTarget(null)}
        swapAlternatives={swapAlternatives}
        swappingId={actions.swappingId}
        onSelectSwap={(oldId, newId) =>
          void actions.handleMidWorkoutSwap(oldId, newId, () => setSwapTarget(null))
        }
        unit={unit}
      />

      <ExerciseHistorySheet
        exerciseId={historyTarget?.id ?? null}
        exerciseName={historyTarget?.name ?? ''}
        unit={unit}
        onClose={() => setHistoryTarget(null)}
      />

      <PrCelebrationModal
        result={actions.completionResult}
        unit={unit}
        onClose={() => {
          actions.clearCompletionResult();
          navigate('/history');
        }}
      />
    </div>
  );
}
