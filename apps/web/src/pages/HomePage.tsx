import type { RoutineDetail, UnitPref } from '@kilo/shared';
import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { HomeDashboardHero } from '@/components/home/HomeDashboardHero';
import { type HomeFilterTab, HomeLiftsSection } from '@/components/home/HomeLiftsSection';
import { HomeOnboardingView } from '@/components/home/HomeOnboardingView';
import { LiftSwitcherSheet } from '@/components/lifts/LiftSwitcherSheet';
import { MyLiftsPickerSheet, RECOMMENDED_GYM_PRESET_NAMES } from '@/components/lifts/MyLiftsPicker';
import {
  useAnalyticsSummary,
  useArchiveRoutine,
  useExercises,
  useMe,
  useMuscleVolume,
  useMyLifts,
  usePutMyLifts,
  useReorderMyLifts,
  useRoutines,
  useSessions,
  useStartSession,
  useUpdateProfile,
} from '@/hooks/queries';
import { apiFetch } from '@/lib/api-client';
import {
  computeWeeklySetMetrics,
  formatWeeklyTargetCaption,
  getLoggedTodayExerciseIds,
  selectHeroCoaching,
} from '@/lib/home-metrics';
import { useWorkoutDraftStore } from '@/stores/workout-draft.store';

export function HomePage() {
  const navigate = useNavigate();
  const { data: user } = useMe();
  const { data: myLifts, isLoading: myLiftsLoading } = useMyLifts();
  const { data: allExercises } = useExercises();
  const { data: routines, isLoading: routinesLoading } = useRoutines();
  const { data: recentSessionsRes } = useSessions({ limit: 20, status: 'completed' });
  const { data: summary } = useAnalyticsSummary();
  const { data: weeklyVolume } = useMuscleVolume(4);

  const putMyLiftsMutation = usePutMyLifts();
  const reorderMutation = useReorderMyLifts();
  const updateProfileMutation = useUpdateProfile();
  const startSessionMutation = useStartSession();
  const archiveRoutineMutation = useArchiveRoutine();

  const activeSessionId = useWorkoutDraftStore((s) => s.sessionId);
  const activeSessionName = useWorkoutDraftStore((s) => s.sessionName);

  const [activeTab, setActiveTab] = useState<HomeFilterTab>('all');
  const [editLiftsOpen, setEditLiftsOpen] = useState(false);
  const [switcherOpen, setSwitcherOpen] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [onboardingInitialized, setOnboardingInitialized] = useState(false);
  const [launchingId, setLaunchingId] = useState<string | null>(null);
  const [launchError, setLaunchError] = useState<string | null>(null);
  const [liftsSaveError, setLiftsSaveError] = useState<string | null>(null);

  const unit: UnitPref = user?.unitPref ?? 'kg';
  const lifts = myLifts ?? [];
  const completedSessions = recentSessionsRes?.data ?? [];

  const loggedTodayIds = useMemo(
    () => getLoggedTodayExerciseIds(completedSessions),
    [completedSessions],
  );

  const needsOnboarding =
    Boolean(user) &&
    !user?.isDemo &&
    !user?.hasCompletedOnboarding &&
    !myLiftsLoading &&
    lifts.length === 0;

  useEffect(() => {
    if (!needsOnboarding || onboardingInitialized || !allExercises || allExercises.length === 0) {
      return;
    }
    const byLower = new Map(allExercises.map((e) => [e.name.toLowerCase(), e.id]));
    const presetIds = RECOMMENDED_GYM_PRESET_NAMES.map((name) =>
      byLower.get(name.toLowerCase()),
    ).filter((id): id is string => Boolean(id));
    setSelectedIds(presetIds);
    setOnboardingInitialized(true);
  }, [needsOnboarding, onboardingInitialized, allExercises]);

  useEffect(() => {
    if (!activeTab.startsWith('routine:')) return;
    const targetId = activeTab.slice('routine:'.length);
    if (routines && !routines.some((r) => r.id === targetId)) {
      setActiveTab('all');
    }
  }, [activeTab, routines]);

  const weeklySetMetrics = useMemo(
    () => computeWeeklySetMetrics(weeklyVolume, lifts.length),
    [weeklyVolume, lifts.length],
  );

  const readyToBumpLifts = useMemo(
    () => lifts.filter((l) => l.nextTarget.action === 'INCREASE_WEIGHT'),
    [lifts],
  );

  const heroCoaching = useMemo(
    () => selectHeroCoaching(lifts, readyToBumpLifts, unit),
    [lifts, readyToBumpLifts, unit],
  );

  const targetCaption = formatWeeklyTargetCaption(weeklySetMetrics);

  const openEditMyLifts = () => {
    setSelectedIds(lifts.map((l) => l.exerciseId));
    setLiftsSaveError(null);
    setEditLiftsOpen(true);
  };

  const handleSaveMyLifts = async (ids: string[]) => {
    setLiftsSaveError(null);
    try {
      await putMyLiftsMutation.mutateAsync({
        lifts: ids.map((exerciseId) => ({ exerciseId })),
      });
      setEditLiftsOpen(false);
    } catch (err) {
      setLiftsSaveError(err instanceof Error ? err.message : 'Unable to save My Lifts');
    }
  };

  const handleSkipOnboarding = async () => {
    setLiftsSaveError(null);
    try {
      await updateProfileMutation.mutateAsync({ hasCompletedOnboarding: true });
    } catch (err) {
      setLiftsSaveError(err instanceof Error ? err.message : 'Unable to skip onboarding right now');
    }
  };

  const handleReorderLifts = (orderedExerciseIds: string[]) => {
    if (reorderMutation.isPending) return;
    if (orderedExerciseIds.length !== lifts.length) return;
    reorderMutation.mutate({ exerciseIds: orderedExerciseIds });
  };

  const handleLaunchRoutine = async (routineId: string) => {
    setLaunchError(null);
    setLaunchingId(routineId);
    try {
      const detail = await apiFetch<RoutineDetail>(`/routines/${routineId}`);
      const session = await startSessionMutation.mutateAsync({
        routineId: detail.id,
        name: detail.name,
        isDeload: false,
      });
      useWorkoutDraftStore.getState().startFromRoutine(session.id, detail);
      navigate('/workout');
    } catch (err) {
      setLaunchError(err instanceof Error ? err.message : 'Unable to start workout');
    } finally {
      setLaunchingId(null);
    }
  };

  const handleQuickWorkout = async () => {
    setLaunchError(null);
    setLaunchingId('quick');
    try {
      const session = await startSessionMutation.mutateAsync({
        name: 'Quick Workout',
        isDeload: false,
      });
      useWorkoutDraftStore.getState().startQuickWorkout(session.id, session.name);
      navigate('/workout');
    } catch (err) {
      setLaunchError(err instanceof Error ? err.message : 'Unable to start quick workout');
    } finally {
      setLaunchingId(null);
    }
  };

  if (needsOnboarding) {
    return (
      <HomeOnboardingView
        exercises={allExercises ?? []}
        selectedIds={selectedIds}
        onChangeSelectedIds={setSelectedIds}
        onSave={() => void handleSaveMyLifts(selectedIds)}
        saving={putMyLiftsMutation.isPending || updateProfileMutation.isPending}
        error={liftsSaveError}
        onSkip={() => void handleSkipOnboarding()}
      />
    );
  }

  return (
    <div className="space-y-5">
      <HomeDashboardHero
        activeSessionId={activeSessionId}
        activeSessionName={activeSessionName}
        onResumeWorkout={() => navigate('/workout')}
        onQuickWorkout={() => void handleQuickWorkout()}
        launchingBusy={launchingId !== null}
        onOpenSwitcher={() => setSwitcherOpen(true)}
        onOpenEditMyLifts={openEditMyLifts}
        heroCoaching={heroCoaching}
        weeklySetMetrics={weeklySetMetrics}
        targetCaption={targetCaption}
        completedSessions={completedSessions}
        unit={unit}
        summary={summary}
        liftsCount={lifts.length}
        readyToBumpLifts={readyToBumpLifts}
        loggedTodayCount={loggedTodayIds.size}
        launchError={launchError}
      />

      <HomeLiftsSection
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        lifts={lifts}
        liftsLoading={myLiftsLoading}
        readyToBumpLifts={readyToBumpLifts}
        routines={routines}
        routinesLoading={routinesLoading}
        loggedTodayIds={loggedTodayIds}
        unit={unit}
        reordering={reorderMutation.isPending}
        reorderError={reorderMutation.error}
        launchingId={launchingId}
        archiving={archiveRoutineMutation.isPending}
        onReorderLifts={handleReorderLifts}
        onOpenEditMyLifts={openEditMyLifts}
        onLaunchRoutine={(routineId) => void handleLaunchRoutine(routineId)}
        onArchiveRoutine={(routineId) => archiveRoutineMutation.mutateAsync(routineId)}
      />

      <MyLiftsPickerSheet
        open={editLiftsOpen}
        onClose={() => setEditLiftsOpen(false)}
        exercises={allExercises ?? []}
        selectedIds={selectedIds}
        onChange={setSelectedIds}
        onSave={() => void handleSaveMyLifts(selectedIds)}
        saving={putMyLiftsMutation.isPending}
        error={liftsSaveError}
      />

      <LiftSwitcherSheet
        open={switcherOpen}
        onClose={() => setSwitcherOpen(false)}
        myLifts={lifts}
        allExercises={allExercises ?? []}
        unit={unit}
        loggedTodayIds={loggedTodayIds}
      />
    </div>
  );
}
