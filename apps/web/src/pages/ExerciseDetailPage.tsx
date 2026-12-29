import { ANALYTICS_RANGES, type AnalyticsRange, type UnitPref } from '@kilo/shared';
import { useMemo, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ExerciseDetailHeader } from '@/components/exercise/ExerciseDetailHeader';
import {
  type ChartMetric,
  ExerciseProgressChart,
} from '@/components/exercise/ExerciseProgressChart';
import { ExerciseQuickLogCard } from '@/components/exercise/ExerciseQuickLogCard';
import { ExerciseRecentSessionsCard } from '@/components/exercise/ExerciseRecentSessionsCard';
import { ExerciseSwapSheet } from '@/components/exercise/ExerciseSwapSheet';
import { ExerciseTargetSettingsSheet } from '@/components/exercise/ExerciseTargetSettingsSheet';
import { LiftSwitcherSheet } from '@/components/lifts/LiftSwitcherSheet';
import { PrCelebrationModal } from '@/components/workout/PrCelebrationModal';
import {
  useExerciseAnalytics,
  useExerciseHistory,
  useExerciseOverview,
  useExercises,
  useMe,
  useMyLifts,
  usePutMyLifts,
  useSessions,
} from '@/hooks/queries';
import { useExerciseQuickLog } from '@/hooks/use-exercise-quick-log';
import { useRestTimer } from '@/hooks/use-rest-timer';
import { getLoggedTodayExerciseIds } from '@/lib/home-metrics';

