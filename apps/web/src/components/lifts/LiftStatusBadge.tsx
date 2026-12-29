import { type PinnedLiftDto, toLocalDateKey, type UnitPref } from '@kilo/shared';
import { TrendingUp } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { toDisplayWeight } from '@/lib/utils';

export { toLocalDateKey };

export function formatCompactSets(
  sets: Array<{ weightKg: number; reps: number }>,
  unit: UnitPref,
): string {
  if (sets.length === 0) return '';
  const firstWeight = toDisplayWeight(sets[0]?.weightKg ?? 0, unit);
  const sameWeight = sets.every((s) => toDisplayWeight(s.weightKg, unit) === firstWeight);
  if (sameWeight) {
    return `${firstWeight} ${unit} × ${sets.map((s) => s.reps).join(', ')}`;
  }
  return sets.map((s) => `${toDisplayWeight(s.weightKg, unit)}×${s.reps}`).join(', ');
}

export function formatCompactLastSets(lift: PinnedLiftDto, unit: UnitPref): string {
  if (!lift.lastSession || lift.lastSession.sets.length === 0) {
    return `${lift.targetSets}×${lift.repMin}–${lift.repMax} target`;
  }
  return formatCompactSets(lift.lastSession.sets, unit);
}

export function liftStatusPill(lift: PinnedLiftDto, unit: UnitPref) {
  const { nextTarget } = lift;
  if (nextTarget.cues.includes('JOINT_CAUTION_CUE')) {
    return <Badge variant="amber">Joint caution</Badge>;
  }
  if (nextTarget.cues.includes('PLATEAU_CUE')) {
    return <Badge variant="amber">Plateau</Badge>;
  }
  if (nextTarget.action === 'INCREASE_WEIGHT') {
    const nextWeight = nextTarget.setTargets[0]?.weightKg ?? 0;
    return (
      <Badge variant="emerald">
        <TrendingUp className="h-3 w-3" />
        {toDisplayWeight(nextWeight, unit)} {unit}
      </Badge>
    );
  }
  if (nextTarget.action === 'INCREASE_REPS') {
    return <Badge variant="sky">+1 rep</Badge>;
  }
  if (nextTarget.action === 'STEP_BACK') {
    return <Badge variant="rose">Step back</Badge>;
  }
  if (nextTarget.action === 'HOLD') {
    return <Badge variant="neutral">Hold</Badge>;
  }
  return <Badge variant="neutral">New</Badge>;
}
