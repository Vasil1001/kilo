import { Calendar, ChevronRight, Trash2, Trophy } from 'lucide-react';
import { useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Sheet } from '@/components/ui/sheet';
import { useDeleteSession, useMe, useSessionDetail, useSessions } from '@/hooks/queries';
import { formatDisplayWeight, formatShortDate, formatVolume } from '@/lib/utils';

export function HistoryPage() {
  const { data: user } = useMe();
  const unit = user?.unitPref ?? 'kg';
  const [selectedSessionId, setSelectedSessionId] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const { data, isLoading } = useSessions({ limit: 30, offset: 0, status: 'completed' });
  const { data: detail, isLoading: detailLoading } = useSessionDetail(selectedSessionId);
  const deleteMutation = useDeleteSession();

  const sessions = data?.data ?? [];

  const groupedSets = (detail?.sets ?? []).reduce<
    Array<{ exerciseId: string; exerciseName: string; sets: NonNullable<typeof detail>['sets'] }>
  >((acc, s) => {
    let group = acc.find((g) => g.exerciseId === s.exerciseId);
    if (!group) {
      group = { exerciseId: s.exerciseId, exerciseName: s.exerciseName, sets: [] };
      acc.push(group);
    }
    group.sets?.push(s);
    return acc;
  }, []);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold tracking-tight">Workout History</h1>
        <p className="text-xs text-zinc-400">
          Tap any session to inspect sets, PRs, or delete to recompute records.
        </p>
      </div>

      {isLoading ? (
        <div className="space-y-2.5">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-20 animate-pulse rounded-2xl bg-zinc-900/70" />
          ))}
        </div>
      ) : sessions.length > 0 ? (
        <div className="space-y-2.5">
          {sessions.map((session) => (
            <button
              key={session.id}
              type="button"
              onClick={() => {
                setConfirmDelete(false);
                setSelectedSessionId(session.id);
              }}
              className="block w-full text-left cursor-pointer"
            >
              <Card className="flex items-center justify-between gap-3 transition-colors hover:border-zinc-700">
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="truncate text-sm font-semibold text-zinc-100">
                      {session.name}
                    </span>
                    {session.isDeload ? <Badge variant="amber">Deload</Badge> : null}
                    {session.prCount && session.prCount > 0 ? (
                      <Badge variant="emerald">
                        <Trophy className="h-3 w-3" />
                        {session.prCount} PR{session.prCount > 1 ? 's' : ''}
                      </Badge>
                    ) : null}
                  </div>
                  <div className="flex items-center gap-2 text-xs text-zinc-400">
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="h-3 w-3" />
                      {formatShortDate(session.completedAt ?? session.startedAt)}
                    </span>
                    <span>•</span>
                    <span>{session.workingSetsCount} sets</span>
                    <span>•</span>
                    <span>{formatVolume(session.totalVolumeKg, unit)}</span>
                  </div>
                </div>
                <ChevronRight className="h-4 w-4 shrink-0 text-zinc-500" />
              </Card>
            </button>
          ))}
        </div>
      ) : (
        <Card className="py-10 text-center">
          <p className="text-sm font-medium text-zinc-300">No completed workouts yet</p>
          <p className="mt-1 text-xs text-zinc-500">
            Finish a workout to see your session log and PR badges here.
          </p>
        </Card>
      )}

      <Sheet
        open={Boolean(selectedSessionId)}
        onClose={() => {
          setSelectedSessionId(null);
          setConfirmDelete(false);
        }}
        title={detail?.name ?? 'Workout Session'}
        subtitle={
          detail?.completedAt
            ? `Completed ${new Date(detail.completedAt).toLocaleString()}`
            : undefined
        }
      >
        {detailLoading || !detail ? (
          <div className="h-40 animate-pulse rounded-xl bg-zinc-900" />
        ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="rounded-xl border border-zinc-800 bg-zinc-900 p-2.5">
                <p className="text-[11px] text-zinc-400">Volume</p>
                <p className="mt-0.5 text-sm font-bold text-emerald-400">
                  {formatVolume(detail.totalVolumeKg, unit)}
                </p>
              </div>
              <div className="rounded-xl border border-zinc-800 bg-zinc-900 p-2.5">
                <p className="text-[11px] text-zinc-400">Working Sets</p>
                <p className="mt-0.5 text-sm font-bold">{detail.workingSetsCount}</p>
              </div>
              <div className="rounded-xl border border-zinc-800 bg-zinc-900 p-2.5">
                <p className="text-[11px] text-zinc-400">PRs</p>
                <p className="mt-0.5 text-sm font-bold text-amber-300">
                  {detail.personalRecords?.length ?? 0}
                </p>
              </div>
            </div>

            {detail.notes ? (
              <p className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-3 text-xs text-zinc-300">
                {detail.notes}
              </p>
            ) : null}

            <div className="space-y-3">
              {groupedSets.map((group) => (
                <div
                  key={group.exerciseId}
                  className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-3"
                >
                  <p className="mb-2 text-sm font-semibold text-zinc-100">{group.exerciseName}</p>
                  <div className="space-y-1 text-xs">
                    {group.sets?.map((s) => (
                      <div
                        key={s.id}
                        className="flex items-center justify-between rounded-lg bg-zinc-950 px-2.5 py-1.5"
                      >
                        <span className="text-zinc-400">
                          {s.setType === 'warmup' ? `W${s.setNumber}` : `Set ${s.setNumber}`}
                        </span>
                        <span className="font-mono font-medium text-zinc-100">
                          {formatDisplayWeight(s.weightKg, unit)} × {s.reps}
                          {s.rir !== null ? ` @ RIR ${s.rir}` : ''}
                        </span>
                        <span className="text-zinc-500">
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

            <div className="pt-2">
              {confirmDelete ? (
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    className="flex-1"
                    onClick={() => setConfirmDelete(false)}
                  >
                    Cancel
                  </Button>
                  <Button
                    variant="danger"
                    className="flex-1"
                    onClick={async () => {
                      await deleteMutation.mutateAsync(detail.id);
                      setSelectedSessionId(null);
                      setConfirmDelete(false);
                    }}
                    disabled={deleteMutation.isPending}
                  >
                    {deleteMutation.isPending ? 'Deleting...' : 'Confirm Delete'}
                  </Button>
                </div>
              ) : (
                <Button variant="danger" className="w-full" onClick={() => setConfirmDelete(true)}>
                  <Trash2 className="h-4 w-4" />
                  Delete Session (Recomputes PRs)
                </Button>
              )}
            </div>
          </div>
        )}
      </Sheet>
    </div>
  );
}
