import type { PinnedLiftDto, RoutineSummary, UnitPref } from '@kilo/shared';
import { Pencil, Play } from 'lucide-react';
import { Link } from 'react-router-dom';
import { PinnedLiftRow, UnpinnedRoutineLiftRow } from '@/components/home/PinnedLiftRow';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';

interface HomeSelectedRoutinePanelProps {
  routine: RoutineSummary;
  pinnedByExerciseId: Map<string, PinnedLiftDto>;
  loggedTodayIds: Set<string>;
  unit: UnitPref;
  reordering: boolean;
  launchingId: string | null;
  onLaunchRoutine: (routineId: string) => void;
  onMoveLift: (fromIndex: number, toIndex: number) => void;
}

export function HomeSelectedRoutinePanel({
  routine,
  pinnedByExerciseId,
  loggedTodayIds,
  unit,
  reordering,
  launchingId,
  onLaunchRoutine,
  onMoveLift,
}: HomeSelectedRoutinePanelProps) {
  return (
    <div className="space-y-3">
      <Card className="flex flex-wrap items-center justify-between gap-3 border-emerald-500/25 bg-[var(--accent-mint-soft)] py-3">
        <div className="min-w-0">
          <p className="text-sm font-bold text-[var(--ink-primary)]">{routine.name}</p>
          <p className="text-xs text-[var(--ink-secondary)]">
            {routine.exerciseCount} exercises
            {routine.notes ? ` • ${routine.notes}` : ''}
          </p>
        </div>
        <div className="flex items-center gap-1.5">
          <Button
            size="sm"
            onClick={() => onLaunchRoutine(routine.id)}
            disabled={launchingId !== null}
          >
            <Play className="h-3.5 w-3.5" />
            {launchingId === routine.id ? 'Starting...' : 'Start Workout'}
          </Button>
          <Link to={`/routines/${routine.id}/edit`}>
            <Button variant="secondary" size="icon" aria-label={`Edit ${routine.name}`}>
              <Pencil className="h-4 w-4" />
            </Button>
          </Link>
        </div>
      </Card>

      <ul className="space-y-2.5">
        {routine.exercises.map((ex, idx) => {
          const pinnedMatch = pinnedByExerciseId.get(ex.exerciseId);
          if (pinnedMatch) {
            return (
              <PinnedLiftRow
                key={pinnedMatch.exerciseId}
                lift={pinnedMatch}
                index={idx}
                totalCount={routine.exercises.length}
                unit={unit}
                doneToday={loggedTodayIds.has(pinnedMatch.exerciseId)}
                isReorderActive={false}
                reordering={reordering}
                onMoveLift={onMoveLift}
              />
            );
          }
          return (
            <UnpinnedRoutineLiftRow
              key={ex.id}
              exercise={ex}
              doneToday={loggedTodayIds.has(ex.exerciseId)}
            />
          );
        })}
      </ul>
    </div>
  );
}
