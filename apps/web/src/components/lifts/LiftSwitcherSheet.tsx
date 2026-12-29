import {
  type ExerciseDto,
  MUSCLE_GROUPS,
  type MuscleGroup,
  type PinnedLiftDto,
  type UnitPref,
} from '@kilo/shared';
import { Check, ChevronRight, Search, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { formatCompactLastSets, liftStatusPill } from '@/components/lifts/LiftStatusBadge';
import { Input } from '@/components/ui/input';
import { Sheet } from '@/components/ui/sheet';
import { EquipmentIcon } from '@/components/visuals/EquipmentIcon';
import { formatMuscleLabel } from '@/lib/utils';

interface LiftSwitcherSheetProps {
  open: boolean;
  onClose: () => void;
  myLifts: PinnedLiftDto[];
  allExercises: ExerciseDto[];
  unit: UnitPref;
  loggedTodayIds?: Set<string>;
  currentExerciseId?: string;
  onSelect?: (exerciseId: string) => void;
}

export function LiftSwitcherSheet({
  open,
  onClose,
  myLifts,
  allExercises,
  unit,
  loggedTodayIds,
  currentExerciseId,
  onSelect,
}: LiftSwitcherSheetProps) {
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [muscleFilter, setMuscleFilter] = useState<MuscleGroup | ''>('');

  const pinnedIds = useMemo(() => new Set(myLifts.map((l) => l.exerciseId)), [myLifts]);

  const filteredPinned = useMemo(() => {
    const q = search.trim().toLowerCase();
    return myLifts.filter((l) => {
      if (muscleFilter && l.primaryMuscle !== muscleFilter) return false;
      if (!q) return true;
      return (
        l.exerciseName.toLowerCase().includes(q) ||
        l.primaryMuscle.toLowerCase().includes(q) ||
        l.equipment.toLowerCase().includes(q)
      );
    });
  }, [myLifts, muscleFilter, search]);

  const filteredOther = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allExercises.filter((ex) => {
      if (pinnedIds.has(ex.id)) return false;
      if (muscleFilter && ex.primaryMuscle !== muscleFilter) return false;
      if (!q) return true;
      return (
        ex.name.toLowerCase().includes(q) ||
        ex.primaryMuscle.toLowerCase().includes(q) ||
        ex.equipment.toLowerCase().includes(q)
      );
    });
  }, [allExercises, pinnedIds, muscleFilter, search]);

  const handlePick = (exerciseId: string) => {
    setSearch('');
    setMuscleFilter('');
    onClose();
    if (onSelect) {
      onSelect(exerciseId);
    } else {
      navigate(`/exercises/${exerciseId}`);
    }
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Pick a Lift"
      subtitle="Jump straight to any machine or exercise to log sets"
    >
      <div className="space-y-4">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--ink-muted)]" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search Bench Press, Preacher Curl..."
            className="pl-10 pr-10"
          />
          {search ? (
            <button
              type="button"
              onClick={() => setSearch('')}
              aria-label="Clear search"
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

        {filteredPinned.length > 0 ? (
          <div className="space-y-2">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
              My Lifts
            </p>
            <div className="space-y-1.5">
              {filteredPinned.map((lift) => {
                const doneToday = loggedTodayIds?.has(lift.exerciseId) ?? false;
                const isCurrent = lift.exerciseId === currentExerciseId;
                return (
                  <button
                    key={lift.exerciseId}
                    type="button"
                    onClick={() => handlePick(lift.exerciseId)}
                    className={`flex min-h-14 w-full items-center justify-between gap-2.5 rounded-2xl border px-3 py-2.5 text-left transition-colors cursor-pointer ${
                      isCurrent
                        ? 'border-[var(--accent-mint)] bg-[var(--accent-mint-soft)]'
                        : 'border-[var(--border-hairline)] bg-[var(--bg-elevated)] hover:border-[var(--border-strong)]'
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--bg-surface)] text-[var(--ink-secondary)]">
                        <EquipmentIcon equipment={lift.equipment} />
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-[var(--ink-primary)]">
                          {lift.exerciseName}
                        </p>
                        <p className="truncate text-[11px] tabular-nums text-[var(--ink-muted)]">
                          {formatCompactLastSets(lift, unit)}
                        </p>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5">
                      {doneToday ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[var(--accent-mint-soft)] px-2 py-0.5 text-[11px] font-semibold text-[var(--accent-mint-ink)]">
                          <Check className="h-3 w-3" />
                          Today
                        </span>
                      ) : (
                        liftStatusPill(lift, unit)
                      )}
                      <ChevronRight className="h-4 w-4 text-[var(--ink-muted)]" />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        ) : null}

        {filteredOther.length > 0 ? (
          <div className="space-y-2">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
              All Exercises
            </p>
            <div className="space-y-1.5">
              {filteredOther.map((ex) => {
                const doneToday = loggedTodayIds?.has(ex.id) ?? false;
                const isCurrent = ex.id === currentExerciseId;
                return (
                  <button
                    key={ex.id}
                    type="button"
                    onClick={() => handlePick(ex.id)}
                    className={`flex min-h-13 w-full items-center justify-between gap-2.5 rounded-2xl border px-3 py-2 text-left transition-colors cursor-pointer ${
                      isCurrent
                        ? 'border-[var(--accent-mint)] bg-[var(--accent-mint-soft)]'
                        : 'border-[var(--border-hairline)] bg-[var(--bg-elevated)] hover:border-[var(--border-strong)]'
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--bg-surface)] text-[var(--ink-secondary)]">
                        <EquipmentIcon equipment={ex.equipment} />
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-[var(--ink-primary)]">
                          {ex.name}
                        </p>
                        <p className="truncate text-[11px] text-[var(--ink-muted)]">
                          {formatMuscleLabel(ex.primaryMuscle)} &bull;{' '}
                          {formatMuscleLabel(ex.equipment)}
                        </p>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5">
                      {doneToday ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[var(--accent-mint-soft)] px-2 py-0.5 text-[11px] font-semibold text-[var(--accent-mint-ink)]">
                          <Check className="h-3 w-3" />
                          Today
                        </span>
                      ) : null}
                      <ChevronRight className="h-4 w-4 text-[var(--ink-muted)]" />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        ) : null}

        {filteredPinned.length === 0 && filteredOther.length === 0 ? (
          <p className="py-8 text-center text-xs text-[var(--ink-muted)]">
            No matching exercises found.
          </p>
        ) : null}
      </div>
    </Sheet>
  );
}
