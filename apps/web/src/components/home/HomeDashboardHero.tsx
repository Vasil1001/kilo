import type {
  AnalyticsSummaryResponse,
  PinnedLiftDto,
  UnitPref,
  WorkoutSessionDto,
} from '@kilo/shared';
import {
  AlertTriangle,
  ChevronDown,
  Dumbbell,
  Flame,
  MoreHorizontal,
  Play,
  Plus,
  SlidersHorizontal,
} from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { BentoMetricCard } from '@/components/home/BentoMetricCard';
import { MomentumArc } from '@/components/home/MomentumArc';
import { WeekCalendarStrip } from '@/components/home/WeekCalendarStrip';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';

export interface HeroCoachingData {
  accentTone: 'mint' | 'amber' | 'blue';
  mutedContext: string;
  boldTakeaway: string;
  actionTo: string;
  quickPickName: string;
}

export interface WeeklySetMetrics {
  currentWeekSets: number;
  avgWeeklySets: number;
  targetMin: number;
  targetMax: number;
  maxValue: number;
}

interface HomeDashboardHeroProps {
  activeSessionId: string | null;
  activeSessionName: string;
  onResumeWorkout: () => void;
  onQuickWorkout: () => void;
  launchingBusy: boolean;
  onOpenSwitcher: () => void;
  onOpenEditMyLifts: () => void;
  heroCoaching: HeroCoachingData;
  weeklySetMetrics: WeeklySetMetrics;
  targetCaption: string;
  completedSessions: WorkoutSessionDto[];
  unit: UnitPref;
  summary: AnalyticsSummaryResponse | undefined;
  liftsCount: number;
  readyToBumpLifts: PinnedLiftDto[];
  loggedTodayCount: number;
  launchError: string | null;
}

