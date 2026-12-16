import { ANALYTICS_RANGES, type AnalyticsRange } from '@kilo/shared';
import { ArrowLeft, Trophy } from 'lucide-react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardHeader, CardTitle } from '@/components/ui/card';
import { useExerciseAnalytics, useExerciseHistory, useMe } from '@/hooks/queries';
import { formatDisplayWeight, formatShortDate, formatVolume, toDisplayWeight } from '@/lib/utils';

type ChartMetric = 'e1rm' | 'weight' | 'volume';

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
  const unit = user?.unitPref ?? 'kg';
  const { data: analytics, isLoading } = useExerciseAnalytics(id, range);
  const { data: history } = useExerciseHistory(id ?? null, 10);

  const setParam = (key: string, val: string) => {
    const next = new URLSearchParams(searchParams);
    next.set(key, val);
    setSearchParams(next, { replace: true });
  };

  const chartPoints = (analytics?.points ?? []).map((pt) => {
    const value =
      metric === 'e1rm'
        ? pt.bestE1rmKg !== null
          ? toDisplayWeight(pt.bestE1rmKg, unit)
          : null
        : metric === 'weight'
          ? toDisplayWeight(pt.topWeightKg, unit)
          : toDisplayWeight(pt.totalVolumeKg, unit);
    return {
      date: formatShortDate(pt.completedAt),
      value,
      isDeload: pt.isDeload,
    };
  });

  const hasChartValues = chartPoints.some((p) => p.value !== null);

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <Button variant="ghost" size="icon" onClick={() => navigate(-1)} aria-label="Go back">
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <div className="min-w-0">
          <h1 className="truncate text-xl font-bold tracking-tight">
            {analytics?.exerciseName ?? 'Exercise Analytics'}
          </h1>
          <p className="text-xs text-zinc-400">
            Progression chart (sets &gt; 12 reps excluded from e1RM) &amp; all-time PRs.
          </p>
        </div>
      </div>

      {analytics ? (
        <div className="grid grid-cols-3 gap-2">
          <Card className="p-3 text-center">
            <p className="text-[11px] text-zinc-400">Weight PR</p>
            <p className="mt-1 text-sm font-bold text-amber-300">
              {analytics.records.weightPr
                ? formatDisplayWeight(analytics.records.weightPr.value, unit)
                : '—'}
            </p>
          </Card>
          <Card className="p-3 text-center">
            <p className="text-[11px] text-zinc-400">Rep PR</p>
            <p className="mt-1 text-sm font-bold text-sky-300">
              {analytics.records.repPr
                ? `${formatDisplayWeight(analytics.records.repPr.weightKg, unit)} × ${analytics.records.repPr.reps}`
                : '—'}
            </p>
          </Card>
          <Card className="p-3 text-center">
            <p className="text-[11px] text-zinc-400">Est. 1RM PR</p>
            <p className="mt-1 text-sm font-bold text-emerald-300">
              {analytics.records.e1rmPr
                ? formatDisplayWeight(analytics.records.e1rmPr.value, unit)
                : '—'}
            </p>
          </Card>
        </div>
      ) : null}

      <Card>
        <CardHeader className="flex-col items-stretch gap-2.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex gap-1 rounded-xl bg-zinc-950 p-1">
            {(
              [
                { id: 'e1rm', label: 'e1RM' },
                { id: 'weight', label: 'Top Load' },
                { id: 'volume', label: 'Tonnage' },
              ] as const
            ).map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setParam('metric', m.id)}
                className={`min-h-9 flex-1 rounded-lg px-2.5 text-xs font-medium cursor-pointer ${
                  metric === m.id ? 'bg-zinc-800 text-emerald-300' : 'text-zinc-400'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          <div className="flex gap-1 rounded-xl bg-zinc-950 p-1">
            {ANALYTICS_RANGES.map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setParam('range', r)}
                className={`min-h-9 flex-1 rounded-lg px-2.5 text-xs font-medium uppercase cursor-pointer ${
                  range === r ? 'bg-zinc-800 text-zinc-100' : 'text-zinc-400'
                }`}
              >
                {r}
              </button>
            ))}
          </div>
        </CardHeader>

        {isLoading ? (
          <div className="h-60 animate-pulse rounded-xl bg-zinc-950" />
        ) : hasChartValues ? (
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height={256} minWidth={0}>
              <LineChart data={chartPoints} margin={{ top: 8, right: 12, left: 0, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#27272a" />
                <XAxis dataKey="date" stroke="#a1a1aa" fontSize={11} />
                <YAxis stroke="#a1a1aa" fontSize={11} domain={['auto', 'auto']} width={46} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#18181b',
                    borderColor: '#3f3f46',
                    borderRadius: '12px',
                    fontSize: '12px',
                  }}
                />
                <Line
                  type="monotone"
                  dataKey="value"
                  name={`${metric === 'e1rm' ? 'Est. 1RM' : metric === 'weight' ? 'Top Load' : 'Volume'} (${unit})`}
                  stroke="#10b981"
                  strokeWidth={2.5}
                  dot={{ r: 3.5, fill: '#10b981' }}
                  connectNulls={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <p className="py-10 text-center text-xs text-zinc-400">
            {metric === 'e1rm' && (analytics?.points.length ?? 0) > 0
              ? 'All logged working sets in this range exceeded 12 reps (guarded e1RM excluded). Switch to Top Load or Tonnage.'
              : 'No data points in this date range yet.'}
          </p>
        )}
      </Card>

      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <Trophy className="h-4 w-4 text-emerald-400" />
            <CardTitle>Recent Sessions</CardTitle>
          </div>
        </CardHeader>
        {history && history.length > 0 ? (
          <div className="space-y-2.5">
            {history.map((session) => (
              <div
                key={session.sessionId}
                className="rounded-xl border border-zinc-800 bg-zinc-950 p-3"
              >
                <div className="mb-1.5 flex items-center justify-between text-xs">
                  <span className="font-semibold text-zinc-200">
                    {session.sessionName} • {formatShortDate(session.completedAt)}
                  </span>
                  <div className="flex items-center gap-1.5">
                    {session.isDeload ? <Badge variant="amber">Deload</Badge> : null}
                    <span className="text-zinc-400">
                      {formatVolume(session.totalVolumeKg, unit)}
                    </span>
                  </div>
                </div>
                <div className="flex flex-wrap gap-1.5 text-xs">
                  {session.sets.map((s) => (
                    <span
                      key={s.id}
                      className={`rounded-lg px-2 py-1 font-mono ${
                        s.setType === 'warmup'
                          ? 'bg-amber-500/10 text-amber-300'
                          : 'bg-zinc-900 text-zinc-200'
                      }`}
                    >
                      {s.setType === 'warmup' ? 'W: ' : ''}
                      {formatDisplayWeight(s.weightKg, unit)}×{s.reps}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="py-4 text-center text-xs text-zinc-500">No completed sessions yet.</p>
        )}
      </Card>
    </div>
  );
}
