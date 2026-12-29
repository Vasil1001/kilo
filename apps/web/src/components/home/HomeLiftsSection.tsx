import type { PinnedLiftDto, RoutineSummary, UnitPref } from '@kilo/shared';
import { Plus } from 'lucide-react';
import { useCallback, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { HomeRoutinesList } from '@/components/home/HomeRoutinesList';
import { HomeSelectedRoutinePanel } from '@/components/home/HomeSelectedRoutinePanel';
import { PinnedLiftRow } from '@/components/home/PinnedLiftRow';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { useSortableList } from '@/hooks/use-sortable-list';

export type HomeFilterTab = 'all' | 'ready' | 'routines' | `routine:${string}`;

interface HomeLiftsSectionProps {
  activeTab: HomeFilterTab;
  onSelectTab: (tab: HomeFilterTab) => void;
  lifts: PinnedLiftDto[];
  liftsLoading: boolean;
  readyToBumpLifts: PinnedLiftDto[];
  routines: RoutineSummary[] | undefined;
  routinesLoading: boolean;
  loggedTodayIds: Set<string>;
  unit: UnitPref;
  reordering: boolean;
  reorderError: unknown;
  launchingId: string | null;
  archiving: boolean;
  onReorderLifts: (orderedExerciseIds: string[]) => void;
  onOpenEditMyLifts: () => void;
  onLaunchRoutine: (routineId: string) => void;
  onArchiveRoutine: (routineId: string) => Promise<unknown>;
}

const getLiftKey = (lift: PinnedLiftDto) => lift.exerciseId;

export function HomeLiftsSection({
  activeTab,
  onSelectTab,
  lifts,
  liftsLoading,
  readyToBumpLifts,
  routines,
  routinesLoading,
  loggedTodayIds,
  unit,
  reordering,
  reorderError,
  launchingId,
  archiving,
  onReorderLifts,
  onOpenEditMyLifts,
  onLaunchRoutine,
  onArchiveRoutine,
}: HomeLiftsSectionProps) {
  const [reorderMode, setReorderMode] = useState(false);

  const selectedRoutine = useMemo(() => {
    if (!activeTab.startsWith('routine:') || !routines) return null;
    const id = activeTab.slice('routine:'.length);
    return routines.find((r) => r.id === id) ?? null;
  }, [activeTab, routines]);

  const pinnedByExerciseId = useMemo(() => new Map(lifts.map((l) => [l.exerciseId, l])), [lifts]);

  const selectTab = (tab: HomeFilterTab) => {
    onSelectTab(tab);
    setReorderMode(false);
  };

  const pillClass = (selected: boolean) =>
    `min-h-11 shrink-0 rounded-full border px-3.5 text-xs font-semibold transition-colors cursor-pointer ${
      selected
        ? 'border-[var(--contrast-bg)] bg-[var(--contrast-bg)] text-[var(--contrast-ink)]'
        : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
    }`;

  const visibleLifts = activeTab === 'ready' ? readyToBumpLifts : lifts;
  const isReorderActive = reorderMode && activeTab === 'all';

  const commitOrder = useCallback(
    (orderedIds: string[]) => {
      onReorderLifts(orderedIds);
    },
    [onReorderLifts],
  );

  const {
    orderedItems,
    activeKey,
    dragOffsetY,
    registerItem,
    moveIndex,
    handlePointerDown,
    handlePointerMove,
    finishDrag,
  } = useSortableList({
    items: visibleLifts,
    getKey: getLiftKey,
    enabled: isReorderActive,
    onCommitOrder: commitOrder,
  });

  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-bold tracking-tight">My Lifts</h2>
          <p className="text-xs text-[var(--ink-muted)]">
            {isReorderActive
              ? 'Drag any lift card into place or use the arrows.'
              : 'Tap a lift to log sets right beside your previous session.'}
          </p>
        </div>
        {activeTab === 'all' ? (
          <div className="flex items-center gap-1.5">
            {lifts.length > 1 ? (
              <Button
                variant={reorderMode ? 'primary' : 'secondary'}
                size="sm"
                onClick={() => setReorderMode((r) => !r)}
              >
                {reorderMode ? 'Done' : 'Reorder'}
              </Button>
            ) : null}
            <Button variant="secondary" size="sm" onClick={onOpenEditMyLifts}>
              Edit
            </Button>
          </div>
        ) : activeTab === 'routines' ? (
          <Link to="/routines/new">
            <Button variant="secondary" size="sm">
              <Plus className="h-4 w-4" />
              New
            </Button>
          </Link>
        ) : null}
      </div>

      <div className="-mx-1 flex items-center gap-1.5 overflow-x-auto px-1 pb-1">
        <button
          type="button"
          onClick={() => selectTab('all')}
          className={pillClass(activeTab === 'all')}
        >
          All ({lifts.length})
        </button>

        {readyToBumpLifts.length > 0 ? (
          <button
            type="button"
            onClick={() => selectTab('ready')}
            className={pillClass(activeTab === 'ready')}
          >
            Ready to bump ({readyToBumpLifts.length})
          </button>
        ) : null}

        {(routines ?? []).map((routine) => {
          const tabKey: HomeFilterTab = `routine:${routine.id}`;
          return (
            <button
              key={routine.id}
              type="button"
              onClick={() => selectTab(tabKey)}
              className={pillClass(activeTab === tabKey)}
            >
              {routine.name}
            </button>
          );
        })}

        <button
          type="button"
          onClick={() => selectTab('routines')}
          className={pillClass(activeTab === 'routines')}
        >
          Routines ({routines?.length ?? 0})
        </button>
      </div>

      {reorderError ? (
        <div className="rounded-2xl border border-rose-500/30 bg-[var(--accent-rose-soft)] p-3 text-xs text-[var(--accent-rose-ink)]">
          {reorderError instanceof Error ? reorderError.message : 'Unable to save lift order'}
        </div>
      ) : null}

      {activeTab === 'routines' ? (
        <HomeRoutinesList
          routines={routines}
          isLoading={routinesLoading}
          launchingId={launchingId}
          archiving={archiving}
          onLaunchRoutine={onLaunchRoutine}
          onArchiveRoutine={onArchiveRoutine}
        />
      ) : selectedRoutine ? (
        <HomeSelectedRoutinePanel
          routine={selectedRoutine}
          pinnedByExerciseId={pinnedByExerciseId}
          loggedTodayIds={loggedTodayIds}
          unit={unit}
          reordering={reordering}
          launchingId={launchingId}
          onLaunchRoutine={onLaunchRoutine}
          onMoveLift={moveIndex}
        />
      ) : liftsLoading ? (
        <div className="space-y-2.5">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-20 animate-pulse rounded-[24px] bg-[var(--bg-surface)]" />
          ))}
        </div>
      ) : orderedItems.length > 0 ? (
        <ul className="space-y-2.5">
          {orderedItems.map((lift, idx) => (
            <PinnedLiftRow
              key={lift.exerciseId}
              lift={lift}
              index={idx}
              totalCount={orderedItems.length}
              unit={unit}
              doneToday={loggedTodayIds.has(lift.exerciseId)}
              isReorderActive={isReorderActive}
              reordering={reordering}
              isDragging={activeKey === lift.exerciseId}
              isAnyDragging={activeKey !== null}
              dragOffsetY={activeKey === lift.exerciseId ? dragOffsetY : 0}
              itemRef={registerItem(lift.exerciseId)}
              onMoveLift={moveIndex}
              onPointerDown={(e) => handlePointerDown(lift.exerciseId, e)}
              onPointerMove={handlePointerMove}
              onPointerUp={finishDrag}
              onPointerCancel={finishDrag}
            />
          ))}
        </ul>
      ) : (
        <Card className="py-8 text-center">
          <p className="text-sm font-semibold text-[var(--ink-primary)]">No pinned lifts yet</p>
          <p className="mt-1 text-xs text-[var(--ink-muted)]">
            Pin your go-to gym machines for instant 1-tap logging.
          </p>
          <Button className="mt-4" onClick={onOpenEditMyLifts}>
            <Plus className="h-4 w-4" />
            Pick My Lifts
          </Button>
        </Card>
      )}
    </section>
  );
}
