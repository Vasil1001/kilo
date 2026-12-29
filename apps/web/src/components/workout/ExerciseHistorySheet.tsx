import type { UnitPref } from '@kilo/shared';
import { Badge } from '@/components/ui/badge';
import { Sheet } from '@/components/ui/sheet';
import { useExerciseHistory } from '@/hooks/queries';
import { formatDisplayWeight, formatShortDate, formatVolume } from '@/lib/utils';

interface ExerciseHistorySheetProps {
  exerciseId: string | null;
  exerciseName: string;
  unit: UnitPref;
  onClose: () => void;
}

export function ExerciseHistorySheet({
  exerciseId,
  exerciseName,
  unit,
  onClose,
}: ExerciseHistorySheetProps) {
  const { data: sessions, isLoading } = useExerciseHistory(exerciseId, 8);

  return (
    <Sheet
      open={Boolean(exerciseId)}
      onClose={onClose}
      title={exerciseName}
      subtitle="Recent completed sessions"
    >
      {isLoading ? (
        <div className="space-y-2.5">
          {[1, 2, 3].map((n) => (
            <div key={n} className="h-24 animate-pulse rounded-2xl bg-[var(--bg-elevated)]" />
          ))}
        </div>
      ) : sessions && sessions.length > 0 ? (
        <div className="space-y-3">
          {sessions.map((session) => (
            <div
              key={session.sessionId}
              className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-3.5"
            >
              <div className="mb-2 flex items-center justify-between gap-2">
                <div>
                  <p className="text-sm font-semibold text-[var(--ink-primary)]">
                    {session.sessionName}
                  </p>
                  <p className="text-xs text-[var(--ink-muted)]">
                    {formatShortDate(session.completedAt)}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {session.jointDiscomfort ? <Badge variant="amber">Joints rough</Badge> : null}
                  {session.isDeload ? <Badge variant="amber">Deload</Badge> : null}
                  <Badge variant="neutral">{formatVolume(session.totalVolumeKg, unit)}</Badge>
                </div>
              </div>

              <div className="space-y-1 text-xs">
                {session.sets.map((s) => (
                  <div
                    key={s.id}
                    className="flex items-center justify-between rounded-xl bg-[var(--bg-surface)] px-2.5 py-1.5 text-[var(--ink-secondary)]"
                  >
                    <span className="text-[var(--ink-muted)]">
                      {s.setType === 'warmup' ? `W${s.setNumber}` : `Set ${s.setNumber}`}
                    </span>
                    <span className="font-mono font-semibold tabular-nums text-[var(--ink-primary)]">
                      {formatDisplayWeight(s.weightKg, unit)} × {s.reps}
                      {s.rir !== null ? ` @ RIR ${s.rir}` : ''}
                    </span>
                    <span className="text-[11px] tabular-nums text-[var(--ink-muted)]">
                      {s.estimated1rmKg
                        ? `e1RM ${formatDisplayWeight(s.estimated1rmKg, unit)}`
                        : '—'}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <p className="py-6 text-center text-sm text-[var(--ink-muted)]">
          No completed sessions logged for this exercise yet.
        </p>
      )}
    </Sheet>
  );
}
