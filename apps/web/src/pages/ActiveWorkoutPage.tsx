import type {
  CompleteSessionResponse,
  ProgressionTarget,
  RoutineDetail,
  UnitPref,
  UpsertSetItem,
} from '@kilo/shared';
import {
  AlertTriangle,
  Check,
  Clock,
  Eye,
  EyeOff,
  History,
  Minus,
  Play,
  Plus,
  Search,
  SkipForward,
  Trash2,
  TrendingUp,
  Zap,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Sheet } from '@/components/ui/sheet';
import { ExerciseHistorySheet } from '@/components/workout/ExerciseHistorySheet';
import { PrCelebrationModal } from '@/components/workout/PrCelebrationModal';
import {
  useCompleteSession,
  useDeleteSession,
  useExercises,
  useMe,
  useRoutines,
  useStartSession,
  useSyncSessionSets,
} from '@/hooks/queries';
import { useRestTimer } from '@/hooks/use-rest-timer';
import { useWakeLock } from '@/hooks/use-wake-lock';
import { apiFetch } from '@/lib/api-client';
import {
  formatDisplayWeight,
  formatMuscleLabel,
  formatSecondsClock,
  fromDisplayWeight,
  toDisplayWeight,
} from '@/lib/utils';
import {
  type DraftExercise,
  type DraftSet,
  useWorkoutDraftStore,
} from '@/stores/workout-draft.store';

function targetBadge(target: ProgressionTarget | null) {
  if (!target) return null;
  if (target.cues.includes('PLATEAU_CUE')) {
    return (
      <Badge variant="amber">
        <AlertTriangle className="h-3 w-3" />
        Plateau Cue
      </Badge>
    );
  }
  switch (target.action) {
    case 'INCREASE_WEIGHT':
      return (
        <Badge variant="emerald">
          <TrendingUp className="h-3 w-3" />
          Bump Load
        </Badge>
      );
    case 'INCREASE_REPS':
      return <Badge variant="sky">+1 Rep Push</Badge>;
    case 'STEP_BACK':
      return <Badge variant="rose">Step Back</Badge>;
    case 'HOLD':
      return <Badge variant="neutral">Hold Load</Badge>;
    case 'BASELINE':
      return <Badge variant="neutral">Baseline</Badge>;
  }
}

function formatLastSummary(ex: DraftExercise, unit: UnitPref): string {
  if (!ex.lastSession || ex.lastSession.sets.length === 0) {
    return 'First time logging this lift';
  }
  const setsStr = ex.lastSession.sets
    .map((s) => `${toDisplayWeight(s.weightKg, unit)}${unit}×${s.reps}`)
    .join(', ');
  return `Last: ${setsStr}`;
}

