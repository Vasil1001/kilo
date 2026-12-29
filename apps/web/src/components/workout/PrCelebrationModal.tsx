import type { CompleteSessionResponse, PrType, UnitPref } from '@kilo/shared';
import { Award, CheckCircle2, Trophy } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Sheet } from '@/components/ui/sheet';
import { formatDisplayWeight, formatVolume } from '@/lib/utils';

interface PrCelebrationModalProps {
  result: CompleteSessionResponse | null;
  unit: UnitPref;
  onClose: () => void;
  actionLabel?: string;
}

function prLabel(type: PrType): string {
  switch (type) {
    case 'WEIGHT_PR':
      return 'Weight PR';
    case 'REP_PR':
      return 'Rep PR';
    case 'E1RM_PR':
      return 'Est. 1RM PR';
  }
}

export function PrCelebrationModal({
  result,
  unit,
  onClose,
  actionLabel = 'View History',
}: PrCelebrationModalProps) {
  if (!result) return null;

  const prs = result.newPersonalRecords;

  return (
    <Sheet
      open={Boolean(result)}
      onClose={onClose}
      title={prs.length > 0 ? 'Workout Complete — New PRs!' : 'Workout Complete!'}
      subtitle={result.session.name}
    >
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-3.5 text-center">
            <p className="text-xs text-[var(--ink-muted)]">Total Volume</p>
            <p className="mt-1 text-lg font-bold tabular-nums text-[var(--accent-mint)]">
              {formatVolume(result.totalVolumeKg, unit)}
            </p>
          </div>
          <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-3.5 text-center">
            <p className="text-xs text-[var(--ink-muted)]">Working Sets</p>
            <p className="mt-1 text-lg font-bold tabular-nums text-[var(--ink-primary)]">
              {result.session.workingSetsCount}
            </p>
          </div>
        </div>

        {prs.length > 0 ? (
          <div className="space-y-2">
            <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[var(--accent-amber-ink)]">
              <Trophy className="h-4 w-4 text-[var(--accent-amber)]" />
              Personal Records Awarded ({prs.length})
            </div>
            {prs.map((pr) => (
              <div
                key={pr.id}
                className="flex items-center justify-between rounded-2xl border border-amber-500/30 bg-[var(--accent-amber-soft)] px-3.5 py-2.5"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-[var(--ink-primary)]">
                    {pr.exerciseName ?? 'Exercise'}
                  </p>
                  <p className="text-xs tabular-nums text-[var(--accent-amber-ink)]">
                    {formatDisplayWeight(pr.weightKg, unit)} × {pr.reps} reps
                  </p>
                </div>
                <Badge variant="amber">
                  <Award className="h-3 w-3" />
                  {prLabel(pr.recordType)}
                </Badge>
              </div>
            ))}
          </div>
        ) : (
          <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-4 text-center">
            <CheckCircle2 className="mx-auto mb-1.5 h-6 w-6 text-[var(--accent-mint)]" />
            <p className="text-sm font-medium text-[var(--ink-primary)]">
              {result.session.isDeload
                ? 'Deload session saved — recovery locked in.'
                : 'Session saved & progression targets updated.'}
            </p>
          </div>
        )}

        <Button variant="contrast" size="lg" className="w-full" onClick={onClose}>
          {actionLabel}
        </Button>
      </div>
    </Sheet>
  );
}
