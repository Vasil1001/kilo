import {
  ANALYTICS_RANGES,
  type AnalyticsRange,
  type ExerciseAnalyticsResponse,
  type UnitPref,
} from '@kilo/shared';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Card, CardHeader } from '@/components/ui/card';
import { formatShortDate, toDisplayWeight } from '@/lib/utils';

export type ChartMetric = 'e1rm' | 'weight' | 'volume';

interface ExerciseProgressChartProps {
  analytics: ExerciseAnalyticsResponse | undefined;
  isLoading: boolean;
  metric: ChartMetric;
  range: AnalyticsRange;
  unit: UnitPref;
  onChangeMetric: (metric: ChartMetric) => void;
  onChangeRange: (range: AnalyticsRange) => void;
}

export function ExerciseProgressChart({
  analytics,
  isLoading,
  metric,
  range,
  unit,
  onChangeMetric,
  onChangeRange,
}: ExerciseProgressChartProps) {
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
    <Card>
      <CardHeader className="flex-col items-stretch gap-2.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex gap-1 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-1">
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
              onClick={() => onChangeMetric(m.id)}
              className={`min-h-11 flex-1 rounded-full px-3 text-xs font-semibold cursor-pointer ${
                metric === m.id
                  ? 'bg-[var(--bg-surface)] text-[var(--accent-mint)] shadow-xs'
                  : 'text-[var(--ink-muted)]'
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>

        <div className="flex gap-1 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-1">
          {ANALYTICS_RANGES.map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => onChangeRange(r)}
              className={`min-h-11 flex-1 rounded-full px-2.5 text-xs font-semibold uppercase cursor-pointer ${
                range === r
                  ? 'bg-[var(--bg-surface)] text-[var(--ink-primary)] shadow-xs'
                  : 'text-[var(--ink-muted)]'
              }`}
            >
              {r}
            </button>
          ))}
        </div>
      </CardHeader>

      {isLoading ? (
        <div className="h-60 animate-pulse rounded-2xl bg-[var(--bg-elevated)]" />
      ) : hasChartValues ? (
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height={256} minWidth={0}>
            <LineChart data={chartPoints} margin={{ top: 8, right: 12, left: 0, bottom: 4 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid)" />
              <XAxis dataKey="date" stroke="var(--ink-muted)" fontSize={11} />
              <YAxis stroke="var(--ink-muted)" fontSize={11} domain={['auto', 'auto']} width={46} />
              <Tooltip
                contentStyle={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-hairline)',
                  borderRadius: '16px',
                  fontSize: '12px',
                  color: 'var(--ink-primary)',
                }}
                labelStyle={{ color: 'var(--ink-muted)', marginBottom: '2px' }}
                itemStyle={{ color: 'var(--ink-primary)' }}
              />
              <Line
                type="monotone"
                dataKey="value"
                name={`${metric === 'e1rm' ? 'Est. 1RM' : metric === 'weight' ? 'Top Load' : 'Volume'} (${unit})`}
                stroke="var(--accent-mint)"
                strokeWidth={2.5}
                dot={{ r: 3.5, fill: 'var(--accent-mint)' }}
                connectNulls={false}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <p className="py-10 text-center text-xs text-[var(--ink-muted)]">
          {metric === 'e1rm' && (analytics?.points.length ?? 0) > 0
            ? 'All logged working sets in this range exceeded 12 reps (guarded e1RM excluded). Switch to Top Load or Tonnage.'
            : 'No data points in this date range yet.'}
        </p>
      )}
    </Card>
  );
}
