import type {
  ExerciseDto,
  ExerciseOverviewResponse,
  PinnedLiftDto,
  ProgressionModel,
  PutMyLiftsBody,
  UnitPref,
} from '@kilo/shared';
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Sheet } from '@/components/ui/sheet';
import { buildTargetSettingsPayload } from '@/lib/target-settings';
import { toDisplayWeight } from '@/lib/utils';

interface ExerciseTargetSettingsSheetProps {
  open: boolean;
  onClose: () => void;
  exercise: ExerciseDto;
  prescription: ExerciseOverviewResponse['prescription'];
  isPinned: boolean;
  myLifts: PinnedLiftDto[] | undefined;
  unit: UnitPref;
  isSaving: boolean;
  onSaveLifts: (body: PutMyLiftsBody) => Promise<unknown>;
}

export function ExerciseTargetSettingsSheet({
  open,
  onClose,
  exercise,
  prescription,
  isPinned,
  myLifts,
  unit,
  isSaving,
  onSaveLifts,
}: ExerciseTargetSettingsSheetProps) {
  const [targetSetsText, setTargetSetsText] = useState('3');
  const [repMinText, setRepMinText] = useState('8');
  const [repMaxText, setRepMaxText] = useState('12');
  const [incrementText, setIncrementText] = useState('2.5');
  const [restSecondsText, setRestSecondsText] = useState('120');
  const [progressionModelDraft, setProgressionModelDraft] = useState<ProgressionModel>('DOUBLE');
  const [targetError, setTargetError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setTargetSetsText(String(prescription.targetSets));
    setRepMinText(String(prescription.repMin));
    setRepMaxText(String(prescription.repMax));
    setIncrementText(String(toDisplayWeight(prescription.weightIncrementKg, unit)));
    setRestSecondsText(String(prescription.restSeconds));
    setProgressionModelDraft(prescription.progressionModel);
    setTargetError(null);
  }, [open, prescription, unit]);

  const handleSave = async () => {
    if (!myLifts) return;
    setTargetError(null);

    const parsed = buildTargetSettingsPayload(
      {
        exerciseId: exercise.id,
        targetSetsText,
        repMinText,
        repMaxText,
        incrementText,
        restSecondsText,
        progressionModel: progressionModelDraft,
        unit,
      },
      myLifts,
    );

    if (!parsed.ok) {
      setTargetError(parsed.error);
      return;
    }

    try {
      await onSaveLifts(parsed.body);
      onClose();
    } catch (err) {
      setTargetError(err instanceof Error ? err.message : 'Unable to save target settings.');
    }
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Lift Target Settings"
      subtitle={`Customize progression & rest timer for ${exercise.name}`}
    >
      <div className="space-y-4">
        <PresetNumberField
          id="target-sets-input"
          label="Target Working Sets"
          inputMode="numeric"
          value={targetSetsText}
          onChange={setTargetSetsText}
          presets={[2, 3, 4, 5].map((n) => ({ label: String(n), value: String(n) }))}
        />

        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <label
              htmlFor="rep-min-input"
              className="text-xs font-semibold text-[var(--ink-secondary)]"
            >
              Min Reps
            </label>
            <Input
              id="rep-min-input"
              type="text"
              inputMode="numeric"
              value={repMinText}
              onChange={(e) => setRepMinText(e.target.value)}
              className="text-center font-mono tabular-nums"
            />
          </div>
          <div className="space-y-1.5">
            <label
              htmlFor="rep-max-input"
              className="text-xs font-semibold text-[var(--ink-secondary)]"
            >
              Max Reps
            </label>
            <Input
              id="rep-max-input"
              type="text"
              inputMode="numeric"
              value={repMaxText}
              onChange={(e) => setRepMaxText(e.target.value)}
              className="text-center font-mono tabular-nums"
            />
          </div>
        </div>

        <PresetNumberField
          id="increment-input"
          label={`Weight Step (${unit})`}
          inputMode="decimal"
          value={incrementText}
          onChange={setIncrementText}
          isSelected={(presetVal) => Number.parseFloat(incrementText) === Number(presetVal)}
          presets={(unit === 'lb' ? [2.5, 5, 10] : [1.25, 2.5, 5]).map((step) => ({
            label: `+${step}`,
            value: String(step),
          }))}
        />

        <PresetNumberField
          id="rest-seconds-input"
          label="Rest Timer (seconds)"
          inputMode="numeric"
          value={restSecondsText}
          onChange={setRestSecondsText}
          presets={[60, 90, 120, 180].map((sec) => ({ label: `${sec}s`, value: String(sec) }))}
        />

        <div className="space-y-1.5">
          <p className="text-xs font-semibold text-[var(--ink-secondary)]">Progression Style</p>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {(
              [
                { id: 'DOUBLE', title: 'Double', desc: 'Bump when all sets hit max' },
                { id: 'DYNAMIC', title: 'Dynamic', desc: 'Set-by-set independent load' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setProgressionModelDraft(opt.id)}
                className={`min-h-11 rounded-2xl border p-3 text-left transition-colors cursor-pointer ${
                  progressionModelDraft === opt.id
                    ? 'border-[var(--accent-mint)] bg-[var(--accent-mint-soft)]'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-elevated)]'
                }`}
              >
                <p className="text-xs font-bold text-[var(--ink-primary)]">{opt.title}</p>
                <p className="mt-0.5 text-[11px] text-[var(--ink-muted)]">{opt.desc}</p>
              </button>
            ))}
          </div>
        </div>

        {!isPinned ? (
          <p className="text-[11px] text-[var(--ink-muted)]">
            Saving custom targets will also pin this lift to your Home screen.
          </p>
        ) : null}

        {targetError ? (
          <div className="rounded-2xl border border-rose-500/30 bg-[var(--accent-rose-soft)] p-3 text-xs text-[var(--accent-rose-ink)]">
            {targetError}
          </div>
        ) : null}

        <div className="flex gap-2 pt-1">
          <Button variant="secondary" className="flex-1" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="contrast"
            className="flex-1"
            disabled={!myLifts || isSaving}
            onClick={() => void handleSave()}
          >
            {isSaving ? 'Saving...' : 'Save Targets'}
          </Button>
        </div>
      </div>
    </Sheet>
  );
}

function PresetNumberField({
  id,
  label,
  inputMode,
  value,
  onChange,
  presets,
  isSelected,
}: {
  id: string;
  label: string;
  inputMode: 'numeric' | 'decimal';
  value: string;
  onChange: (val: string) => void;
  presets: Array<{ label: string; value: string }>;
  isSelected?: (presetValue: string) => boolean;
}) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="text-xs font-semibold text-[var(--ink-secondary)]">
        {label}
      </label>
      <div className="flex items-center gap-2">
        <div className="flex gap-1.5">
          {presets.map((p) => {
            const active = isSelected ? isSelected(p.value) : value === p.value;
            return (
              <button
                key={p.value}
                type="button"
                onClick={() => onChange(p.value)}
                className={`min-h-11 min-w-11 rounded-xl border px-2.5 text-xs font-bold tabular-nums transition-colors cursor-pointer ${
                  active
                    ? 'border-[var(--accent-mint)] bg-[var(--accent-mint-soft)] text-[var(--accent-mint-ink)]'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-[var(--ink-secondary)]'
                }`}
              >
                {p.label}
              </button>
            );
          })}
        </div>
        <Input
          id={id}
          type="text"
          inputMode={inputMode}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="text-center font-mono tabular-nums"
        />
      </div>
    </div>
  );
}
