import { cva, type VariantProps } from 'class-variance-authority';
import type { ButtonHTMLAttributes } from 'react';
import { cn } from '@/lib/utils';

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 rounded-full font-semibold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-mint)] disabled:pointer-events-none disabled:opacity-45 active:scale-[0.98] cursor-pointer select-none',
  {
    variants: {
      variant: {
        primary: 'bg-[var(--accent-mint)] text-[#04140d] hover:brightness-105',
        contrast: 'bg-[var(--contrast-bg)] text-[var(--contrast-ink)] hover:opacity-90',
        secondary:
          'bg-[var(--bg-elevated)] text-[var(--ink-primary)] border border-[var(--border-hairline)] hover:border-[var(--border-strong)]',
        outline:
          'border border-[var(--border-strong)] bg-transparent text-[var(--ink-primary)] hover:bg-[var(--bg-elevated)]',
        ghost:
          'text-[var(--ink-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--ink-primary)]',
        danger:
          'bg-[var(--accent-rose-soft)] text-[var(--accent-rose-ink)] border border-rose-500/25 hover:bg-rose-500/20',
      },
      size: {
        default: 'min-h-11 px-5 py-2 text-sm',
        sm: 'min-h-11 px-3.5 py-1.5 text-xs',
        lg: 'min-h-12 px-6 py-3 text-base',
        icon: 'min-h-11 min-w-11 p-0',
      },
    },
    defaultVariants: {
      variant: 'primary',
      size: 'default',
    },
  },
);

export interface ButtonProps
  extends ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

export function Button({ className, variant, size, type = 'button', ...props }: ButtonProps) {
  return (
    <button type={type} className={cn(buttonVariants({ variant, size }), className)} {...props} />
  );
}
