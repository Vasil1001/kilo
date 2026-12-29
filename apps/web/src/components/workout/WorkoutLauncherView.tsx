import type { CompleteSessionResponse, RoutineSummary, UnitPref } from '@kilo/shared';
import { Play, Zap } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { PrCelebrationModal } from '@/components/workout/PrCelebrationModal';

interface WorkoutLauncherViewProps {
  routines: RoutineSummary[] | undefined;
  isStarting: boolean;
  error: string | null;
  completionResult: CompleteSessionResponse | null;
  unit: UnitPref;
  onStartQuickWorkout: () => void;
  onLaunchRoutine: (routineId: string) => void;
  onClosePrModal: () => void;
}

export function WorkoutLauncherView({
  routines,
  isStarting,
  error,
  completionResult,
  unit,
  onStartQuickWorkout,
  onLaunchRoutine,
  onClosePrModal,
}: WorkoutLauncherViewProps) {
  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Start Workout</h1>
        <p className="mt-0.5 text-xs text-[var(--ink-muted)]">
          Launch a routine with pre-filled overload targets or start a blank session.
        </p>
      </div>

      {error ? (
        <div className="rounded-2xl border border-rose-500/30 bg-[var(--accent-rose-soft)] p-3 text-xs text-[var(--accent-rose-ink)]">
          {error}
        </div>
      ) : null}

      <Button
        variant="contrast"
        size="lg"
        className="w-full"
        onClick={onStartQuickWorkout}
        disabled={isStarting}
      >
        <Zap className="h-4 w-4 text-[var(--accent-mint)]" />
        Start Blank Quick Workout
      </Button>

      {routines && routines.length > 0 ? (
        <div className="space-y-2.5">
          <h2 className="text-sm font-semibold text-[var(--ink-secondary)]">From Your Routines</h2>
          {routines.map((routine) => (
            <Card key={routine.id} className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-[var(--ink-primary)]">
                  {routine.name}
                </p>
                <p className="text-xs text-[var(--ink-muted)]">{routine.exerciseCount} exercises</p>
              </div>
              <Button size="sm" onClick={() => onLaunchRoutine(routine.id)} disabled={isStarting}>
                <Play className="h-4 w-4" />
                Launch
              </Button>
            </Card>
          ))}
        </div>
      ) : null}

      <PrCelebrationModal result={completionResult} unit={unit} onClose={onClosePrModal} />
    </div>
  );
}