export function HomeDashboardHero({
  activeSessionId,
  activeSessionName,
  onResumeWorkout,
  onQuickWorkout,
  launchingBusy,
  onOpenSwitcher,
  onOpenEditMyLifts,
  heroCoaching,
  weeklySetMetrics,
  targetCaption,
  completedSessions,
  unit,
  summary,
  liftsCount,
  readyToBumpLifts,
  loggedTodayCount,
  launchError,
}: HomeDashboardHeroProps) {
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <>
      <div className="relative flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-1.5">
          <span className="inline-flex min-h-11 shrink-0 items-center rounded-full border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3.5 text-xs font-semibold text-[var(--ink-primary)] sm:text-sm">
            Today
          </span>

          <button
            type="button"
            onClick={onOpenSwitcher}
            className="inline-flex min-h-11 min-w-0 max-w-[190px] items-center gap-1.5 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 text-xs font-semibold text-[var(--ink-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)] sm:max-w-[240px] cursor-pointer"
          >
            <span className="truncate">{heroCoaching.quickPickName}</span>
            <ChevronDown className="h-3.5 w-3.5 shrink-0 text-[var(--ink-muted)]" />
          </button>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            aria-label="Home options"
            onClick={() => setMenuOpen((o) => !o)}
            className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ink-secondary)] transition-colors hover:text-[var(--ink-primary)] cursor-pointer"
          >
            <MoreHorizontal className="h-5 w-5" />
          </button>

          <button
            type="button"
            aria-label="Start Quick Workout"
            onClick={onQuickWorkout}
            disabled={launchingBusy}
            className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-[var(--accent-mint)] text-[#04140d] shadow-md transition-transform active:scale-95 disabled:opacity-50 cursor-pointer"
          >
            <Plus className="h-5 w-5 stroke-[2.5]" />
          </button>
        </div>

        {menuOpen ? (
          <>
            <button
              type="button"
              aria-label="Close menu"
              onClick={() => setMenuOpen(false)}
              className="fixed inset-0 z-10 cursor-default"
            />
            <div className="surface-card absolute right-0 top-13 z-20 w-52 rounded-2xl p-1.5 shadow-xl">
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onOpenEditMyLifts();
                }}
                className="flex min-h-11 w-full items-center gap-2.5 rounded-xl px-3 text-left text-xs font-semibold text-[var(--ink-primary)] hover:bg-[var(--bg-elevated)] cursor-pointer"
              >
                <SlidersHorizontal className="h-4 w-4 text-[var(--accent-mint)]" />
                Edit My Lifts
              </button>
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onOpenSwitcher();
                }}
                className="flex min-h-11 w-full items-center gap-2.5 rounded-xl px-3 text-left text-xs font-semibold text-[var(--ink-primary)] hover:bg-[var(--bg-elevated)] cursor-pointer"
              >
                <Dumbbell className="h-4 w-4 text-[var(--accent-mint)]" />
                Pick Any Lift
              </button>
              <Link
                to="/routines/new"
                onClick={() => setMenuOpen(false)}
                className="flex min-h-11 w-full items-center gap-2.5 rounded-xl px-3 text-xs font-semibold text-[var(--ink-primary)] hover:bg-[var(--bg-elevated)]"
              >
                <Plus className="h-4 w-4 text-[var(--accent-blue)]" />
                Create Routine
              </Link>
            </div>
          </>
        ) : null}
      </div>

      {activeSessionId ? (
        <Card className="border-emerald-500/35 bg-[var(--accent-mint-soft)]">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--accent-mint-ink)]">
                Workout In Progress
              </p>
              <p className="text-base font-bold text-[var(--ink-primary)]">
                {activeSessionName || 'Active Session'}
              </p>
            </div>
            <Button size="sm" onClick={onResumeWorkout}>
              <Play className="h-4 w-4" />
              Resume
            </Button>
          </div>
        </Card>
      ) : null}

      <MomentumArc
        value={weeklySetMetrics.currentWeekSets}
        maxValue={weeklySetMetrics.maxValue}
        targetMin={weeklySetMetrics.targetMin}
        targetMax={weeklySetMetrics.targetMax}
        label="Sets this week"
        targetCaption={targetCaption}
        accentTone={heroCoaching.accentTone}
        mutedContext={heroCoaching.mutedContext}
        boldTakeaway={heroCoaching.boldTakeaway}
        actionTo={heroCoaching.actionTo}
      />

      <WeekCalendarStrip sessions={completedSessions} unit={unit} />

      <div className="grid grid-cols-2 gap-3">
        <Link to="/analytics" className="block">
          <BentoMetricCard
            title="Sessions (7d)"
            value={summary?.sessionsLast7Days ?? 0}
            subtitle={
              summary?.totalCompletedSessions
                ? `${summary.totalCompletedSessions} total logged`
                : 'Last 7 days'
            }
            icon={<Flame className="h-4 w-4 text-[var(--accent-blue)]" />}
            fillPercent={Math.min(100, ((summary?.sessionsLast7Days ?? 0) / 4) * 100)}
            tone="blue"
            className="h-full transition-colors hover:border-[var(--border-strong)]"
          />
        </Link>
        <Link
          to={readyToBumpLifts[0] ? `/exercises/${readyToBumpLifts[0].exerciseId}` : '/history'}
          className="block"
        >
          <BentoMetricCard
            title={readyToBumpLifts.length > 0 ? 'Ready to bump' : 'Week streak'}
            value={
              readyToBumpLifts.length > 0
                ? readyToBumpLifts.length
                : `${summary?.continuousTrainingWeeksWithoutDeload ?? 0}w`
            }
            subtitle={
              readyToBumpLifts.length > 0
                ? `${readyToBumpLifts[0]?.exerciseName ?? 'Targets ready'}`
                : `${loggedTodayCount} lifts done today`
            }
            icon={<Dumbbell className="h-4 w-4 text-[var(--accent-mint)]" />}
            fillPercent={
              readyToBumpLifts.length > 0
                ? Math.min(100, (readyToBumpLifts.length / Math.max(1, liftsCount)) * 100 + 35)
                : Math.min(100, ((summary?.continuousTrainingWeeksWithoutDeload ?? 0) / 8) * 100)
            }
            tone="mint"
            className="h-full transition-colors hover:border-[var(--border-strong)]"
          />
        </Link>
      </div>

      {summary?.systemicDeloadSuggested && summary.deloadRecommendation ? (
        <Card className="border-amber-500/30 bg-[var(--accent-amber-soft)]">
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[var(--accent-amber)]" />
            <div className="space-y-0.5">
              <p className="text-sm font-semibold text-[var(--ink-primary)]">Deload Suggested</p>
              <p className="text-xs leading-relaxed text-[var(--ink-secondary)]">
                {summary.deloadRecommendation}
              </p>
            </div>
          </div>
        </Card>
      ) : null}

      {launchError ? (
        <div className="rounded-2xl border border-rose-500/30 bg-[var(--accent-rose-soft)] p-3 text-xs text-[var(--accent-rose-ink)]">
          {launchError}
        </div>
      ) : null}
    </>
  );
}
