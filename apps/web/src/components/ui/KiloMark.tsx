import { cn } from '@/lib/utils';

export function KiloMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      className={cn('h-7 w-7 shrink-0', className)}
    >
      <rect x="2" y="2" width="28" height="28" rx="9" fill="var(--contrast-bg)" />
      <path
        d="M11 9.5V22.5M11 16L19.5 9.5M14.5 13.5L20.5 22.5"
        stroke="var(--contrast-ink)"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="22.5" cy="9.5" r="2" fill="var(--accent-mint)" />
    </svg>
  );
}
