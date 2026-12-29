import { computeBarbellPlatesPerSide, type ProgressionTarget } from '@kilo/shared';

export { computeBarbellPlatesPerSide };

export function verdictBannerStyle(target: ProgressionTarget) {
  if (target.cues.includes('JOINT_CAUTION_CUE') || target.cues.includes('PLATEAU_CUE')) {
    return {
      border: 'border-amber-500/30 bg-[var(--accent-amber-soft)]',
      badge: 'amber' as const,
      label: target.cues.includes('JOINT_CAUTION_CUE') ? 'Joint Caution' : 'Plateau Cue',
    };
  }
  if (target.action === 'INCREASE_WEIGHT') {
    return {
      border: 'border-emerald-500/30 bg-[var(--accent-mint-soft)]',
      badge: 'emerald' as const,
      label: 'Ready to Bump',
    };
  }
  if (target.action === 'INCREASE_REPS') {
    return {
      border: 'border-blue-500/30 bg-[var(--accent-blue-soft)]',
      badge: 'sky' as const,
      label: 'Add Reps',
    };
  }
  if (target.action === 'STEP_BACK') {
    return {
      border: 'border-rose-500/30 bg-[var(--accent-rose-soft)]',
      badge: 'rose' as const,
      label: 'Step Back',
    };
  }
  return {
    border: 'border-[var(--border-hairline)] bg-[var(--bg-elevated)]',
    badge: 'neutral' as const,
    label: target.action === 'BASELINE' ? 'Baseline' : 'Hold Steady',
  };
}
