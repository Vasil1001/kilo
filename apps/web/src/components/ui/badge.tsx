import { cva, type VariantProps } from 'class-variance-authority';
import type { HTMLAttributes } from 'react';
import { cn } from '@/lib/utils';

const badgeVariants = cva(
  'inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium',
  {
    variants: {
      variant: {
        neutral: 'border-zinc-700 bg-zinc-800 text-zinc-200',
        emerald: 'border-emerald-500/30 bg-emerald-500/15 text-emerald-300',
        amber: 'border-amber-500/30 bg-amber-500/15 text-amber-300',
        sky: 'border-sky-500/30 bg-sky-500/15 text-sky-300',
        rose: 'border-rose-500/30 bg-rose-500/15 text-rose-300',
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