function SetInputRow({
  exercise,
  set,
  unit,
  isWeightActive,
  isRepsActive,
  onFocusField,
  onToggleType,
  onUpdate,
  onToggleDone,
  onRemove,
}: {
  exercise: DraftExercise;
  set: DraftSet;
  unit: UnitPref;
  isWeightActive: boolean;
  isRepsActive: boolean;
  onFocusField: (field: 'weight' | 'reps') => void;
  onToggleType: () => void;
  onUpdate: (patch: Partial<Pick<DraftSet, 'weightKg' | 'reps' | 'rir'>>) => void;
  onToggleDone: () => void;
  onRemove: () => void;
}) {
  const [weightText, setWeightText] = useState(
    set.weightKg !== null ? String(toDisplayWeight(set.weightKg, unit)) : '',
  );
  const [repsText, setRepsText] = useState(set.reps !== null ? String(set.reps) : '');
  const [rirText, setRirText] = useState(set.rir !== null ? String(set.rir) : '');
  const lastLocalWeightKgRef = useRef<number | null | undefined>(undefined);
  const lastLocalUnitRef = useRef<UnitPref>(unit);
  const lastLocalRepsRef = useRef<number | null | undefined>(undefined);

  useEffect(() => {
    const unitChanged = lastLocalUnitRef.current !== unit;
    lastLocalUnitRef.current = unit;
    if (!unitChanged && set.weightKg === lastLocalWeightKgRef.current) {
      return;
    }
    lastLocalWeightKgRef.current = set.weightKg;
    setWeightText(set.weightKg !== null ? String(toDisplayWeight(set.weightKg, unit)) : '');
  }, [set.weightKg, unit]);

  useEffect(() => {
    if (set.reps === lastLocalRepsRef.current) {
      return;
    }
    lastLocalRepsRef.current = set.reps;
    setRepsText(set.reps !== null ? String(set.reps) : '');
  }, [set.reps]);

  useEffect(() => {
    setRirText(set.rir !== null ? String(set.rir) : '');
  }, [set.rir]);

  const targetForSet = exercise.nextTarget?.setTargets.find((t) => t.setNumber === set.setNumber);

  return (
    <div
      className={`grid grid-cols-[44px_1fr_72px_54px_44px] items-center gap-1.5 rounded-xl border px-2 py-1.5 transition-colors ${
        set.completed ? 'border-emerald-500/35 bg-emerald-500/10' : 'border-zinc-800 bg-zinc-950/80'
      }`}
    >
      <button
        type="button"
        onClick={onToggleType}
        onDoubleClick={onRemove}
        title="Tap to toggle Warmup / Working"
        className={`flex min-h-11 items-center justify-center rounded-lg text-xs font-bold cursor-pointer ${
          set.setType === 'warmup' ? 'bg-amber-500/15 text-amber-300' : 'bg-zinc-900 text-zinc-200'
        }`}
      >
        {set.setType === 'warmup' ? `W${set.setNumber}` : set.setNumber}
      </button>

      <div>
        <input
          type="text"
          inputMode="decimal"
          aria-label={`Set ${set.setNumber} weight (${unit})`}
          value={weightText}
          placeholder={
            targetForSet && targetForSet.weightKg > 0
              ? String(toDisplayWeight(targetForSet.weightKg, unit))
              : '0'
          }
          onFocus={() => onFocusField('weight')}
          onChange={(e) => {
            const raw = e.target.value;
            setWeightText(raw);
            if (raw.trim() === '') {
              lastLocalWeightKgRef.current = null;
              onUpdate({ weightKg: null });
              return;
            }
            const parsed = Number.parseFloat(raw);
            if (Number.isFinite(parsed) && parsed >= 0) {
              const canonical = fromDisplayWeight(parsed, unit);
              lastLocalWeightKgRef.current = canonical;
              onUpdate({ weightKg: canonical });
            }
          }}
          className={`min-h-11 w-full rounded-lg border bg-zinc-900 px-2 text-center font-mono text-base font-semibold text-zinc-100 focus:outline-none ${
            isWeightActive ? 'border-emerald-500 ring-1 ring-emerald-500' : 'border-zinc-800'
          }`}
        />
      </div>

      <div>
        <input
          type="text"
          inputMode="numeric"
          aria-label={`Set ${set.setNumber} reps`}
          value={repsText}
          placeholder={targetForSet ? String(targetForSet.reps) : String(exercise.repMin)}
          onFocus={() => onFocusField('reps')}
          onChange={(e) => {
            const raw = e.target.value;
            setRepsText(raw);
            if (raw.trim() === '') {
              lastLocalRepsRef.current = null;
              onUpdate({ reps: null });
              return;
            }
            const parsed = Number.parseInt(raw, 10);
            if (Number.isInteger(parsed) && parsed >= 1 && parsed <= 200) {
              lastLocalRepsRef.current = parsed;
              onUpdate({ reps: parsed });
            }
          }}
          className={`min-h-11 w-full rounded-lg border bg-zinc-900 px-2 text-center font-mono text-base font-semibold text-zinc-100 focus:outline-none ${
            isRepsActive ? 'border-emerald-500 ring-1 ring-emerald-500' : 'border-zinc-800'
          }`}
        />
      </div>

      <div>
        <input
          type="text"
          inputMode="numeric"
          aria-label={`Set ${set.setNumber} RIR`}
          value={rirText}
          placeholder="RIR"
          onChange={(e) => {
            const raw = e.target.value;
            setRirText(raw);
            if (raw.trim() === '') {
              onUpdate({ rir: null });
              return;
            }
            const parsed = Number.parseInt(raw, 10);
            if (Number.isInteger(parsed) && parsed >= 0 && parsed <= 10) {
              onUpdate({ rir: parsed });
            }
          }}
          className="min-h-11 w-full rounded-lg border border-zinc-800 bg-zinc-900 px-1 text-center font-mono text-sm text-zinc-200 placeholder:text-zinc-600 focus:border-emerald-500 focus:outline-none"
        />
      </div>

      <button
        type="button"
        aria-label={set.completed ? 'Mark set incomplete' : 'Complete set'}
        onClick={onToggleDone}
        className={`flex min-h-11 min-w-11 items-center justify-center rounded-xl border transition-colors cursor-pointer ${
          set.completed
            ? 'border-emerald-400 bg-emerald-500 text-zinc-950'
            : 'border-zinc-700 bg-zinc-900 text-zinc-400 hover:border-zinc-500 hover:text-zinc-100'
        }`}
      >
        <Check className="h-5 w-5 stroke-[2.5]" />
      </button>
    </div>
  );
}

