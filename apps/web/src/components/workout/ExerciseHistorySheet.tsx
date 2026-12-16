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
            <div key={n} className="h-24 animate-pulse rounded-xl bg-zinc-900" />
          ))}
        </div>
      ) : sessions && sessions.length > 0 ? (
        <div className="space-y-3">
          {sessions.map((session) => (
            <div
              key={session.sessionId}
              className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-3.5"
            >
              <div className="mb-2 flex items-center justify-between gap-2">
                <div>
                  <p className="text-sm font-semibold text-zinc-100">{session.sessionName}</p>
                  <p className="text-xs text-zinc-400">{formatShortDate(session.completedAt)}</p>
                </div>
                <div className="flex items-center gap-1.5">
                  {session.isDeload ? <Badge variant="amber">Deload</Badge> : null}
                  <Badge variant="neutral">{formatVolume(session.totalVolumeKg, unit)}</Badge>
                </div>
              </div>

              <div className="space-y-1 text-xs">
                {session.sets.map((s) => (
                  <div
                    key={s.id}
                    className="flex items-center justify-between rounded-lg bg-zinc-950 px-2.5 py-1.5 text-zinc-300"
                  >
                    <span className="text-zinc-400">
                      {s.setType === 'warmup' ? `W${s.setNumber}` : `Set ${s.setNumber}`}
                    </span>
                    <span className="font-mono font-medium text-zinc-100">
                      {formatDisplayWeight(s.weightKg, unit)} × {s.reps}
                      {s.rir !== null ? ` @ RIR ${s.rir}` : ''}
                    </span>
                    <span className="text-[11px] text-zinc-500">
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
        <p className="py-6 text-center text-sm text-zinc-400">
          No completed sessions logged for this exercise yet.
        </p>
      )}
    </Sheet>
  );
}
