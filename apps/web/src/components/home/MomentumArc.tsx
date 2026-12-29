import { ChevronRight } from 'lucide-react';
import { Link } from 'react-router-dom';

interface MomentumArcProps {
  value: number;
  maxValue: number;
  targetMin: number;
  targetMax: number;
  label: string;
  targetCaption: string;
  accentTone: 'mint' | 'blue' | 'amber';
  mutedContext: string;
  boldTakeaway: string;
  actionTo?: string;
}

const TONE_COLOR = {
  mint: 'var(--accent-mint)',
  blue: 'var(--accent-blue)',
  amber: 'var(--accent-amber)',
} as const;

export function MomentumArc({
  value,
  maxValue,
  targetMin,
  targetMax,
  label,
  targetCaption,
  accentTone,
  mutedContext,
  boldTakeaway,
  actionTo,
}: MomentumArcProps) {
  const safeMax = Math.max(1, maxValue);
  const clampedValue = Math.max(0, Math.round(value));
  const progressFrac = Math.max(0, Math.min(1, clampedValue / safeMax));
  const targetStartFrac = Math.max(0, Math.min(1, targetMin / safeMax));
  const targetEndFrac = Math.max(targetStartFrac, Math.min(1, targetMax / safeMax));

  const color = TONE_COLOR[accentTone];

  const radius = 86;
  const cx = 110;
  const cy = 108;
  const arcLength = Math.PI * radius;

  const pointAt = (frac: number) => {
    const angle = Math.PI * (1 - frac);
    return {
      x: cx + radius * Math.cos(angle),
      y: cy - radius * Math.sin(angle),
    };
  };

  const targetStart = pointAt(targetStartFrac);
  const targetEnd = pointAt(targetEndFrac);
  const currentDot = pointAt(progressFrac);
  const startAnchor = pointAt(0);
  const dashOffset = arcLength * (1 - progressFrac);

  return (
    <div className="flex flex-col items-center px-2 pt-0.5 pb-1 text-center">
      <div className="relative flex flex-col items-center">
        <svg viewBox="0 0 220 122" className="w-48 overflow-visible sm:w-56" aria-hidden="true">
          {/* Base Track */}
          <path
            d={`M ${cx - radius} ${cy} A ${radius} ${radius} 0 0 1 ${cx + radius} ${cy}`}
            fill="none"
            stroke="var(--bg-subtle)"
            strokeWidth="16"
            strokeLinecap="round"
          />

          {/* Transparent Target Range Band */}
          {targetEndFrac > targetStartFrac ? (
            <path
              d={`M ${targetStart.x} ${targetStart.y} A ${radius} ${radius} 0 0 1 ${targetEnd.x} ${targetEnd.y}`}
              fill="none"
              stroke={color}
              strokeOpacity="0.24"
              strokeWidth="16"
              strokeLinecap="round"
            />
          ) : null}

          {/* Progress Arc */}
          {clampedValue > 0 ? (
            <>
              <path
                d={`M ${cx - radius} ${cy} A ${radius} ${radius} 0 0 1 ${cx + radius} ${cy}`}
                fill="none"
                stroke={color}
                strokeWidth="16"
                strokeLinecap="round"
                strokeDasharray={arcLength}
                strokeDashoffset={dashOffset}
                style={{ transition: 'stroke-dashoffset 450ms ease' }}
              />
              <circle cx={currentDot.x} cy={currentDot.y} r="4.5" fill="var(--bg-canvas)" />
            </>
          ) : (
            <circle cx={startAnchor.x} cy={startAnchor.y} r="4" fill="var(--ink-muted)" />
          )}
        </svg>

        <div className="-mt-16 flex flex-col items-center">
          <span
            className="text-4xl font-bold leading-none tracking-tight tabular-nums sm:text-5xl"
            style={{ color }}
          >
            {clampedValue}
          </span>
          {actionTo ? (
            <Link
              to={actionTo}
              className="mt-1 inline-flex items-center gap-0.5 text-xs font-semibold transition-opacity hover:opacity-80 sm:text-sm"
              style={{ color }}
            >
              {label}
              <ChevronRight className="h-3.5 w-3.5" />
            </Link>
          ) : (
            <span className="mt-1 text-xs font-semibold sm:text-sm" style={{ color }}>
              {label}
            </span>
          )}
          <span className="mt-0.5 text-[11px] font-medium tabular-nums text-[var(--ink-muted)]">
            {targetCaption}
          </span>
        </div>
      </div>

      <p className="mt-3 max-w-md text-[14px] leading-snug text-[var(--ink-muted)] sm:text-[15px]">
        {mutedContext}{' '}
        <strong className="font-semibold text-[var(--ink-primary)]">{boldTakeaway}</strong>
      </p>
    </div>
  );
}
