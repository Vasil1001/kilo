import type { UnitPref } from '@kilo/shared';
import {
  AlertTriangle,
  ArrowDown,
  ArrowLeftRight,
  ArrowUp,
  Copy,
  History,
  Minus,
  Plus,
  Trash2,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { WorkoutSetRow } from '@/components/workout/WorkoutSetRow';
import { WorkoutTargetBadge } from '@/components/workout/WorkoutTargetBadge';
import { formatDraftExerciseTonnage, formatDraftLastSummary } from '@/stores/workout-draft.helpers';
import {
  type ActiveFieldRef,
  type DraftExercise,
  useWorkoutDraftStore,
} from '@/stores/workout-draft.store';

interface WorkoutExerciseCardProps {
  exercise: DraftExercise;
  index: number;
  totalExercises: number;
  unit: UnitPref;
  showRir: boolean;
  activeField: ActiveFieldRef | null;
  onSyncDraft: () => void;
  onOpenSwap: () => void;
  onOpenHistory: () => void;
}

export function WorkoutExerciseCard({
  exercise: ex,
  index: idx,
  totalExercises,
  unit,
  showRir,
  activeField,
  onSyncDraft,
  onOpenSwap,
  onOpenHistory,
}: WorkoutExerciseCardProps) {
  const tonnage = formatDraftExerciseTonnage(ex, unit);

  return (
    <Card className="space-y-3 p-4">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-base font-bold text-[var(--ink-primary)]">{ex.exerciseName}</h2>
            <WorkoutTargetBadge target={ex.nextTarget} />
          </div>
          {tonnage ? (
            <p className="text-xs tabular-nums text-[var(--ink-muted)]">
              <span>{tonnage.volumeLabel}</span>
              {tonnage.deltaPct !== null ? (
                <span
                  className={
                    tonnage.deltaPct >= 0
                      ? 'ml-1.5 font-semibold text-[var(--accent-mint-ink)]'
                      : 'ml-1.5 text-[var(--ink-muted)]'
                  }
                >
                  {tonnage.deltaPct >= 0 ? '↑' : '↓'} {Math.abs(tonnage.deltaPct)}% vs last
                </span>
              ) : null}
            </p>
          ) : (
            <p className="text-xs tabular-nums text-[var(--ink-muted)]">
              {formatDraftLastSummary(ex, unit)}
            </p>
          )}
          {ex.nextTarget ? (
            <p className="text-xs text-[var(--accent-mint-ink)]">{ex.nextTarget.reason}</p>
          ) : null}
        </div>

        <div className="flex shrink-0 items-center gap-0.5">
          {totalExercises > 1 ? (
            <>
              <Button
                variant="ghost"
                size="icon"
                aria-label={`Move ${ex.exerciseName} up`}
                disabled={idx === 0}
                onClick={() => useWorkoutDraftStore.getState().moveExercise(idx, idx - 1)}
              >
                <ArrowUp className="h-4 w-4" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                aria-label={`Move ${ex.exerciseName} down`}
                disabled={idx === totalExercises - 1}
                onClick={() => useWorkoutDraftStore.getState().moveExercise(idx, idx + 1)}
              >
                <ArrowDown className="h-4 w-4" />
              </Button>
            </>
          ) : null}
          <Button
            variant="ghost"
            size="icon"
            aria-label={`Swap ${ex.exerciseName}`}
            onClick={onOpenSwap}
          >
            <ArrowLeftRight className="h-4 w-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            aria-label={`History for ${ex.exerciseName}`}
            onClick={onOpenHistory}
          >
            <History className="h-4 w-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            aria-label={`Remove ${ex.exerciseName}`}
            onClick={() => {
              useWorkoutDraftStore.getState().removeExercise(ex.exerciseId);
              onSyncDraft();
            }}
          >
            <Trash2 className="h-4 w-4 text-[var(--ink-muted)]" />
          </Button>
        </div>
      </div>

      {/* Quick action chips per exercise */}
      <div className="flex flex-wrap items-center gap-1.5">
        {ex.lastSession && ex.lastSession.sets.length > 0 ? (
          <button
            type="button"
            onClick={() => useWorkoutDraftStore.getState().applySameAsLast(ex.exerciseId)}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3.5 text-xs font-semibold text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] cursor-pointer"
          >
            <Copy className="h-3.5 w-3.5" />
            Same as Last
          </button>
        ) : null}

        <button
          type="button"
          onClick={() => {
            useWorkoutDraftStore.getState().toggleExerciseJointDiscomfort(ex.exerciseId);
            onSyncDraft();
          }}
          className={`inline-flex min-h-11 items-center gap-1.5 rounded-full border px-3.5 text-xs font-semibold transition-colors cursor-pointer ${
            ex.jointDiscomfort
              ? 'border-amber-500/40 bg-[var(--accent-amber-soft)] text-[var(--accent-amber-ink)]'
              : 'border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
          }`}
        >
          <AlertTriangle className="h-3.5 w-3.5" />
          Joints felt rough
        </button>
      </div>

      <div
        className={`grid gap-1.5 px-2 text-center text-[11px] font-semibold text-[var(--ink-muted)] ${
          showRir
            ? 'grid-cols-[34px_minmax(48px,0.8fr)_1fr_52px_42px_44px]'
            : 'grid-cols-[34px_minmax(56px,0.85fr)_1fr_58px_44px]'
        }`}
      >
        <span>Set</span>
        <span>Prev</span>
        <span>Weight ({unit})</span>
        <span>Reps</span>
        {showRir ? <span>RIR</span> : null}
        <span>Done</span>
      </div>

      <div className="space-y-1.5">
        {ex.sets.map((s) => (
          <WorkoutSetRow
            key={s.id}
            exercise={ex}
            set={s}
            unit={unit}
            showRir={showRir}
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
              onSyncDraft();
            }}
            onRemove={() => {
              if (ex.sets.length > 1) {
                useWorkoutDraftStore.getState().removeSet(ex.exerciseId, s.id);
                onSyncDraft();
              }
            }}
          />
        ))}
      </div>

      <div className="flex items-center justify-between gap-2 pt-1">
        <Button
          variant="secondary"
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
                onSyncDraft();
              }
            }}
          >
            <Minus className="h-4 w-4" />
            Remove Last
          </Button>
        ) : null}
      </div>
    </Card>
  );
}
