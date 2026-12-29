import type { UnitPref } from '@kilo/shared';
import { Clock, SkipForward } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { formatSecondsClock, fromDisplayWeight } from '@/lib/utils';
import { type ActiveFieldRef, useWorkoutDraftStore } from '@/stores/workout-draft.store';

interface WorkoutRestTimerBarProps {
  remainingSeconds: number;
}

export function WorkoutRestTimerBar({ remainingSeconds }: WorkoutRestTimerBarProps) {
  return (
    <div className="surface-card sticky top-16 z-20 flex items-center justify-between gap-2 rounded-[20px] border-emerald-500/35 px-3.5 py-2 shadow-lg backdrop-blur-xl">
      <div className="flex items-center gap-2">
        <Clock className="h-4 w-4 text-[var(--accent-mint)]" />
        <span className="text-xs font-medium text-[var(--ink-muted)]">Rest</span>
        <span className="font-mono text-base font-bold tabular-nums text-[var(--accent-mint)]">
          {formatSecondsClock(remainingSeconds)}
        </span>
      </div>
      <div className="flex items-center gap-1">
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
          variant="secondary"
          size="sm"
          onClick={() => useWorkoutDraftStore.getState().clearRestTimer()}
        >
          <SkipForward className="h-3.5 w-3.5" />
          Skip
        </Button>
      </div>
    </div>
  );
}

interface WorkoutStepperBarProps {
  activeField: ActiveFieldRef;
  weightIncrementKg: number;
  unit: UnitPref;
}

export function WorkoutStepperBar({
  activeField,
  weightIncrementKg,
  unit,
}: WorkoutStepperBarProps) {
  const displayStepUnit = unit === 'lb' ? 'lb' : 'kg';
  const weightStepInDisplay = unit === 'lb' ? 5 : weightIncrementKg;
  const weightStepCanonical =
    unit === 'lb' ? fromDisplayWeight(weightStepInDisplay, 'lb') : weightIncrementKg;

  return (
    <div className="fixed inset-x-0 bottom-16 z-30 border-t border-[var(--border-hairline)] bg-[var(--bg-glass)] px-3 py-2 backdrop-blur-xl">
      <div className="mx-auto flex max-w-2xl items-center justify-between gap-2">
        <span className="hidden text-xs font-semibold uppercase tracking-wider text-[var(--ink-muted)] sm:inline">
          {activeField.field === 'weight' ? `Step (${displayStepUnit})` : 'Step Reps'}
        </span>
        <div className="flex flex-1 items-center justify-between gap-1.5 sm:justify-end">
          {activeField.field === 'weight' ? (
            <>
              <Button
                variant="secondary"
                size="sm"
                className="px-2.5 tabular-nums sm:px-3.5"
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
                className="px-2.5 tabular-nums sm:px-3.5"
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
                className="px-2.5 tabular-nums sm:px-3.5"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => useWorkoutDraftStore.getState().stepActiveField(weightStepCanonical)}
              >
                +{weightStepInDisplay}
              </Button>
              <Button
                variant="secondary"
                size="sm"
                className="px-2.5 tabular-nums sm:px-3.5"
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
                className="px-2.5 tabular-nums sm:px-3.5"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => useWorkoutDraftStore.getState().stepActiveField(-2)}
              >
                -2
              </Button>
              <Button
                variant="secondary"
                size="sm"
                className="px-2.5 tabular-nums sm:px-3.5"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => useWorkoutDraftStore.getState().stepActiveField(-1)}
              >
                -1
              </Button>
              <Button
                variant="secondary"
                size="sm"
                className="px-2.5 tabular-nums sm:px-3.5"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => useWorkoutDraftStore.getState().stepActiveField(1)}
              >
                +1
              </Button>
              <Button
                variant="secondary"
                size="sm"
                className="px-2.5 tabular-nums sm:px-3.5"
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
            className="px-2.5 sm:px-3.5"
            onClick={() => useWorkoutDraftStore.getState().setActiveField(null)}
          >
            Done
          </Button>
        </div>
      </div>
    </div>
  );
}