export function ExerciseDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const rangeParam = searchParams.get('range') ?? '90d';
  const range: AnalyticsRange = (ANALYTICS_RANGES as readonly string[]).includes(rangeParam)
    ? (rangeParam as AnalyticsRange)
    : '90d';

  const metricParam = searchParams.get('metric') ?? 'e1rm';
  const metric: ChartMetric =
    metricParam === 'weight' || metricParam === 'volume' ? metricParam : 'e1rm';

  const { data: user } = useMe();
  const unit: UnitPref = user?.unitPref ?? 'kg';

  const { data: overview, isLoading: overviewLoading } = useExerciseOverview(id);
  const { data: analytics, isLoading: analyticsLoading } = useExerciseAnalytics(id, range);
  const { data: history } = useExerciseHistory(id ?? null, 10);
  const { data: myLifts } = useMyLifts();
  const { data: allExercises } = useExercises();
  const { data: recentSessionsRes } = useSessions({ limit: 20, status: 'completed' });

  const putMyLiftsMutation = usePutMyLifts();
  const { isRunning: restRunning, remainingSeconds } = useRestTimer();
  const quickLog = useExerciseQuickLog(id, overview, unit);

  const [swapOpen, setSwapOpen] = useState(false);
  const [switcherOpen, setSwitcherOpen] = useState(false);
  const [targetOpen, setTargetOpen] = useState(false);
  const [showPlateCalc, setShowPlateCalc] = useState(false);
  const [pinError, setPinError] = useState<string | null>(null);

  const loggedTodayIds = useMemo(
    () => getLoggedTodayExerciseIds(recentSessionsRes?.data ?? []),
    [recentSessionsRes],
  );

  const setParam = (key: string, val: string) => {
    const next = new URLSearchParams(searchParams);
    next.set(key, val);
    setSearchParams(next, { replace: true });
  };

  const handleTogglePin = async () => {
    if (!overview || !myLifts) return;
    setPinError(null);
    const currentIds = myLifts.map((l) => l.exerciseId);
    const exists = currentIds.includes(overview.exercise.id);
    const nextIds = exists
      ? currentIds.filter((exId) => exId !== overview.exercise.id)
      : [...currentIds, overview.exercise.id];
    try {
      await putMyLiftsMutation.mutateAsync({
        lifts: nextIds.map((exerciseId) => ({ exerciseId })),
      });
    } catch (err) {
      setPinError(err instanceof Error ? err.message : 'Unable to update pinned lifts right now.');
    }
  };

  if (overviewLoading || !overview) {
    return (
      <div className="space-y-4">
        <div className="h-12 w-48 animate-pulse rounded-2xl bg-[var(--bg-surface)]" />
        <div className="h-64 animate-pulse rounded-[24px] bg-[var(--bg-surface)]" />
        <div className="h-44 animate-pulse rounded-[24px] bg-[var(--bg-surface)]" />
      </div>
    );
  }

  const { exercise, isPinned, lastSession, alternatives } = overview;

  return (
    <div className="space-y-4">
      <ExerciseDetailHeader
        overview={overview}
        hasMyLifts={Boolean(myLifts)}
        pinPending={putMyLiftsMutation.isPending}
        pinError={pinError}
        restRunning={restRunning}
        remainingSeconds={remainingSeconds}
        onBack={() => navigate(-1)}
        onOpenSwitcher={() => setSwitcherOpen(true)}
        onOpenSwap={() => setSwapOpen(true)}
        onTogglePin={() => void handleTogglePin()}
      />

      <ExerciseQuickLogCard
        exercise={exercise}
        prescription={overview.prescription}
        lastSession={lastSession}
        unit={unit}
        todaySets={quickLog.todaySets}
        jointDiscomfort={quickLog.jointDiscomfort}
        showPlateCalc={showPlateCalc}
        tonnageMetrics={quickLog.tonnageMetrics}
        firstWorkingWeightKg={quickLog.firstWorkingWeightKg}
        saveError={quickLog.saveError}
        savedToast={quickLog.savedToast}
        savingBusy={quickLog.savingBusy}
        completedCount={quickLog.completedCount}
        onApplySameAsLast={quickLog.applySameAsLast}
        onApplyTargetSets={quickLog.applyTargetSets}
        onOpenTargetSettings={() => setTargetOpen(true)}
        onToggleJointDiscomfort={quickLog.toggleJointDiscomfort}
        onTogglePlateCalc={() => setShowPlateCalc((v) => !v)}
        onUpdateSetField={quickLog.updateSetField}
        onToggleDone={quickLog.toggleDone}
        onAddSet={quickLog.addSet}
        onRemoveLastSet={quickLog.removeLastSet}
        onOpenSwitcher={() => setSwitcherOpen(true)}
        onSave={() => void quickLog.saveQuickLog()}
      />

      <ExerciseProgressChart
        analytics={analytics}
        isLoading={analyticsLoading}
        metric={metric}
        range={range}
        unit={unit}
        onChangeMetric={(m) => setParam('metric', m)}
        onChangeRange={(r) => setParam('range', r)}
      />

      <ExerciseRecentSessionsCard analytics={analytics} history={history} unit={unit} />

      <ExerciseSwapSheet
        open={swapOpen}
        onClose={() => setSwapOpen(false)}
        exercise={exercise}
        alternatives={alternatives}
        unit={unit}
        onSelectAlternative={(altId) => {
          setSwapOpen(false);
          navigate(`/exercises/${altId}`);
        }}
      />

      <LiftSwitcherSheet
        open={switcherOpen}
        onClose={() => setSwitcherOpen(false)}
        myLifts={myLifts ?? []}
        allExercises={allExercises ?? []}
        unit={unit}
        loggedTodayIds={loggedTodayIds}
        currentExerciseId={exercise.id}
      />

      <ExerciseTargetSettingsSheet
        open={targetOpen}
        onClose={() => setTargetOpen(false)}
        exercise={exercise}
        prescription={overview.prescription}
        isPinned={isPinned}
        myLifts={myLifts}
        unit={unit}
        isSaving={putMyLiftsMutation.isPending}
        onSaveLifts={(body) => putMyLiftsMutation.mutateAsync(body)}
      />

      <PrCelebrationModal
        result={quickLog.prModalResult}
        unit={unit}
        actionLabel="Continue"
        onClose={quickLog.clearPrModal}
      />
    </div>
  );
}
