import { cva, type VariantProps } from 'class-variance-authority';
import type { HTMLAttributes } from 'react';
import { cn } from '@/lib/utils';

const badgeVariants = cva(
  'inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold tracking-tight tabular-nums',
  {
    variants: {
      variant: {
        neutral:
          'border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-[var(--ink-secondary)]',
        emerald: 'border-emerald-500/25 bg-[var(--accent-mint-soft)] text-[var(--accent-mint-ink)]',
        amber: 'border-amber-500/25 bg-[var(--accent-amber-soft)] text-[var(--accent-amber-ink)]',
        sky: 'border-blue-500/25 bg-[var(--accent-blue-soft)] text-[var(--accent-blue-ink)]',
        rose: 'border-rose-500/25 bg-[var(--accent-rose-soft)] text-[var(--accent-rose-ink)]',
      },
    },
    defaultVariants: {
      variant: 'neutral',
    },
  },
);

export interface BadgeProps
  extends HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}
