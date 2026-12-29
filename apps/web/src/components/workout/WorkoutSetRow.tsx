import type { UnitPref } from '@kilo/shared';
import { Check } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { fromDisplayWeight, toDisplayWeight } from '@/lib/utils';
import type { DraftExercise, DraftSet } from '@/stores/workout-draft.store';

interface WorkoutSetRowProps {
  exercise: DraftExercise;
  set: DraftSet;
  unit: UnitPref;
  showRir: boolean;
  isWeightActive: boolean;
  isRepsActive: boolean;
  onFocusField: (field: 'weight' | 'reps') => void;
  onToggleType: () => void;
  onUpdate: (patch: Partial<Pick<DraftSet, 'weightKg' | 'reps' | 'rir'>>) => void;
  onToggleDone: () => void;
  onRemove: () => void;
}

export function WorkoutSetRow({
  exercise,
  set,
  unit,
  showRir,
  isWeightActive,
  isRepsActive,
  onFocusField,
  onToggleType,
  onUpdate,
  onToggleDone,
  onRemove,
}: WorkoutSetRowProps) {
  const [weightText, setWeightText] = useState(
    set.weightKg !== null ? String(toDisplayWeight(set.weightKg, unit)) : '',
  );
  const [repsText, setRepsText] = useState(set.reps !== null ? String(set.reps) : '');
  const [rirText, setRirText] = useState(set.rir !== null ? String(set.rir) : '');
  const lastLocalWeightKgRef = useRef<number | null | undefined>(undefined);
  const lastLocalUnitRef = useRef<UnitPref>(unit);
  const lastLocalRepsRef = useRef<number | null | undefined>(undefined);

  useEffect(() => {
    const unitChanged = lastLocalUnitRef.current !== unit;
    lastLocalUnitRef.current = unit;
    if (!unitChanged && set.weightKg === lastLocalWeightKgRef.current) {
      return;
    }
    lastLocalWeightKgRef.current = set.weightKg;
    setWeightText(set.weightKg !== null ? String(toDisplayWeight(set.weightKg, unit)) : '');
  }, [set.weightKg, unit]);

  useEffect(() => {
    if (set.reps === lastLocalRepsRef.current) {
      return;
    }
    lastLocalRepsRef.current = set.reps;
    setRepsText(set.reps !== null ? String(set.reps) : '');
  }, [set.reps]);

  useEffect(() => {
    setRirText(set.rir !== null ? String(set.rir) : '');
  }, [set.rir]);

  const targetForSet = exercise.nextTarget?.setTargets.find((t) => t.setNumber === set.setNumber);
  const prevSet =
    set.setType === 'working'
      ? exercise.lastSession?.sets.find((s) => s.setNumber === set.setNumber)
      : undefined;

  return (
    <div
      className={`grid items-center gap-1.5 rounded-2xl border px-2 py-1.5 transition-colors ${
        showRir
          ? 'grid-cols-[34px_minmax(48px,0.8fr)_1fr_52px_42px_44px]'
          : 'grid-cols-[34px_minmax(56px,0.85fr)_1fr_58px_44px]'
      } ${
        set.completed
          ? 'border-emerald-500/35 bg-[var(--accent-mint-soft)]'
          : 'border-[var(--border-hairline)] bg-[var(--bg-elevated)]'
      }`}
    >
      <button
        type="button"
        onClick={onToggleType}
        onDoubleClick={onRemove}
        title="Tap to toggle Warmup / Working"
        className={`flex min-h-11 items-center justify-center rounded-xl text-xs font-bold tabular-nums cursor-pointer ${
          set.setType === 'warmup'
            ? 'bg-[var(--accent-amber-soft)] text-[var(--accent-amber-ink)]'
            : 'bg-[var(--bg-surface)] text-[var(--ink-secondary)]'
        }`}
      >
        {set.setType === 'warmup' ? `W${set.setNumber}` : set.setNumber}
      </button>

      <span className="truncate text-center text-[11px] font-medium tabular-nums text-[var(--ink-muted)]">
        {prevSet ? `${toDisplayWeight(prevSet.weightKg, unit)}×${prevSet.reps}` : '—'}
      </span>

      <div>
        <input
          type="text"
          inputMode="decimal"
          aria-label={`Set ${set.setNumber} weight (${unit})`}
          value={weightText}
          placeholder={
            targetForSet && targetForSet.weightKg > 0
              ? String(toDisplayWeight(targetForSet.weightKg, unit))
              : '0'
          }
          onFocus={() => onFocusField('weight')}
          onChange={(e) => {
            const raw = e.target.value;
            setWeightText(raw);
            if (raw.trim() === '') {
              lastLocalWeightKgRef.current = null;
              onUpdate({ weightKg: null });
              return;
            }
            const parsed = Number.parseFloat(raw);
            if (Number.isFinite(parsed) && parsed >= 0) {
              const canonical = fromDisplayWeight(parsed, unit);
              lastLocalWeightKgRef.current = canonical;
              onUpdate({ weightKg: canonical });
            }
          }}
          className={`min-h-11 w-full rounded-xl border bg-[var(--bg-surface)] px-2 text-center font-mono text-base font-semibold tabular-nums text-[var(--ink-primary)] focus:outline-none ${
            isWeightActive
              ? 'border-[var(--accent-mint)] ring-1 ring-[var(--accent-mint)]'
              : 'border-[var(--border-hairline)]'
          }`}
        />
      </div>

      <div>
        <input
          type="text"
          inputMode="numeric"
          aria-label={`Set ${set.setNumber} reps`}
          value={repsText}
          placeholder={targetForSet ? String(targetForSet.reps) : String(exercise.repMin)}
          onFocus={() => onFocusField('reps')}
          onChange={(e) => {
            const raw = e.target.value;
            setRepsText(raw);
            if (raw.trim() === '') {
              lastLocalRepsRef.current = null;
              onUpdate({ reps: null });
              return;
            }
            const parsed = Number.parseInt(raw, 10);
            if (Number.isInteger(parsed) && parsed >= 1 && parsed <= 200) {
              lastLocalRepsRef.current = parsed;
              onUpdate({ reps: parsed });
            }
          }}
          className={`min-h-11 w-full rounded-xl border bg-[var(--bg-surface)] px-1.5 text-center font-mono text-base font-semibold tabular-nums text-[var(--ink-primary)] focus:outline-none ${
            isRepsActive
              ? 'border-[var(--accent-mint)] ring-1 ring-[var(--accent-mint)]'
              : 'border-[var(--border-hairline)]'
          }`}
        />
      </div>

      {showRir ? (
        <div>
          <input
            type="text"
            inputMode="numeric"
            aria-label={`Set ${set.setNumber} RIR`}
            value={rirText}
            placeholder="RIR"
            onChange={(e) => {
              const raw = e.target.value;
              setRirText(raw);
              if (raw.trim() === '') {
                onUpdate({ rir: null });
                return;
              }
              const parsed = Number.parseInt(raw, 10);
              if (Number.isInteger(parsed) && parsed >= 0 && parsed <= 10) {
                onUpdate({ rir: parsed });
              }
            }}
            className="min-h-11 w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-1 text-center font-mono text-sm tabular-nums text-[var(--ink-secondary)] placeholder:text-[var(--ink-muted)] focus:border-[var(--accent-mint)] focus:outline-none"
          />
        </div>
      ) : null}

      <button
        type="button"
        aria-label={set.completed ? 'Mark set incomplete' : 'Complete set'}
        onClick={onToggleDone}
        className={`flex min-h-11 min-w-11 items-center justify-center rounded-xl border transition-colors cursor-pointer ${
          set.completed
            ? 'border-[var(--accent-mint)] bg-[var(--accent-mint)] text-[#04140d]'
            : 'border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
        }`}
      >
        <Check className="h-5 w-5 stroke-[2.5]" />
      </button>
    </div>
  );
}