export function ActiveWorkoutPage() {
  const navigate = useNavigate();
  const { data: user } = useMe();
  const { data: routines } = useRoutines();
  const { data: allExercises } = useExercises();
  const startSessionMutation = useStartSession();
  const syncSetsMutation = useSyncSessionSets();
  const completeSessionMutation = useCompleteSession();
  const deleteSessionMutation = useDeleteSession();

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

  const [elapsedMinutes, setElapsedMinutes] = useState(0);
  const [addExerciseOpen, setAddExerciseOpen] = useState(false);
  const [exerciseSearch, setExerciseSearch] = useState('');
  const [historyTarget, setHistoryTarget] = useState<{ id: string; name: string } | null>(null);
  const [completionResult, setCompletionResult] = useState<CompleteSessionResponse | null>(null);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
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

  const buildSetPayload = (): UpsertSetItem[] => {
    const payload: UpsertSetItem[] = [];
    for (const ex of useWorkoutDraftStore.getState().exercises) {
      for (const s of ex.sets) {
        if (!s.completed) continue;
        if (s.weightKg === null || s.reps === null || s.reps < 1) continue;
        payload.push({
          id: s.id,
          exerciseId: ex.exerciseId,
          setNumber: s.setNumber,
          setType: s.setType,
          weightKg: s.weightKg,
          reps: s.reps,
          rir: s.rir,
          completedAt: s.completedAt ?? new Date().toISOString(),
        });
      }
    }
    return payload;
  };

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
    setConfirmDiscard(false);
    try {
      await deleteSessionMutation.mutateAsync(idToDelete);
    } catch {
      // Draft is already cleared locally
    }
  };

  if (!sessionId) {
    return (
      <div className="space-y-5">
        <div>
          <h1 className="text-xl font-bold tracking-tight">Start Workout</h1>
          <p className="text-xs text-zinc-400">
            Launch a routine with pre-filled overload targets or start a blank session.
          </p>
        </div>

        <Button
          size="lg"
          className="w-full"
          onClick={async () => {
            const session = await startSessionMutation.mutateAsync({
              name: 'Quick Workout',
              isDeload: false,
            });
            useWorkoutDraftStore.getState().startQuickWorkout(session.id, session.name);
          }}
          disabled={startSessionMutation.isPending}
        >
          <Zap className="h-4 w-4" />
          Start Blank Quick Workout
        </Button>

        {routines && routines.length > 0 ? (
          <div className="space-y-2.5">
            <h2 className="text-sm font-semibold text-zinc-300">From Your Routines</h2>
            {routines.map((routine) => (
              <Card key={routine.id} className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-zinc-100">{routine.name}</p>
                  <p className="text-xs text-zinc-400">{routine.exerciseCount} exercises</p>
                </div>
                <Button
                  size="sm"
                  onClick={async () => {
                    const detail = await apiFetch<RoutineDetail>(`/routines/${routine.id}`);
                    const session = await startSessionMutation.mutateAsync({
                      routineId: detail.id,
                      name: detail.name,
                      isDeload: false,
                    });
                    useWorkoutDraftStore.getState().startFromRoutine(session.id, detail);
                  }}
                  disabled={startSessionMutation.isPending}
                >
                  <Play className="h-4 w-4" />
                  Launch
                </Button>
              </Card>
            ))}
          </div>
        ) : null}

        <PrCelebrationModal
          result={completionResult}
          unit={unit}
          onClose={() => {
            setCompletionResult(null);
            navigate('/history');
          }}
        />
      </div>
    );
  }

  const activeExercise = activeField
    ? exercises.find((ex) => ex.exerciseId === activeField.exerciseId)
    : undefined;

  const weightStepKg = activeExercise?.weightIncrementKg ?? 2.5;
  const displayStepUnit = unit === 'lb' ? 'lb' : 'kg';
  const weightStepInDisplay = unit === 'lb' ? 5 : weightStepKg;
  const weightStepCanonical =
    unit === 'lb' ? fromDisplayWeight(weightStepInDisplay, 'lb') : weightStepKg;

  const filteredCatalog = (allExercises ?? []).filter((e) =>
    exerciseSearch.trim()
      ? e.name.toLowerCase().includes(exerciseSearch.trim().toLowerCase())
      : true,
  );

  return (
    <div className="space-y-4 pb-20">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-lg font-bold tracking-tight">{sessionName}</h1>
          <div className="flex items-center gap-2 text-xs text-zinc-400">
            <span>{elapsedMinutes}m elapsed</span>
            <span>•</span>
            <span
              className={
                syncStatus === 'offline'
                  ? 'text-amber-400'
                  : syncStatus === 'synced'
                    ? 'text-emerald-400'
                    : 'text-zinc-400'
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

        <div className="flex items-center gap-1.5">
          {wakeLock.supported ? (
            <Button
              variant={wakeLock.enabled ? 'secondary' : 'outline'}
              size="sm"
              onClick={() => void wakeLock.toggle()}
              title="Keep screen awake"
            >
              {wakeLock.active ? (
                <Eye className="h-4 w-4 text-emerald-400" />
              ) : (
                <EyeOff className="h-4 w-4 text-zinc-400" />
              )}
              Awake
            </Button>
          ) : null}

          <Button
            variant={isDeload ? 'secondary' : 'outline'}
            size="sm"
            onClick={() => useWorkoutDraftStore.getState().toggleDeload()}
            className={isDeload ? 'border-amber-500/50 bg-amber-500/15 text-amber-200' : ''}
          >
            Deload
          </Button>

          <Button
            size="sm"
            onClick={() => void handleFinishWorkout()}
            disabled={completeSessionMutation.isPending}
          >
            {completeSessionMutation.isPending ? 'Saving...' : 'Finish'}
          </Button>
        </div>
      </div>

      {restRunning ? (
        <div className="sticky top-16 z-20 flex items-center justify-between gap-2 rounded-2xl border border-emerald-500/40 bg-zinc-900/95 px-3.5 py-2 shadow-lg backdrop-blur-md">
          <div className="flex items-center gap-2">
            <Clock className="h-4 w-4 text-emerald-400" />
            <span className="text-xs font-medium text-zinc-300">Rest</span>
            <span className="font-mono text-base font-bold text-emerald-300">
              {formatSecondsClock(remainingSeconds)}
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => useWorkoutDraftStore.getState().adjustRestTimer(-15)}
            >
              -15s
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => useWorkoutDraftStore.getState().adjustRestTimer(15)}
            >
              +15s
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => useWorkoutDraftStore.getState().clearRestTimer()}
            >
              <SkipForward className="h-3.5 w-3.5" />
              Skip
            </Button>
          </div>
        </div>
      ) : null}

      {actionError ? (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-200">
          {actionError}
        </div>
      ) : null}

      <div className="space-y-3.5">
        {exercises.map((ex) => (
          <Card key={ex.exerciseId} className="space-y-3 p-3.5">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-base font-bold text-zinc-50">{ex.exerciseName}</h2>
                  {targetBadge(ex.nextTarget)}
                </div>
                <p className="text-xs text-zinc-400">{formatLastSummary(ex, unit)}</p>
                {ex.nextTarget ? (
                  <p className="text-xs text-emerald-300/90">{ex.nextTarget.reason}</p>
                ) : null}
              </div>

              <div className="flex shrink-0 items-center gap-1">
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={`History for ${ex.exerciseName}`}
                  onClick={() => setHistoryTarget({ id: ex.exerciseId, name: ex.exerciseName })}
                >
                  <History className="h-4 w-4 text-zinc-300" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={`Remove ${ex.exerciseName}`}
                  onClick={() => {
                    useWorkoutDraftStore.getState().removeExercise(ex.exerciseId);
                    void syncDraftToApi();
                  }}
                >
                  <Trash2 className="h-4 w-4 text-zinc-500" />
                </Button>
              </div>
            </div>

            <div className="grid grid-cols-[44px_1fr_72px_54px_44px] gap-1.5 px-2 text-center text-[11px] font-medium text-zinc-500">
              <span>Set</span>
              <span>Weight ({unit})</span>
              <span>Reps</span>
              <span>RIR</span>
              <span>Done</span>
            </div>

            <div className="space-y-1.5">
              {ex.sets.map((s) => (
                <SetInputRow
                  key={s.id}
                  exercise={ex}
                  set={s}
                  unit={unit}
                  isWeightActive={activeField?.setId === s.id && activeField.field === 'weight'}
                  isRepsActive={activeField?.setId === s.id && activeField.field === 'reps'}
                  onFocusField={(field) =>
                    useWorkoutDraftStore.getState().setActiveField({
                      exerciseId: ex.exerciseId,
                      setId: s.id,
                      field,
                    })
                  }
                  onToggleType={() => {
                    useWorkoutDraftStore.getState().toggleSetType(ex.exerciseId, s.id);
                  }}
                  onUpdate={(patch) => {
                    useWorkoutDraftStore.getState().updateSet(ex.exerciseId, s.id, patch);
                  }}
                  onToggleDone={() => {
                    useWorkoutDraftStore.getState().toggleSetCompleted(ex.exerciseId, s.id);
                    void syncDraftToApi();
                  }}
                  onRemove={() => {
                    if (ex.sets.length > 1) {
                      useWorkoutDraftStore.getState().removeSet(ex.exerciseId, s.id);
                      void syncDraftToApi();
                    }
                  }}
                />
              ))}
            </div>

            <div className="flex items-center justify-between gap-2 pt-1">
              <Button
                variant="outline"
                size="sm"
                className="flex-1"
                onClick={() => useWorkoutDraftStore.getState().addSet(ex.exerciseId)}
              >
                <Plus className="h-4 w-4" />
                Add Set
              </Button>
              {ex.sets.length > 1 ? (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    const lastSet = ex.sets[ex.sets.length - 1];
                    if (lastSet) {
                      useWorkoutDraftStore.getState().removeSet(ex.exerciseId, lastSet.id);
                      void syncDraftToApi();
                    }
                  }}
                >
                  <Minus className="h-4 w-4" />
                  Remove Last
                </Button>
              ) : null}
            </div>
          </Card>
        ))}
      </div>

      <div className="flex gap-2">
        <Button variant="secondary" className="flex-1" onClick={() => setAddExerciseOpen(true)}>
          <Plus className="h-4 w-4" />
          Add Exercise
        </Button>

        {confirmDiscard ? (
          <Button variant="danger" onClick={() => void handleDiscardWorkout()}>
            Confirm Discard
          </Button>
        ) : (
          <Button variant="ghost" onClick={() => setConfirmDiscard(true)}>
            Discard
          </Button>
        )}
      </div>

      {activeField ? (
        <div className="fixed inset-x-0 bottom-16 z-30 border-t border-zinc-800 bg-zinc-900/95 px-3 py-2 backdrop-blur-md">
          <div className="mx-auto flex max-w-2xl items-center justify-between gap-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
              {activeField.field === 'weight' ? `Step (${displayStepUnit})` : 'Step Reps'}
            </span>
            <div className="flex flex-1 items-center justify-end gap-1.5">
              {activeField.field === 'weight' ? (
                <>
                  <Button
                    variant="secondary"
                    size="sm"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() =>
                      useWorkoutDraftStore.getState().stepActiveField(-weightStepCanonical * 2)
                    }
                  >
                    -{weightStepInDisplay * 2}
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() =>
                      useWorkoutDraftStore.getState().stepActiveField(-weightStepCanonical)
                    }
                  >
                    -{weightStepInDisplay}
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() =>
                      useWorkoutDraftStore.getState().stepActiveField(weightStepCanonical)
                    }
                  >
                    +{weightStepInDisplay}
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() =>
                      useWorkoutDraftStore.getState().stepActiveField(weightStepCanonical * 2)
                    }
                  >
                    +{weightStepInDisplay * 2}
                  </Button>
                </>
              ) : (
                <>
                  <Button
                    variant="secondary"
                    size="sm"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => useWorkoutDraftStore.getState().stepActiveField(-2)}
                  >
                    -2
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => useWorkoutDraftStore.getState().stepActiveField(-1)}
                  >
                    -1
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => useWorkoutDraftStore.getState().stepActiveField(1)}
                  >
                    +1
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => useWorkoutDraftStore.getState().stepActiveField(2)}
                  >
                    +2
                  </Button>
                </>
              )}
              <Button
                variant="ghost"
                size="sm"
                onClick={() => useWorkoutDraftStore.getState().setActiveField(null)}
              >
                Done
              </Button>
            </div>
          </div>
        </div>
      ) : null}

      <Sheet
        open={addExerciseOpen}
        onClose={() => setAddExerciseOpen(false)}
        title="Add Exercise to Workout"
        subtitle="Select a movement to log immediately."
      >
        <div className="space-y-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
            <Input
              value={exerciseSearch}
              onChange={(e) => setExerciseSearch(e.target.value)}
              placeholder="Search exercises..."
              className="pl-10"
            />
          </div>

          <div className="space-y-1.5">
            {filteredCatalog.map((ex) => (
              <button
                key={ex.id}
                type="button"
                onClick={() => {
                  useWorkoutDraftStore.getState().addExercise(ex);
                  setAddExerciseOpen(false);
                }}
                className="flex min-h-12 w-full items-center justify-between rounded-xl border border-zinc-800 bg-zinc-900/70 px-3.5 py-2 text-left hover:border-emerald-500/40 cursor-pointer"
              >
                <div>
                  <p className="text-sm font-medium text-zinc-100">{ex.name}</p>
                  <p className="text-xs text-zinc-400">
                    {formatMuscleLabel(ex.primaryMuscle)} • +
                    {formatDisplayWeight(ex.defaultIncrementKg, unit)}
                  </p>
                </div>
                <Plus className="h-4 w-4 text-emerald-400" />
              </button>
            ))}
          </div>
        </div>
      </Sheet>

      <ExerciseHistorySheet
        exerciseId={historyTarget?.id ?? null}
        exerciseName={historyTarget?.name ?? ''}
        unit={unit}
        onClose={() => setHistoryTarget(null)}
      />

      <PrCelebrationModal
        result={completionResult}
        unit={unit}
        onClose={() => {
          setCompletionResult(null);
          navigate('/history');
        }}
      />
    </div>
  );
}
