import type { RoutineSummary } from '@kilo/shared';
import { Pencil, Play, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';

interface HomeRoutinesListProps {
  routines: RoutineSummary[] | undefined;
  isLoading: boolean;
  launchingId: string | null;
  archiving: boolean;
  onLaunchRoutine: (routineId: string) => void;
  onArchiveRoutine: (routineId: string) => Promise<unknown>;
}

export function HomeRoutinesList({
  routines,
  isLoading,
  launchingId,
  archiving,
  onLaunchRoutine,
  onArchiveRoutine,
}: HomeRoutinesListProps) {
  const [confirmArchiveId, setConfirmArchiveId] = useState<string | null>(null);
  const [archiveError, setArchiveError] = useState<string | null>(null);

  if (isLoading) {
    return <div className="h-28 animate-pulse rounded-[24px] bg-[var(--bg-surface)]" />;
  }

  if (!routines || routines.length === 0) {
    return (
      <Card className="space-y-3 py-8 text-center">
        <p className="text-sm font-semibold text-[var(--ink-primary)]">No routines yet</p>
        <p className="text-xs text-[var(--ink-muted)]">
          Group lifts into Upper/Lower or Push/Pull routines for 1-tap session starts.
        </p>
        <Link to="/routines/new" className="inline-block">
          <Button size="sm">
            <Plus className="h-4 w-4" />
            Create Routine
          </Button>
        </Link>
      </Card>
    );
  }

  return (
    <div className="space-y-3">
      {archiveError ? (
        <div className="rounded-2xl border border-rose-500/30 bg-[var(--accent-rose-soft)] p-3 text-xs text-[var(--accent-rose-ink)]">
          {archiveError}
        </div>
      ) : null}
      {routines.map((routine) => {
        const isConfirming = confirmArchiveId === routine.id;
        return (
          <Card key={routine.id} className="space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <h3 className="truncate text-base font-semibold tracking-tight text-[var(--ink-primary)]">
                  {routine.name}
                </h3>
                {routine.notes ? (
                  <p className="mt-0.5 line-clamp-2 text-xs text-[var(--ink-muted)]">
                    {routine.notes}
                  </p>
                ) : null}
              </div>
              <Badge variant="neutral">{routine.exerciseCount} lifts</Badge>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {routine.exercises.slice(0, 4).map((ex) => (
                <span
                  key={ex.id}
                  className="rounded-full border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-2.5 py-1 text-[11px] font-medium tabular-nums text-[var(--ink-secondary)]"
                >
                  {ex.exerciseName} &bull; {ex.targetSets}×{ex.repMin}–{ex.repMax}
                </span>
              ))}
              {routine.exercises.length > 4 ? (
                <span className="rounded-full bg-[var(--bg-elevated)] px-2.5 py-1 text-[11px] text-[var(--ink-muted)]">
                  +{routine.exercises.length - 4} more
                </span>
              ) : null}
            </div>

            <div className="flex items-center gap-2 pt-1">
              <Button
                className="flex-1"
                onClick={() => onLaunchRoutine(routine.id)}
                disabled={launchingId !== null}
              >
                <Play className="h-4 w-4" />
                {launchingId === routine.id ? 'Starting...' : 'Start Routine'}
              </Button>

              <Link to={`/routines/${routine.id}/edit`}>
                <Button variant="secondary" size="icon" aria-label={`Edit ${routine.name}`}>
                  <Pencil className="h-4 w-4" />
                </Button>
              </Link>

              {isConfirming ? (
                <Button
                  variant="danger"
                  size="sm"
                  onClick={async () => {
                    setArchiveError(null);
                    try {
                      await onArchiveRoutine(routine.id);
                      setConfirmArchiveId(null);
                    } catch (err) {
                      setArchiveError(
                        err instanceof Error ? err.message : 'Unable to archive routine',
                      );
                    }
                  }}
                  disabled={archiving}
                >
                  Archive?
                </Button>
              ) : (
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={`Archive ${routine.name}`}
                  onClick={() => setConfirmArchiveId(routine.id)}
                >
                  <Trash2 className="h-4 w-4 text-[var(--ink-muted)]" />
                </Button>
              )}
            </div>
          </Card>
        );
      })}
    </div>
  );
}
