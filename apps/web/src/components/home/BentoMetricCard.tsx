import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

interface BentoMetricCardProps {
  title: string;
  value: string | number;
  subtitle: string;
  icon: ReactNode;
  fillPercent: number;
  tone: 'blue' | 'mint' | 'amber';
  className?: string;
}

const BAR_COLOR = {
  blue: 'var(--accent-blue)',
  mint: 'var(--accent-mint)',
  amber: 'var(--accent-amber)',
} as const;

export function BentoMetricCard({
  title,
  value,
  subtitle,
  icon,
  fillPercent,
  tone,
  className,
}: BentoMetricCardProps) {
  const clamped = Math.max(8, Math.min(100, Math.round(fillPercent)));

  return (
    <div
      className={cn(
        'surface-card flex items-stretch justify-between gap-3 rounded-[24px] p-4',
        className,
      )}
    >
      <div className="flex min-w-0 flex-col justify-between">
        <div>
          <p className="text-xs font-medium text-[var(--ink-muted)]">{title}</p>
          <div className="mt-2 text-[var(--ink-secondary)]">{icon}</div>
        </div>
        <div className="mt-4">
          <p className="text-3xl font-bold leading-none tracking-tight tabular-nums text-[var(--ink-primary)]">
            {value}
          </p>
          <p className="mt-1.5 truncate text-[11px] font-medium text-[var(--ink-muted)]">
            {subtitle}
          </p>
        </div>
      </div>

      <div
        className="flex w-3 shrink-0 items-end overflow-hidden rounded-full bg-[var(--bg-subtle)]"
        aria-hidden="true"
      >
        <div
          className="w-full rounded-full transition-all duration-500"
          style={{ height: `${clamped}%`, backgroundColor: BAR_COLOR[tone] }}
        />
      </div>
    </div>
  );
}
