import { type ExerciseDto, MUSCLE_GROUPS, type MuscleGroup, type UnitPref } from '@kilo/shared';
import { ArrowLeftRight, Plus, Search, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Input } from '@/components/ui/input';
import { Sheet } from '@/components/ui/sheet';
import { EquipmentIcon } from '@/components/visuals/EquipmentIcon';
import { formatDisplayWeight, formatMuscleLabel } from '@/lib/utils';

export interface WorkoutSwapTarget {
  exerciseId: string;
  exerciseName: string;
  primaryMuscle: MuscleGroup;
}

interface WorkoutPickerSheetsProps {
  addExerciseOpen: boolean;
  onCloseAddExercise: () => void;
  exerciseSearch: string;
  onSearchChange: (val: string) => void;
  filteredCatalog: ExerciseDto[];
  onAddExercise: (exercise: ExerciseDto) => void;
  swapTarget: WorkoutSwapTarget | null;
  onCloseSwap: () => void;
  swapAlternatives: ExerciseDto[];
  swappingId: string | null;
  onSelectSwap: (oldExerciseId: string, newExerciseId: string) => void;
  unit: UnitPref;
}

export function WorkoutPickerSheets({
  addExerciseOpen,
  onCloseAddExercise,
  exerciseSearch,
  onSearchChange,
  filteredCatalog,
  onAddExercise,
  swapTarget,
  onCloseSwap,
  swapAlternatives,
  swappingId,
  onSelectSwap,
  unit,
}: WorkoutPickerSheetsProps) {
  const [muscleFilter, setMuscleFilter] = useState<MuscleGroup | ''>('');

  const visibleCatalog = useMemo(
    () =>
      muscleFilter
        ? filteredCatalog.filter((ex) => ex.primaryMuscle === muscleFilter)
        : filteredCatalog,
    [filteredCatalog, muscleFilter],
  );

  return (
    <>
      <Sheet
        open={addExerciseOpen}
        onClose={onCloseAddExercise}
        title="Add Exercise to Workout"
        subtitle="Select a movement to log immediately."
      >
        <div className="space-y-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--ink-muted)]" />
            <Input
              value={exerciseSearch}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search exercises..."
              className="pl-10 pr-10"
            />
            {exerciseSearch ? (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => onSearchChange('')}
                className="absolute right-1 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full text-[var(--ink-muted)] hover:text-[var(--ink-primary)] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            ) : null}
          </div>

          <div className="flex gap-1.5 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() => setMuscleFilter('')}
              className={`min-h-11 shrink-0 rounded-full border px-3 text-xs font-medium cursor-pointer ${
                muscleFilter === ''
                  ? 'border-[var(--accent-mint)] bg-[var(--accent-mint-soft)] text-[var(--accent-mint-ink)]'
                  : 'border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-[var(--ink-muted)]'
              }`}
            >
              All
            </button>
            {MUSCLE_GROUPS.map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setMuscleFilter(muscleFilter === m ? '' : m)}
                className={`min-h-11 shrink-0 rounded-full border px-3 text-xs font-medium cursor-pointer ${
                  muscleFilter === m
                    ? 'border-[var(--accent-mint)] bg-[var(--accent-mint-soft)] text-[var(--accent-mint-ink)]'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-[var(--ink-muted)]'
                }`}
              >
                {formatMuscleLabel(m)}
              </button>
            ))}
          </div>

          <div className="space-y-2">
            {visibleCatalog.map((ex) => (
              <button
                key={ex.id}
                type="button"
                onClick={() => {
                  setMuscleFilter('');
                  onAddExercise(ex);
                }}
                className="flex min-h-14 w-full items-center justify-between rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3.5 py-2 text-left hover:border-[var(--accent-mint)] cursor-pointer"
              >
                <div className="flex items-center gap-3">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--bg-surface)] text-[var(--ink-secondary)]">
                    <EquipmentIcon equipment={ex.equipment} />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-[var(--ink-primary)]">{ex.name}</p>
                    <p className="text-xs text-[var(--ink-muted)]">
                      {formatMuscleLabel(ex.primaryMuscle)} &bull; +
                      {formatDisplayWeight(ex.defaultIncrementKg, unit)}
                    </p>
                  </div>
                </div>
                <Plus className="h-4 w-4 text-[var(--accent-mint)]" />
              </button>
            ))}
          </div>
        </div>
      </Sheet>

      <Sheet
        open={Boolean(swapTarget)}
        onClose={onCloseSwap}
        title={swapTarget ? `Swap ${swapTarget.exerciseName}` : 'Swap Exercise'}
        subtitle={
          swapTarget
            ? `Same-muscle alternatives (${formatMuscleLabel(swapTarget.primaryMuscle)})`
            : undefined
        }
      >
        {swapAlternatives.length > 0 ? (
          <div className="space-y-2">
            {swapAlternatives.map((alt) => (
              <button
                key={alt.id}
                type="button"
                disabled={swappingId !== null}
                onClick={() => {
                  if (swapTarget) {
                    onSelectSwap(swapTarget.exerciseId, alt.id);
                  }
                }}
                className="flex min-h-14 w-full items-center justify-between rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3.5 py-2 text-left hover:border-[var(--accent-mint)] cursor-pointer"
              >
                <div className="flex items-center gap-3">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--bg-surface)] text-[var(--ink-secondary)]">
                    <EquipmentIcon equipment={alt.equipment} />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-[var(--ink-primary)]">{alt.name}</p>
                    <p className="text-xs text-[var(--ink-muted)]">
                      {formatMuscleLabel(alt.equipment)} &bull; +
                      {formatDisplayWeight(alt.defaultIncrementKg, unit)}
                    </p>
                  </div>
                </div>
                <ArrowLeftRight className="h-4 w-4 text-[var(--accent-mint)]" />
              </button>
            ))}
          </div>
        ) : (
          <p className="py-6 text-center text-xs text-[var(--ink-muted)]">
            No unused same-muscle alternatives left to swap into this workout.
          </p>
        )}
      </Sheet>
    </>
  );
}
