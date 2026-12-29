import type { ExerciseOverviewResponse } from '@kilo/shared';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowLeftRight,
  Bookmark,
  BookmarkCheck,
  ChevronDown,
  Clock,
  SkipForward,
  TrendingUp,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { EquipmentIcon } from '@/components/visuals/EquipmentIcon';
import { verdictBannerStyle } from '@/lib/barbell-plates';
import { formatMuscleLabel, formatSecondsClock } from '@/lib/utils';
import { useWorkoutDraftStore } from '@/stores/workout-draft.store';

interface ExerciseDetailHeaderProps {
  overview: ExerciseOverviewResponse;
  hasMyLifts: boolean;
  pinPending: boolean;
  pinError: string | null;
  restRunning: boolean;
  remainingSeconds: number;
  onBack: () => void;
  onOpenSwitcher: () => void;
  onOpenSwap: () => void;
  onTogglePin: () => void;
}

export function ExerciseDetailHeader({
  overview,
  hasMyLifts,
  pinPending,
  pinError,
  restRunning,
  remainingSeconds,
  onBack,
  onOpenSwitcher,
  onOpenSwap,
  onTogglePin,
}: ExerciseDetailHeaderProps) {
  const { exercise, isPinned, lastSession, nextTarget, alternatives } = overview;
  const verdict = verdictBannerStyle(nextTarget);

  return (
    <>
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-1.5">
          <Button variant="ghost" size="icon" onClick={onBack} aria-label="Go back">
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div className="min-w-0">
            <button
              type="button"
              onClick={onOpenSwitcher}
              className="group flex min-h-11 max-w-full items-center gap-1 text-left focus:outline-none cursor-pointer"
            >
              <h1 className="truncate text-lg font-bold tracking-tight text-[var(--ink-primary)] group-hover:text-[var(--accent-mint)] sm:text-xl">
                {exercise.name}
              </h1>
              <ChevronDown className="h-4 w-4 shrink-0 text-[var(--ink-muted)] transition-transform group-hover:translate-y-0.5" />
            </button>
            <div className="-mt-1 flex items-center gap-1.5 text-xs text-[var(--ink-muted)]">
              <EquipmentIcon equipment={exercise.equipment} className="h-3.5 w-3.5" />
              <span>{formatMuscleLabel(exercise.primaryMuscle)}</span>
              <span>&bull;</span>
              <span>{formatMuscleLabel(exercise.equipment)}</span>
            </div>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {alternatives.length > 0 ? (
            <Button
              variant="secondary"
              size="sm"
              onClick={onOpenSwap}
              title="Swap to a same-muscle alternative"
            >
              <ArrowLeftRight className="h-3.5 w-3.5" />
              Swap
            </Button>
          ) : null}

          <Button
            variant={isPinned ? 'primary' : 'secondary'}
            size="icon"
            aria-label={isPinned ? 'Remove from My Lifts' : 'Pin to My Lifts'}
            title={isPinned ? 'Pinned to My Lifts' : 'Pin to My Lifts'}
            disabled={!hasMyLifts || pinPending}
            onClick={onTogglePin}
          >
            {isPinned ? <BookmarkCheck className="h-4 w-4" /> : <Bookmark className="h-4 w-4" />}
          </Button>
        </div>
      </div>

      {pinError ? (
        <div className="rounded-2xl border border-rose-500/30 bg-[var(--accent-rose-soft)] p-3 text-xs text-[var(--accent-rose-ink)]">
          {pinError}
        </div>
      ) : null}

      <div
        className={`flex flex-wrap items-center gap-2 rounded-2xl border px-3.5 py-2.5 ${verdict.border}`}
      >
        <Badge variant={verdict.badge}>
          {nextTarget.action === 'INCREASE_WEIGHT' ? (
            <TrendingUp className="h-3 w-3" />
          ) : nextTarget.cues.length > 0 ? (
            <AlertTriangle className="h-3 w-3" />
          ) : null}
          {verdict.label}
        </Badge>
        {lastSession?.jointDiscomfort ? (
          <Badge variant="amber">Joints rough last time</Badge>
        ) : null}
        <p className="min-w-0 flex-1 text-xs font-medium leading-snug text-[var(--ink-primary)]">
          {nextTarget.reason}
        </p>
      </div>

      {restRunning ? (
        <div className="surface-card flex items-center justify-between gap-2 rounded-[20px] border-emerald-500/35 px-4 py-2.5">
          <div className="flex items-center gap-2">
            <Clock className="h-4 w-4 text-[var(--accent-mint)]" />
            <span className="text-xs font-medium text-[var(--ink-muted)]">Rest</span>
            <span className="font-mono text-base font-bold tabular-nums text-[var(--accent-mint)]">
              {formatSecondsClock(remainingSeconds)}
            </span>
          </div>
          <div className="flex items-center gap-1">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => useWorkoutDraftStore.getState().adjustRestTimer(-15)}
            >
              -15s
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => useWorkoutDraftStore.getState().adjustRestTimer(15)}
            >
              +15s
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => useWorkoutDraftStore.getState().clearRestTimer()}
            >
              <SkipForward className="h-3.5 w-3.5" />
              Skip
            </Button>
          </div>
        </div>
      ) : null}
    </>
  );
}
