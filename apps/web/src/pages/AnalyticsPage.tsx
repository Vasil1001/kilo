import { roundTo } from '@kilo/shared';
import { AlertTriangle, Award, ChevronRight, Trophy } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Badge } from '@/components/ui/badge';
import { Card, CardHeader, CardTitle } from '@/components/ui/card';
import { useAnalyticsSummary, useMe, useMuscleVolume } from '@/hooks/queries';
import { formatDisplayWeight, formatMuscleLabel, formatShortDate, formatVolume } from '@/lib/utils';

const WEEK_OPTIONS = [4, 8, 12] as const;

export function AnalyticsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const weeksRaw = Number(searchParams.get('weeks') ?? '4');
  const weeks = (WEEK_OPTIONS as readonly number[]).includes(weeksRaw) ? weeksRaw : 4;

  const { data: user } = useMe();
  const unit = user?.unitPref ?? 'kg';
  const { data: summary } = useAnalyticsSummary();
  const { data: volume, isLoading: volumeLoading } = useMuscleVolume(weeks);

  const chartData = (volume?.totals ?? []).slice(0, 10).map((item) => ({
    muscle: formatMuscleLabel(item.muscle),
    direct: item.directSets,
    fractionalSecondary: roundTo(Math.max(0, item.fractionalSets - item.directSets), 2),
  }));

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold tracking-tight">Analytics</h1>
        <p className="text-xs text-zinc-400">
          Direct vs. fractional (0.5× secondary) muscle sets, plateaus, and PR feed.
        </p>
      </div>

      {summary ? (
        <div className="grid grid-cols-2 gap-2.5">
          <Card className="p-3.5">
            <p className="text-xs text-zinc-400">Completed Workouts</p>
            <p className="mt-1 text-xl font-bold">{summary.totalCompletedSessions}</p>
          </Card>
          <Card className="p-3.5">
            <p className="text-xs text-zinc-400">30-Day Volume</p>
            <p className="mt-1 text-xl font-bold text-emerald-400">
              {formatVolume(summary.totalVolume30dKg, unit)}
            </p>
          </Card>
        </div>
      ) : null}

      {summary?.systemicDeloadSuggested && summary.deloadRecommendation ? (
        <Card className="border-amber-500/35 bg-amber-500/10">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
            <div>
              <p className="text-sm font-semibold text-amber-200">Systemic Deload Cue</p>
              <p className="mt-0.5 text-xs text-amber-100/80">{summary.deloadRecommendation}</p>
            </div>
          </div>
        </Card>
      ) : null}

      <Card>
        <CardHeader>
          <div>
            <CardTitle>Muscle Volume (Working Sets)</CardTitle>
            <p className="mt-0.5 text-xs text-zinc-400">
              Primary (+1.0) vs. secondary fractional (+0.5) over trailing {weeks} weeks
            </p>
          </div>
          <div className="flex gap-1 rounded-xl bg-zinc-950 p-1">
            {WEEK_OPTIONS.map((opt) => (
              <button
                key={opt}
                type="button"
                onClick={() => {
                  const next = new URLSearchParams(searchParams);
                  next.set('weeks', String(opt));
                  setSearchParams(next, { replace: true });
                }}
                className={`min-h-9 rounded-lg px-2.5 text-xs font-medium cursor-pointer ${
                  weeks === opt ? 'bg-zinc-800 text-emerald-300' : 'text-zinc-400'
                }`}
              >
                {opt}w
              </button>
            ))}
          </div>
        </CardHeader>

        {volumeLoading ? (
          <div className="h-64 animate-pulse rounded-xl bg-zinc-950" />
        ) : chartData.length > 0 ? (
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height={288} minWidth={0}>
              <BarChart data={chartData} layout="vertical" margin={{ left: 8, right: 16 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#27272a" horizontal={false} />
                <XAxis type="number" stroke="#a1a1aa" fontSize={11} />
                <YAxis dataKey="muscle" type="category" width={82} stroke="#d4d4d8" fontSize={11} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#18181b',
                    borderColor: '#3f3f46',
                    borderRadius: '12px',
                    fontSize: '12px',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar dataKey="direct" name="Direct Sets" stackId="sets" fill="#10b981" />
                <Bar
                  dataKey="fractionalSecondary"
                  name="Secondary (0.5×)"
                  stackId="sets"
                  fill="#0284c7"
                  radius={[0, 6, 6, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <p className="py-8 text-center text-xs text-zinc-400">
            Log completed sets to see your weekly muscle volume breakdown.
          </p>
        )}
      </Card>

      {summary && summary.plateauAlerts.length > 0 ? (
        <Card>
          <CardHeader>
            <CardTitle>Plateau Alerts</CardTitle>
            <Badge variant="amber">{summary.plateauAlerts.length}</Badge>
          </CardHeader>
          <div className="space-y-2">
            {summary.plateauAlerts.map((alert) => (
              <Link
                key={`${alert.routineId}-${alert.exerciseId}`}
                to={`/exercises/${alert.exerciseId}`}
                className="flex items-center justify-between gap-2 rounded-xl border border-amber-500/25 bg-zinc-950 p-3 hover:border-amber-500/50"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-zinc-100">
                    {alert.exerciseName}{' '}
                    <span className="text-xs font-normal text-zinc-400">({alert.routineName})</span>
                  </p>
                  <p className="mt-0.5 text-xs text-amber-200/80">{alert.reason}</p>
                </div>
                <ChevronRight className="h-4 w-4 shrink-0 text-zinc-500" />
              </Link>
            ))}
          </div>
        </Card>
      ) : null}

      {summary && summary.recentPersonalRecords.length > 0 ? (
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Trophy className="h-4 w-4 text-amber-400" />
              <CardTitle>Recent Personal Records</CardTitle>
            </div>
          </CardHeader>
          <div className="space-y-2">
            {summary.recentPersonalRecords.map((pr) => (
              <Link
                key={pr.id}
                to={`/exercises/${pr.exerciseId}`}
                className="flex items-center justify-between gap-2 rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2.5 hover:border-zinc-700"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-zinc-100">
                    {pr.exerciseName ?? 'Lift'}
                  </p>
                  <p className="text-xs text-zinc-400">
                    {formatDisplayWeight(pr.weightKg, unit)} × {pr.reps} •{' '}
                    {formatShortDate(pr.achievedAt)}
                  </p>
                </div>
                <Badge variant="amber">
                  <Award className="h-3 w-3" />
                  {pr.recordType.replace('_PR', '')} PR
                </Badge>
              </Link>
            ))}
          </div>
        </Card>
      ) : null}
    </div>
  );
}
