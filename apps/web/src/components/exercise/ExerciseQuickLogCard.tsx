import type {
  ExerciseDto,
  ExerciseOverviewResponse,
  LastSessionSummary,
  UnitPref,
} from '@kilo/shared';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Copy,
  Minus,
  Plus,
  SlidersHorizontal,
} from 'lucide-react';
import { type QuickLogSet, QuickLogSetRow } from '@/components/exercise/QuickLogSetRow';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { computeBarbellPlatesPerSide } from '@/lib/barbell-plates';
import { formatDisplayWeight, formatShortDate, formatVolume } from '@/lib/utils';

export type { QuickLogSet };

interface ExerciseQuickLogCardProps {
  exercise: ExerciseDto;
  prescription: ExerciseOverviewResponse['prescription'];
  lastSession: LastSessionSummary | null;
  unit: UnitPref;
  todaySets: QuickLogSet[];
  jointDiscomfort: boolean;
  showPlateCalc: boolean;
  tonnageMetrics: { todayKg: number; deltaPct: number | null };
  firstWorkingWeightKg: number;
  saveError: string | null;
  savedToast: string | null;
  savingBusy: boolean;
  completedCount: number;
  onApplySameAsLast: () => void;
  onApplyTargetSets: () => void;
  onOpenTargetSettings: () => void;
  onToggleJointDiscomfort: () => void;
  onTogglePlateCalc: () => void;
  onUpdateSetField: (setId: string, field: 'weightText' | 'repsText', value: string) => void;
  onToggleDone: (setId: string) => void;
  onAddSet: () => void;
  onRemoveLastSet: () => void;
  onOpenSwitcher: () => void;
  onSave: () => void;
}

