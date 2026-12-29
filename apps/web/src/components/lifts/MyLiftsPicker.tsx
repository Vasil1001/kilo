import { type ExerciseDto, MUSCLE_GROUPS, type MuscleGroup } from '@kilo/shared';
import { Check, Search, Sparkles, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Sheet } from '@/components/ui/sheet';
import { EquipmentIcon } from '@/components/visuals/EquipmentIcon';
import { formatMuscleLabel } from '@/lib/utils';

export const RECOMMENDED_GYM_PRESET_NAMES = [
  'EZ-Bar Preacher Curl',
  'Hammer Curl',
  'Pull-Up',
  'Machine Chest Press',
  'Single-Arm Cable Triceps Extension',
  'Cable Triceps Pushdown',
  'Seated Dumbbell Shoulder Press',
  'Cable Lateral Raise',
  'Lying Leg Curl',
  'Leg Extension',
  'Standing Calf Raise',
  'Seated Ab Crunch Machine',
  'Cable Wrist Curl (Inside / Flexion)',
  'Cable Wrist Curl (Outside / Extension)',
] as const;

interface MyLiftsPickerProps {
  exercises: ExerciseDto[];
  selectedIds: string[];
  onChange: (ids: string[]) => void;
  onSave: () => void;
  saving?: boolean;
  allowEmpty?: boolean;
  error?: string | null;
  saveLabel?: string;
  secondaryAction?: { label: string; onClick: () => void };
}

export function MyLiftsPicker({
  exercises,
  selectedIds,
  onChange,
  onSave,
  saving = false,
  allowEmpty = false,
  error = null,
  saveLabel,
  secondaryAction,
}: MyLiftsPickerProps) {
  const [search, setSearch] = useState('');
  const [muscleFilter, setMuscleFilter] = useState<MuscleGroup | ''>('');

  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return exercises.filter((ex) => {
      if (muscleFilter && ex.primaryMuscle !== muscleFilter) return false;
      if (q && !ex.name.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [exercises, muscleFilter, search]);

  const toggle = (exerciseId: string) => {
    if (selectedSet.has(exerciseId)) {
      onChange(selectedIds.filter((id) => id !== exerciseId));
    } else if (selectedIds.length < 40) {
      onChange([...selectedIds, exerciseId]);
    }
  };

  const applyPreset = () => {
    const byLowerName = new Map(exercises.map((e) => [e.name.toLowerCase(), e.id]));
    const presetIds = RECOMMENDED_GYM_PRESET_NAMES.map((name) =>
      byLowerName.get(name.toLowerCase()),
    ).filter((id): id is string => Boolean(id));
    if (presetIds.length > 0) {
      onChange(presetIds);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button variant="secondary" size="sm" onClick={applyPreset}>
          <Sparkles className="h-3.5 w-3.5 text-[var(--accent-mint)]" />
          Select Regular Gym Preset
        </Button>
        <span className="text-xs font-semibold tabular-nums text-[var(--ink-muted)]">
          {selectedIds.length} selected
        </span>
      </div>

      <div className="relative">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--ink-muted)]" />
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search machines, cables, dumbbells..."
          className="pl-10 pr-10"
        />
        {search ? (
          <button
            type="button"
            aria-label="Clear search"
            onClick={() => setSearch('')}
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

      <div className="max-h-[44vh] space-y-2 overflow-y-auto pr-0.5">
        {filtered.map((ex) => {
          const active = selectedSet.has(ex.id);
          return (
            <button
              key={ex.id}
              type="button"
              onClick={() => toggle(ex.id)}
              className={`flex min-h-14 w-full items-center justify-between gap-3 rounded-2xl border px-3.5 py-2.5 text-left transition-colors cursor-pointer ${
                active
                  ? 'border-[var(--accent-mint)] bg-[var(--accent-mint-soft)]'
                  : 'border-[var(--border-hairline)] bg-[var(--bg-elevated)] hover:border-[var(--border-strong)]'
              }`}
            >
              <div className="flex min-w-0 items-center gap-3">
                <div
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                    active
                      ? 'bg-[var(--accent-mint)] text-[#04140d]'
                      : 'bg-[var(--bg-surface)] text-[var(--ink-secondary)]'
                  }`}
                >
                  <EquipmentIcon equipment={ex.equipment} />
                </div>
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-[var(--ink-primary)]">
                    {ex.name}
                  </p>
                  <p className="text-xs text-[var(--ink-muted)]">
                    {formatMuscleLabel(ex.primaryMuscle)} &bull; {formatMuscleLabel(ex.equipment)}
                  </p>
                </div>
              </div>

              <div
                className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border ${
                  active
                    ? 'border-[var(--accent-mint)] bg-[var(--accent-mint)] text-[#04140d]'
                    : 'border-[var(--border-strong)] bg-transparent'
                }`}
              >
                {active ? <Check className="h-3.5 w-3.5 stroke-[2.75]" /> : null}
              </div>
            </button>
          );
        })}
      </div>

      <div className="flex flex-col gap-2 pt-1">
        {error ? (
          <div className="rounded-2xl border border-rose-500/30 bg-[var(--accent-rose-soft)] px-3.5 py-2.5 text-xs text-[var(--accent-rose-ink)]">
            {error}
          </div>
        ) : null}

        <Button
          variant="contrast"
          size="lg"
          className="w-full"
          disabled={saving || (!allowEmpty && selectedIds.length === 0)}
          onClick={onSave}
        >
          {saving
            ? 'Saving My Lifts...'
            : (saveLabel ??
              `Save ${selectedIds.length} Lift${selectedIds.length === 1 ? '' : 's'}`)}
        </Button>

        {secondaryAction ? (
          <Button variant="ghost" size="sm" onClick={secondaryAction.onClick}>
            {secondaryAction.label}
          </Button>
        ) : null}
      </div>
    </div>
  );
}

interface MyLiftsPickerSheetProps {
  open: boolean;
  onClose: () => void;
  exercises: ExerciseDto[];
  selectedIds: string[];
  onChange: (ids: string[]) => void;
  onSave: () => void;
  saving?: boolean;
  error?: string | null;
}

export function MyLiftsPickerSheet({
  open,
  onClose,
  exercises,
  selectedIds,
  onChange,
  onSave,
  saving,
  error,
}: MyLiftsPickerSheetProps) {
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Edit My Lifts"
      subtitle="Pick the machines and lifts you rotate through regularly."
    >
      <MyLiftsPicker
        exercises={exercises}
        selectedIds={selectedIds}
        onChange={onChange}
        onSave={onSave}
        saving={saving}
        allowEmpty
        error={error}
      />
    </Sheet>
  );
}
