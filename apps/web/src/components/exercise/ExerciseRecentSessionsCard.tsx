import type { ExerciseAnalyticsResponse, ExerciseHistorySession, UnitPref } from '@kilo/shared';
import { Badge } from '@/components/ui/badge';
import { Card, CardHeader, CardTitle } from '@/components/ui/card';
import { formatDisplayWeight, formatShortDate, formatVolume } from '@/lib/utils';

interface ExerciseRecentSessionsCardProps {
  analytics: ExerciseAnalyticsResponse | undefined;
  history: ExerciseHistorySession[] | undefined;
  unit: UnitPref;
}

export function ExerciseRecentSessionsCard({
  analytics,
  history,
  unit,
}: ExerciseRecentSessionsCardProps) {
  return (
    <>
      {analytics ? (
        <Card className="grid grid-cols-3 gap-2">
          <div className="rounded-2xl bg-[var(--bg-elevated)] px-3 py-2.5 text-center">
            <p className="text-[11px] font-medium text-[var(--ink-muted)]">Weight PR</p>
            <p className="mt-0.5 text-sm font-bold tabular-nums text-[var(--accent-amber-ink)]">
              {analytics.records.weightPr
                ? formatDisplayWeight(analytics.records.weightPr.value, unit)
                : '—'}
            </p>
          </div>
          <div className="rounded-2xl bg-[var(--bg-elevated)] px-3 py-2.5 text-center">
            <p className="text-[11px] font-medium text-[var(--ink-muted)]">Rep PR</p>
            <p className="mt-0.5 text-sm font-bold tabular-nums text-[var(--accent-blue-ink)]">
              {analytics.records.repPr
                ? `${formatDisplayWeight(analytics.records.repPr.weightKg, unit)} × ${analytics.records.repPr.reps}`
                : '—'}
            </p>
          </div>
          <div className="rounded-2xl bg-[var(--bg-elevated)] px-3 py-2.5 text-center">
            <p className="text-[11px] font-medium text-[var(--ink-muted)]">Est. 1RM</p>
            <p className="mt-0.5 text-sm font-bold tabular-nums text-[var(--accent-mint-ink)]">
              {analytics.records.e1rmPr
                ? formatDisplayWeight(analytics.records.e1rmPr.value, unit)
                : '—'}
            </p>
          </div>
        </Card>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle>Recent Sessions</CardTitle>
        </CardHeader>
        {history && history.length > 0 ? (
          <div className="space-y-2.5">
            {history.map((session) => (
              <div
                key={session.sessionId}
                className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-3.5"
              >
                <div className="mb-2 flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-[var(--ink-primary)]">
                    {session.sessionName} &bull; {formatShortDate(session.completedAt)}
                  </span>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {session.jointDiscomfort ? <Badge variant="amber">Joints rough</Badge> : null}
                    {session.isDeload ? <Badge variant="amber">Deload</Badge> : null}
                    <span className="tabular-nums text-[var(--ink-muted)]">
                      {formatVolume(session.totalVolumeKg, unit)}
                    </span>
                  </div>
                </div>
                <div className="flex flex-wrap gap-1.5 text-xs">
                  {session.sets.map((s) => (
                    <span
                      key={s.id}
                      className={`rounded-xl px-2.5 py-1 font-mono tabular-nums ${
                        s.setType === 'warmup'
                          ? 'bg-[var(--accent-amber-soft)] text-[var(--accent-amber-ink)]'
                          : 'bg-[var(--bg-surface)] text-[var(--ink-primary)]'
                      }`}
                    >
                      {s.setType === 'warmup' ? 'W: ' : ''}
                      {formatDisplayWeight(s.weightKg, unit)}×{s.reps}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="py-4 text-center text-xs text-[var(--ink-muted)]">
            No completed sessions yet.
          </p>
        )}
      </Card>
    </>
  );
}