export function ExerciseQuickLogCard({
  exercise,
  prescription,
  lastSession,
  unit,
  todaySets,
  jointDiscomfort,
  showPlateCalc,
  tonnageMetrics,
  firstWorkingWeightKg,
  saveError,
  savedToast,
  savingBusy,
  completedCount,
  onApplySameAsLast,
  onApplyTargetSets,
  onOpenTargetSettings,
  onToggleJointDiscomfort,
  onTogglePlateCalc,
  onUpdateSetField,
  onToggleDone,
  onAddSet,
  onRemoveLastSet,
  onOpenSwitcher,
  onSave,
}: ExerciseQuickLogCardProps) {
  return (
    <Card className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="text-base font-bold tracking-tight text-[var(--ink-primary)]">
            Previous vs Today
          </h2>
          <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs tabular-nums">
            <span className="text-[var(--ink-muted)]">
              {tonnageMetrics.todayKg > 0
                ? formatVolume(tonnageMetrics.todayKg, unit)
                : lastSession
                  ? `Last logged ${formatShortDate(lastSession.completedAt)}`
                  : 'Baseline sets'}
            </span>
            {tonnageMetrics.deltaPct !== null ? (
              <span
                className={
                  tonnageMetrics.deltaPct >= 0
                    ? 'font-semibold text-[var(--accent-mint-ink)]'
                    : 'font-medium text-[var(--ink-muted)]'
                }
              >
                {tonnageMetrics.deltaPct >= 0 ? '↑' : '↓'} {Math.abs(tonnageMetrics.deltaPct)}% vs
                last
              </span>
            ) : null}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {lastSession && lastSession.sets.length > 0 ? (
            <Button variant="secondary" size="sm" onClick={onApplySameAsLast}>
              <Copy className="h-3.5 w-3.5" />
              Same as Last
            </Button>
          ) : null}
          <Button variant="secondary" size="sm" onClick={onApplyTargetSets}>
            Use Target
          </Button>
        </div>
      </div>

      {/* Target Settings, Joint Discomfort & Optional Barbell Plate Calculator Controls */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={onOpenTargetSettings}
          className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3.5 text-xs font-semibold tabular-nums text-[var(--ink-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)] cursor-pointer"
        >
          <SlidersHorizontal className="h-3.5 w-3.5 text-[var(--accent-mint)]" />
          {prescription.targetSets}×{prescription.repMin}–{prescription.repMax} &bull; +
          {formatDisplayWeight(prescription.weightIncrementKg, unit)} &bull;{' '}
          {prescription.restSeconds}s
        </button>

        <button
          type="button"
          onClick={onToggleJointDiscomfort}
          className={`inline-flex min-h-11 items-center gap-2 rounded-full border px-3.5 text-xs font-semibold transition-colors cursor-pointer ${
            jointDiscomfort
              ? 'border-amber-500/40 bg-[var(--accent-amber-soft)] text-[var(--accent-amber-ink)]'
              : 'border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
          }`}
        >
          <AlertTriangle className="h-3.5 w-3.5" />
          Joints felt rough
        </button>

        {exercise.equipment === 'barbell' ? (
          <button
            type="button"
            onClick={onTogglePlateCalc}
            className={`inline-flex min-h-11 items-center gap-1.5 rounded-full border px-3.5 text-xs font-semibold transition-colors cursor-pointer ${
              showPlateCalc
                ? 'border-[var(--accent-blue)] bg-[var(--accent-blue-soft)] text-[var(--accent-blue-ink)]'
                : 'border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
            }`}
          >
            Plates
          </button>
        ) : null}
      </div>

      {showPlateCalc && exercise.equipment === 'barbell' ? (
        <div className="rounded-2xl bg-[var(--bg-elevated)] px-3.5 py-2.5 text-xs text-[var(--ink-secondary)]">
          <span className="font-semibold text-[var(--ink-primary)]">Barbell load: </span>
          <span className="tabular-nums">
            {computeBarbellPlatesPerSide(firstWorkingWeightKg, unit)}
          </span>
        </div>
      ) : null}

      {/* Column Header */}
      <div className="grid grid-cols-[22px_minmax(68px,1fr)_72px_54px_44px] items-center gap-1.5 px-1.5 text-center text-[11px] font-semibold text-[var(--ink-muted)]">
        <span>#</span>
        <span className="text-left">Previous</span>
        <span>Weight ({unit})</span>
        <span>Reps</span>
        <span>Done</span>
      </div>

      <div className="space-y-2">
        {todaySets.map((row, idx) => (
          <QuickLogSetRow
            key={row.id}
            index={idx}
            row={row}
            prevSet={lastSession?.sets[idx]}
            unit={unit}
            onUpdateField={(field, value) => onUpdateSetField(row.id, field, value)}
            onToggleDone={() => onToggleDone(row.id)}
          />
        ))}
      </div>

      <div className="flex items-center gap-2">
        <Button variant="secondary" size="sm" className="flex-1" onClick={onAddSet}>
          <Plus className="h-4 w-4" />
          Add Set
        </Button>
        {todaySets.length > 1 ? (
          <Button variant="ghost" size="sm" onClick={onRemoveLastSet}>
            <Minus className="h-4 w-4" />
            Remove
          </Button>
        ) : null}
      </div>

      {saveError ? (
        <div className="rounded-2xl border border-rose-500/30 bg-[var(--accent-rose-soft)] p-3 text-xs text-[var(--accent-rose-ink)]">
          {saveError}
        </div>
      ) : null}

      {savedToast ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-emerald-500/30 bg-[var(--accent-mint-soft)] p-3 text-xs font-semibold text-[var(--accent-mint-ink)]">
          <span className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            {savedToast}
          </span>
          <button
            type="button"
            onClick={onOpenSwitcher}
            className="inline-flex min-h-11 items-center gap-1 rounded-full bg-[var(--accent-mint)] px-3.5 text-xs font-bold text-[#04140d] transition-opacity hover:opacity-90 cursor-pointer"
          >
            Next Lift
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      ) : null}

      <Button
        variant="contrast"
        size="lg"
        className="w-full"
        disabled={savingBusy}
        onClick={onSave}
      >
        {savingBusy
          ? 'Saving Lift...'
          : completedCount > 0
            ? `Save ${completedCount} Completed Set${completedCount === 1 ? '' : 's'}`
            : 'Save All Sets'}
      </Button>
    </Card>
  );
}
