import type { PinnedLiftDto, RoutineSummary, UnitPref } from '@kilo/shared';
import { ArrowDown, ArrowUp, Check, ChevronRight, GripVertical } from 'lucide-react';
import type { PointerEvent } from 'react';
import { Link } from 'react-router-dom';
import { formatCompactLastSets, liftStatusPill } from '@/components/lifts/LiftStatusBadge';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { EquipmentIcon } from '@/components/visuals/EquipmentIcon';
import { formatMuscleLabel } from '@/lib/utils';

interface PinnedLiftRowProps {
  lift: PinnedLiftDto;
  index: number;
  totalCount: number;
  unit: UnitPref;
  doneToday: boolean;
  isReorderActive: boolean;
  reordering: boolean;
  isDragging?: boolean;
  isAnyDragging?: boolean;
  dragOffsetY?: number;
  itemRef?: (node: HTMLElement | null) => void;
  onMoveLift: (fromIndex: number, toIndex: number) => void;
  onPointerDown?: (event: PointerEvent<HTMLLIElement>) => void;
  onPointerMove?: (event: PointerEvent<HTMLLIElement>) => void;
  onPointerUp?: (event: PointerEvent<HTMLLIElement>) => void;
  onPointerCancel?: (event: PointerEvent<HTMLLIElement>) => void;
}

export function PinnedLiftRow({
  lift,
  index,
  totalCount,
  unit,
  doneToday,
  isReorderActive,
  reordering,
  isDragging = false,
  isAnyDragging = false,
  dragOffsetY = 0,
  itemRef,
  onMoveLift,
  onPointerDown,
  onPointerMove,
  onPointerUp,
  onPointerCancel,
}: PinnedLiftRowProps) {
  const rowContent = (
    <Card
      className={`flex items-center justify-between gap-3 py-3 transition-[border-color,box-shadow,opacity] ${
        isDragging
          ? 'border-[var(--accent-mint)] shadow-2xl ring-2 ring-[var(--accent-mint)]/35'
          : isAnyDragging
            ? 'opacity-80'
            : 'hover:border-[var(--border-strong)]'
      } ${doneToday && !isDragging ? 'border-emerald-500/30' : ''}`}
    >
      <div className="flex min-w-0 items-center gap-3">
        {isReorderActive ? (
          <GripVertical
            className={`h-5 w-5 shrink-0 transition-colors ${
              isDragging ? 'text-[var(--accent-mint)]' : 'text-[var(--ink-muted)]'
            }`}
          />
        ) : null}
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[var(--bg-elevated)] text-[var(--ink-secondary)]">
          <EquipmentIcon equipment={lift.equipment} />
        </div>
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-[var(--ink-primary)]">
            {lift.exerciseName}
          </p>
          <p className="mt-0.5 truncate text-xs tabular-nums text-[var(--ink-muted)]">
            {formatMuscleLabel(lift.primaryMuscle)} &bull; {formatCompactLastSets(lift, unit)}
          </p>
        </div>
      </div>

      {isReorderActive ? (
        <div className="flex shrink-0 items-center gap-1">
          <Button
            variant="secondary"
            size="icon"
            aria-label={`Move ${lift.exerciseName} up`}
            disabled={index === 0 || reordering || isAnyDragging}
            onClick={() => onMoveLift(index, index - 1)}
          >
            <ArrowUp className="h-4 w-4" />
          </Button>
          <Button
            variant="secondary"
            size="icon"
            aria-label={`Move ${lift.exerciseName} down`}
            disabled={index === totalCount - 1 || reordering || isAnyDragging}
            onClick={() => onMoveLift(index, index + 1)}
          >
            <ArrowDown className="h-4 w-4" />
          </Button>
        </div>
      ) : (
        <div className="flex shrink-0 items-center gap-1.5">
          {doneToday ? (
            <Badge variant="emerald">
              <Check className="h-3 w-3" />
              Today
            </Badge>
          ) : null}
          {liftStatusPill(lift, unit)}
          <ChevronRight className="h-4 w-4 text-[var(--ink-muted)]" />
        </div>
      )}
    </Card>
  );

  if (isReorderActive) {
    return (
      <li
        ref={itemRef}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerCancel}
        style={
          isDragging
            ? {
                transform: `translate3d(0, ${dragOffsetY}px, 0) scale(1.02)`,
              }
            : undefined
        }
        className={`relative select-none touch-none ${
          isDragging ? 'z-20 cursor-grabbing' : 'z-0 cursor-grab'
        }`}
      >
        {rowContent}
      </li>
    );
  }

  return (
    <li>
      <Link to={`/exercises/${lift.exerciseId}`} className="block">
        {rowContent}
      </Link>
    </li>
  );
}

interface UnpinnedRoutineLiftRowProps {
  exercise: RoutineSummary['exercises'][number];
  doneToday: boolean;
}

export function UnpinnedRoutineLiftRow({ exercise, doneToday }: UnpinnedRoutineLiftRowProps) {
  return (
    <li>
      <Link to={`/exercises/${exercise.exerciseId}`} className="block">
        <Card
          className={`flex items-center justify-between gap-3 py-3 transition-colors hover:border-[var(--border-strong)] ${
            doneToday ? 'border-emerald-500/30' : ''
          }`}
        >
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[var(--bg-elevated)] text-[var(--ink-secondary)]">
              <EquipmentIcon equipment={exercise.equipment} />
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-[var(--ink-primary)]">
                {exercise.exerciseName}
              </p>
              <p className="mt-0.5 truncate text-xs tabular-nums text-[var(--ink-muted)]">
                {formatMuscleLabel(exercise.primaryMuscle)} &bull; {exercise.targetSets}×
                {exercise.repMin}–{exercise.repMax}
              </p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            {doneToday ? (
              <Badge variant="emerald">
                <Check className="h-3 w-3" />
                Today
              </Badge>
            ) : null}
            <ChevronRight className="h-4 w-4 text-[var(--ink-muted)]" />
          </div>
        </Card>
      </Link>
    </li>
  );
}
