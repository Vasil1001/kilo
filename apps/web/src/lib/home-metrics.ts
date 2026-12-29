import {
  type MuscleVolumeResponse,
  type PinnedLiftDto,
  toLocalDateKey,
  type UnitPref,
  type WorkoutSessionDto,
} from '@kilo/shared';
import type { HeroCoachingData, WeeklySetMetrics } from '@/components/home/HomeDashboardHero';
import { formatCompactLastSets } from '@/components/lifts/LiftStatusBadge';
import { toDisplayWeight } from '@/lib/utils';

export function getLoggedTodayExerciseIds(
  sessions: WorkoutSessionDto[],
  now: Date = new Date(),
): Set<string> {
  const todayKey = toLocalDateKey(now);
  const ids = new Set<string>();
  for (const s of sessions) {
    if (toLocalDateKey(s.completedAt ?? s.startedAt) !== todayKey) continue;
    for (const ex of s.exercisesSummary ?? []) {
      ids.add(ex.exerciseId);
    }
  }
  return ids;
}

export function computeWeeklySetMetrics(
  weeklyVolume: MuscleVolumeResponse | undefined,
  liftsCount: number,
): WeeklySetMetrics {
  const breakdown = weeklyVolume?.weeklyBreakdown ?? [];
  const latestWeek = breakdown[breakdown.length - 1];
  const currentWeekSets = Math.round(
    (latestWeek?.muscles ?? []).reduce((sum, m) => sum + m.directSets, 0),
  );
  const total4wDirect = (weeklyVolume?.totals ?? []).reduce((sum, m) => sum + m.directSets, 0);
  const avgWeeklySets = Math.round(total4wDirect / Math.max(1, breakdown.length || 4));
  const targetMin = Math.max(18, liftsCount * 2);
  const targetMax = Math.max(30, liftsCount * 3);
  return {
    currentWeekSets,
    avgWeeklySets,
    targetMin,
    targetMax,
    maxValue: Math.max(targetMax + 6, currentWeekSets),
  };
}

export function formatWeeklyTargetCaption(metrics: WeeklySetMetrics): string {
  return metrics.currentWeekSets === 0 && metrics.avgWeeklySets > 0
    ? `Target ${metrics.targetMin}–${metrics.targetMax} • ~${metrics.avgWeeklySets}/wk avg`
    : `Target ${metrics.targetMin}–${metrics.targetMax}`;
}

export function selectHeroCoaching(
  lifts: PinnedLiftDto[],
  readyToBumpLifts: PinnedLiftDto[],
  unit: UnitPref,
): HeroCoachingData {
  const bumpLift = readyToBumpLifts[0];
  if (bumpLift) {
    const nextWeight = bumpLift.nextTarget.setTargets[0]?.weightKg ?? 0;
    return {
      accentTone: 'mint',
      mutedContext: `${bumpLift.exerciseName} hit ${formatCompactLastSets(bumpLift, unit)}.`,
      boldTakeaway: `Try ${toDisplayWeight(nextWeight, unit)} ${unit} today.`,
      actionTo: `/exercises/${bumpLift.exerciseId}`,
      quickPickName: bumpLift.exerciseName,
    };
  }

  const jointLift = lifts.find((l) => l.nextTarget.cues.includes('JOINT_CAUTION_CUE'));
  if (jointLift) {
    const holdWeight = jointLift.nextTarget.setTargets[0]?.weightKg ?? 0;
    return {
      accentTone: 'amber',
      mutedContext: `${jointLift.exerciseName} flagged joint discomfort last time.`,
      boldTakeaway: `Hold ${toDisplayWeight(holdWeight, unit)} ${unit} and build reps smoothly.`,
      actionTo: `/exercises/${jointLift.exerciseId}`,
      quickPickName: jointLift.exerciseName,
    };
  }

  const plateauLift = lifts.find((l) => l.nextTarget.cues.includes('PLATEAU_CUE'));
  if (plateauLift) {
    return {
      accentTone: 'amber',
      mutedContext: `${plateauLift.exerciseName} stalled across 3 sessions.`,
      boldTakeaway: 'Push +1 rep or swap variations today.',
      actionTo: `/exercises/${plateauLift.exerciseId}`,
      quickPickName: plateauLift.exerciseName,
    };
  }

  const repPushLift = lifts.find((l) => l.nextTarget.action === 'INCREASE_REPS');
  if (repPushLift) {
    return {
      accentTone: 'blue',
      mutedContext: `${repPushLift.exerciseName} is at ${formatCompactLastSets(repPushLift, unit)}.`,
      boldTakeaway: `Aim for +1 rep toward ${repPushLift.repMax} today.`,
      actionTo: `/exercises/${repPushLift.exerciseId}`,
      quickPickName: repPushLift.exerciseName,
    };
  }

  return {
    accentTone: 'mint',
    mutedContext:
      lifts.length > 0
        ? 'Tap any lift below to compare last session beside today.'
        : 'Pin your regular lifts or launch a quick workout.',
    boldTakeaway: lifts.length > 0 ? 'Log your first sets.' : 'Start lifting.',
    actionTo: lifts[0] ? `/exercises/${lifts[0].exerciseId}` : '/workout',
    quickPickName: lifts[0]?.exerciseName ?? 'Pick lift',
  };
}
