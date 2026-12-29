import type { ExerciseDto, UnitPref } from '@kilo/shared';
import { ArrowLeftRight } from 'lucide-react';
import { Sheet } from '@/components/ui/sheet';
import { EquipmentIcon } from '@/components/visuals/EquipmentIcon';
import { formatDisplayWeight, formatMuscleLabel } from '@/lib/utils';

interface ExerciseSwapSheetProps {
  open: boolean;
  onClose: () => void;
  exercise: ExerciseDto;
  alternatives: ExerciseDto[];
  unit: UnitPref;
  onSelectAlternative: (exerciseId: string) => void;
}

export function ExerciseSwapSheet({
  open,
  onClose,
  exercise,
  alternatives,
  unit,
  onSelectAlternative,
}: ExerciseSwapSheetProps) {
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={`Swap ${exercise.name}`}
      subtitle={`Same-muscle alternatives for ${formatMuscleLabel(exercise.primaryMuscle)}`}
    >
      <div className="space-y-2">
        {alternatives.map((alt) => (
          <button
            key={alt.id}
            type="button"
            onClick={() => onSelectAlternative(alt.id)}
            className="flex min-h-14 w-full items-center justify-between gap-3 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3.5 py-2.5 text-left transition-colors hover:border-[var(--accent-mint)] cursor-pointer"
          >
            <div className="flex min-w-0 items-center gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--bg-surface)] text-[var(--ink-secondary)]">
                <EquipmentIcon equipment={alt.equipment} />
              </div>
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-[var(--ink-primary)]">
                  {alt.name}
                </p>
                <p className="text-xs text-[var(--ink-muted)]">
                  {formatMuscleLabel(alt.equipment)} &bull; +
                  {formatDisplayWeight(alt.defaultIncrementKg, unit)}
                </p>
              </div>
            </div>
            <ArrowLeftRight className="h-4 w-4 shrink-0 text-[var(--accent-mint)]" />
          </button>
        ))}
      </div>
    </Sheet>
  );
}
