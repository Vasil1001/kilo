import type { Equipment } from '@kilo/shared';
import { cn } from '@/lib/utils';

export function EquipmentIcon({
  equipment,
  className,
}: {
  equipment: Equipment;
  className?: string;
}) {
  const cls = cn('h-4 w-4 shrink-0', className);

  switch (equipment) {
    case 'barbell':
    case 'ez_bar':
      return (
        <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={cls}>
          <path
            d="M6 7v10M18 7v10M3 9v6M21 9v6"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
          />
          {equipment === 'ez_bar' ? (
            <path
              d="M6 12l3-2 3 4 3-4 3 2"
              stroke="currentColor"
              strokeWidth="1.9"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          ) : (
            <path d="M6 12h12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          )}
        </svg>
      );
    case 'dumbbell':
      return (
        <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={cls}>
          <rect
            x="4"
            y="8"
            width="3.5"
            height="8"
            rx="1.2"
            stroke="currentColor"
            strokeWidth="1.8"
          />
          <rect
            x="16.5"
            y="8"
            width="3.5"
            height="8"
            rx="1.2"
            stroke="currentColor"
            strokeWidth="1.8"
          />
          <path d="M7.5 12h9" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case 'cable':
      return (
        <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={cls}>
          <circle cx="12" cy="5.5" r="2.2" stroke="currentColor" strokeWidth="1.8" />
          <path
            d="M12 7.7V16M8 18.5h8M12 16l-3 2.5M12 16l3 2.5"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'machine':
    case 'smith_machine':
      return (
        <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={cls}>
          <rect x="5" y="4" width="14" height="16" rx="3" stroke="currentColor" strokeWidth="1.8" />
          <path
            d="M9 8.5h6M9 12h6M9 15.5h4"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
        </svg>
      );
    case 'kettlebell':
      return (
        <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={cls}>
          <path
            d="M9 9V7a3 3 0 0 1 6 0v2"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
          <path
            d="M7 11.5a5 5 0 0 1 10 0c0 3.2-1.8 7-5 7s-5-3.8-5-7Z"
            stroke="currentColor"
            strokeWidth="1.8"
          />
        </svg>
      );
    case 'band':
      return (
        <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={cls}>
          <ellipse
            cx="12"
            cy="12"
            rx="7"
            ry="4"
            transform="rotate(-25 12 12)"
            stroke="currentColor"
            strokeWidth="1.8"
          />
        </svg>
      );
    case 'bodyweight':
      return (
        <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={cls}>
          <circle cx="12" cy="5.5" r="2" stroke="currentColor" strokeWidth="1.8" />
          <path
            d="M5 9.5h14M12 9.5v6m0 0-3 4.5m3-4.5 3 4.5"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
  }
}
