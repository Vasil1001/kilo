import type { RoutineDetail } from '@kilo/shared';
import {
  AlertTriangle,
  Dumbbell,
  Flame,
  Pencil,
  Play,
  Plus,
  Trash2,
  Trophy,
  Zap,
} from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardHeader, CardTitle } from '@/components/ui/card';
import {
  useAnalyticsSummary,
  useArchiveRoutine,
  useMe,
  useRoutines,
  useStartSession,
} from '@/hooks/queries';
import { apiFetch } from '@/lib/api-client';
import { formatVolume } from '@/lib/utils';
import { useWorkoutDraftStore } from '@/stores/workout-draft.store';

export function HomePage() {
  const navigate = useNavigate();
  const { data: user } = useMe();
  const { data: routines, isLoading: routinesLoading } = useRoutines();
  const { data: summary } = useAnalyticsSummary();
  const startSessionMutation = useStartSession();
  const archiveRoutineMutation = useArchiveRoutine();

  const activeSessionId = useWorkoutDraftStore((s) => s.sessionId);
  const activeSessionName = useWorkoutDraftStore((s) => s.sessionName);
  const [launchingId, setLaunchingId] = useState<string | null>(null);
  const [confirmArchiveId, setConfirmArchiveId] = useState<string | null>(null);
  const [launchError, setLaunchError] = useState<string | null>(null);

  const unit = user?.unitPref ?? 'kg';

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

  return (
    <div className="space-y-5">
      {activeSessionId ? (
        <Card className="border-emerald-500/40 bg-emerald-500/10">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-emerald-300">
                Workout In Progress
              </p>
              <p className="text-base font-bold text-zinc-50">
                {activeSessionName || 'Active Session'}
              </p>
            </div>
            <Button onClick={() => navigate('/workout')}>
              <Play className="h-4 w-4" />
              Resume
            </Button>
          </div>
        </Card>
      ) : null}

      {summary?.systemicDeloadSuggested && summary.deloadRecommendation ? (
        <Card className="border-amber-500/35 bg-amber-500/10">
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-400" />
            <div className="space-y-1">
              <p className="text-sm font-semibold text-amber-200">Deload Recommended</p>
              <p className="text-xs leading-relaxed text-amber-100/80">
                {summary.deloadRecommendation}
              </p>
            </div>
          </div>
        </Card>
      ) : null}

      <div className="grid grid-cols-3 gap-2.5">
        <Card className="p-3.5">
          <div className="flex items-center gap-1.5 text-xs text-zinc-400">
            <Flame className="h-3.5 w-3.5 text-emerald-400" />
            7d Sessions
          </div>
          <p className="mt-1 text-xl font-bold">{summary?.sessionsLast7Days ?? '—'}</p>
        </Card>
        <Card className="p-3.5">
          <div className="flex items-center gap-1.5 text-xs text-zinc-400">
            <Dumbbell className="h-3.5 w-3.5 text-emerald-400" />
            30d Volume
          </div>
          <p className="mt-1 text-lg font-bold">
            {summary ? formatVolume(summary.totalVolume30dKg, unit) : '—'}
          </p>
        </Card>
        <Card className="p-3.5">
          <div className="flex items-center gap-1.5 text-xs text-zinc-400">
            <Trophy className="h-3.5 w-3.5 text-amber-400" />
            Week Streak
          </div>
          <p className="mt-1 text-xl font-bold">
            {summary ? `${summary.continuousTrainingWeeksWithoutDeload}w` : '—'}
          </p>
        </Card>
      </div>

      {launchError ? (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-200">
          {launchError}
        </div>
      ) : null}

      <div className="flex items-center justify-between gap-2">
        <h2 className="text-lg font-bold tracking-tight">Your Routines</h2>
        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            onClick={handleQuickWorkout}
            disabled={launchingId !== null}
          >
            <Zap className="h-4 w-4 text-emerald-400" />
            Quick
          </Button>
          <Link to="/routines/new">
            <Button size="sm">
              <Plus className="h-4 w-4" />
              Routine
            </Button>
          </Link>
        </div>
      </div>

      {routinesLoading ? (
        <div className="space-y-3">
          {[1, 2].map((n) => (
            <div key={n} className="h-32 animate-pulse rounded-2xl bg-zinc-900/70" />
          ))}
        </div>
      ) : routines && routines.length > 0 ? (
        <div className="space-y-3">
          {routines.map((routine) => {
            const isConfirming = confirmArchiveId === routine.id;
            return (
              <Card key={routine.id} className="space-y-3">
                <CardHeader className="mb-0">
                  <div className="min-w-0">
                    <CardTitle className="truncate">{routine.name}</CardTitle>
                    {routine.notes ? (
                      <p className="mt-0.5 line-clamp-2 text-xs text-zinc-400">{routine.notes}</p>
                    ) : null}
                  </div>
                  <Badge variant="neutral">{routine.exerciseCount} lifts</Badge>
                </CardHeader>

                <div className="flex flex-wrap gap-1.5">
                  {routine.exercises.slice(0, 5).map((ex) => (
                    <span
                      key={ex.id}
                      className="rounded-lg bg-zinc-950 px-2.5 py-1 text-xs text-zinc-300"
                    >
                      {ex.exerciseName} • {ex.targetSets}×{ex.repMin}-{ex.repMax}
                    </span>
                  ))}
                  {routine.exercises.length > 5 ? (
                    <span className="rounded-lg bg-zinc-950 px-2.5 py-1 text-xs text-zinc-500">
                      +{routine.exercises.length - 5} more
                    </span>
                  ) : null}
                </div>

                <div className="flex items-center gap-2 pt-1">
                  <Button
                    className="flex-1"
                    onClick={() => handleLaunchRoutine(routine.id)}
                    disabled={launchingId !== null}
                  >
                    <Play className="h-4 w-4" />
                    {launchingId === routine.id ? 'Starting...' : 'Start Workout'}
                  </Button>

                  <Link to={`/routines/${routine.id}/edit`}>
                    <Button variant="outline" size="icon" aria-label={`Edit ${routine.name}`}>
                      <Pencil className="h-4 w-4" />
                    </Button>
                  </Link>

                  {isConfirming ? (
                    <Button
                      variant="danger"
                      size="sm"
                      onClick={async () => {
                        await archiveRoutineMutation.mutateAsync(routine.id);
                        setConfirmArchiveId(null);
                      }}
                      disabled={archiveRoutineMutation.isPending}
                    >
                      Archive?
                    </Button>
                  ) : (
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`Archive ${routine.name}`}
                      onClick={() => setConfirmArchiveId(routine.id)}
                    >
                      <Trash2 className="h-4 w-4 text-zinc-400" />
                    </Button>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      ) : (
        <Card className="py-10 text-center">
          <p className="text-sm font-medium text-zinc-300">No routines yet</p>
          <p className="mt-1 text-xs text-zinc-500">
            Create a routine or start a blank Quick Workout right now.
          </p>
          <div className="mt-4 flex justify-center gap-2">
            <Button variant="secondary" onClick={handleQuickWorkout}>
              <Zap className="h-4 w-4" />
              Quick Workout
            </Button>
            <Link to="/routines/new">
              <Button>
                <Plus className="h-4 w-4" />
                Create Routine
              </Button>
            </Link>
          </div>
        </Card>
      )}
    </div>
  );
}
