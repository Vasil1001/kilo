import type { LastSessionSummary, UnitPref } from '@kilo/shared';
import { Check } from 'lucide-react';
import { toDisplayWeight } from '@/lib/utils';

export interface QuickLogSet {
  id: string;
  weightText: string;
  repsText: string;
  done: boolean;
}

interface QuickLogSetRowProps {
  index: number;
  row: QuickLogSet;
  prevSet: LastSessionSummary['sets'][number] | undefined;
  unit: UnitPref;
  onUpdateField: (field: 'weightText' | 'repsText', value: string) => void;
  onToggleDone: () => void;
}

export function QuickLogSetRow({
  index,
  row,
  prevSet,
  unit,
  onUpdateField,
  onToggleDone,
}: QuickLogSetRowProps) {
  return (
    <div
      className={`grid grid-cols-[22px_minmax(68px,1fr)_72px_54px_44px] items-center gap-1.5 rounded-2xl border px-1.5 py-1.5 transition-colors ${
        row.done
          ? 'border-emerald-500/35 bg-[var(--accent-mint-soft)]'
          : 'border-[var(--border-hairline)] bg-[var(--bg-elevated)]'
      }`}
    >
      <span className="text-center text-xs font-bold tabular-nums text-[var(--ink-muted)]">
        {index + 1}
      </span>

      <span className="truncate text-xs font-medium tabular-nums text-[var(--ink-muted)]">
        {prevSet ? `${toDisplayWeight(prevSet.weightKg, unit)} × ${prevSet.reps}` : '—'}
      </span>

      <input
        type="text"
        inputMode="decimal"
        aria-label={`Today set ${index + 1} weight (${unit})`}
        value={row.weightText}
        onChange={(e) => onUpdateField('weightText', e.target.value)}
        className="min-h-11 w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2 text-center font-mono text-base font-semibold tabular-nums text-[var(--ink-primary)] focus:border-[var(--accent-mint)] focus:outline-none"
      />

      <input
        type="text"
        inputMode="numeric"
        aria-label={`Today set ${index + 1} reps`}
        value={row.repsText}
        onChange={(e) => onUpdateField('repsText', e.target.value)}
        className="min-h-11 w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2 text-center font-mono text-base font-semibold tabular-nums text-[var(--ink-primary)] focus:border-[var(--accent-mint)] focus:outline-none"
      />

      <button
        type="button"
        aria-label={row.done ? 'Mark set incomplete' : 'Mark set done'}
        onClick={onToggleDone}
        className={`flex h-11 w-11 items-center justify-center rounded-xl border transition-colors cursor-pointer ${
          row.done
            ? 'border-[var(--accent-mint)] bg-[var(--accent-mint)] text-[#04140d]'
            : 'border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
        }`}
      >
        <Check className="h-5 w-5 stroke-[2.5]" />
      </button>
    </div>
  );
}
