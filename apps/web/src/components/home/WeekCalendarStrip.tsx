import type { SessionExerciseSummary, UnitPref, WorkoutSessionDto } from '@kilo/shared';
import { ChevronRight, Dumbbell, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { formatCompactSets, toLocalDateKey } from '@/components/lifts/LiftStatusBadge';
import { Card } from '@/components/ui/card';
import { cn, formatMuscleLabel } from '@/lib/utils';

interface WeekCalendarStripProps {
  sessions: WorkoutSessionDto[];
  unit: UnitPref;
}

interface DayEntry {
  dateKey: string;
  dayLabel: string;
  shortDate: string;
  isToday: boolean;
  sessions: WorkoutSessionDto[];
  exercises: Array<SessionExerciseSummary & { isDeload: boolean }>;
  totalWorkingSets: number;
}

export function WeekCalendarStrip({ sessions, unit }: WeekCalendarStripProps) {
  const [selectedKey, setSelectedKey] = useState<string | null>(null);

  const days = useMemo<DayEntry[]>(() => {
    const sessionsByDay = new Map<string, WorkoutSessionDto[]>();
    for (const s of sessions) {
      const key = toLocalDateKey(s.completedAt ?? s.startedAt);
      const list = sessionsByDay.get(key) ?? [];
      list.push(s);
      sessionsByDay.set(key, list);
    }

    const now = new Date();
    const todayKey = toLocalDateKey(now);
    const result: DayEntry[] = [];

    for (let offset = 6; offset >= 0; offset--) {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - offset);
      const key = toLocalDateKey(d);
      const isToday = key === todayKey;
      const daySessions = sessionsByDay.get(key) ?? [];

      const mergedByExercise = new Map<string, SessionExerciseSummary & { isDeload: boolean }>();
      let totalWorkingSets = 0;

      for (const s of daySessions) {
        totalWorkingSets += s.workingSetsCount;
        for (const ex of s.exercisesSummary ?? []) {
          const existing = mergedByExercise.get(ex.exerciseId);
          if (existing) {
            existing.workingSetsCount += ex.workingSetsCount;
            existing.sets = [...existing.sets, ...ex.sets];
          } else {
            mergedByExercise.set(ex.exerciseId, {
              ...ex,
              sets: [...ex.sets],
              isDeload: s.isDeload,
            });
          }
        }
      }

      result.push({
        dateKey: key,
        dayLabel: isToday ? 'Today' : d.toLocaleDateString(undefined, { weekday: 'short' }),
        shortDate: `${d.getMonth() + 1}/${d.getDate()}`,
        isToday,
        sessions: daySessions,
        exercises: [...mergedByExercise.values()],
        totalWorkingSets,
      });
    }

    return result;
  }, [sessions]);

  const selectedDay = useMemo(
    () => days.find((d) => d.dateKey === selectedKey) ?? null,
    [days, selectedKey],
  );

  return (
    <section className="space-y-2.5" aria-label="Last 7 days training calendar">
      <div className="flex items-center justify-between px-0.5">
        <span className="text-xs font-semibold text-[var(--ink-secondary)]">Last 7 days</span>
        <span className="text-[11px] text-[var(--ink-muted)]">Tap a day to view lifts</span>
      </div>

      <div className="grid grid-cols-7 gap-1.5">
        {days.map((day) => {
          const trained = day.sessions.length > 0;
          const isSelected = day.dateKey === selectedKey;

          return (
            <button
              key={day.dateKey}
              type="button"
              onClick={() => setSelectedKey((prev) => (prev === day.dateKey ? null : day.dateKey))}
              aria-pressed={isSelected}
              aria-label={`${day.dayLabel} ${day.shortDate}${trained ? `, ${day.totalWorkingSets} sets` : ', rest day'}`}
              className="group flex flex-col items-center gap-1.5 focus:outline-none cursor-pointer"
            >
              <div
                className={cn(
                  'flex h-11 w-full items-center justify-center rounded-2xl border transition-all',
                  trained
                    ? 'border-emerald-500/35 bg-[var(--accent-mint-soft)] text-[var(--accent-mint)]'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ink-muted)]',
                  day.isToday && !trained ? 'border-[var(--border-strong)]' : null,
                  isSelected
                    ? 'ring-2 ring-[var(--accent-mint)] ring-offset-1 ring-offset-[var(--bg-canvas)]'
                    : 'group-hover:border-[var(--border-strong)]',
                )}
              >
                {trained ? (
                  <Dumbbell className="h-4 w-4" />
                ) : (
                  <span className="h-1.5 w-1.5 rounded-full bg-[var(--bg-subtle)]" />
                )}
              </div>

              <div className="text-center leading-tight">
                <p
                  className={cn(
                    'text-[11px] font-semibold',
                    day.isToday || isSelected
                      ? 'text-[var(--ink-primary)]'
                      : 'text-[var(--ink-muted)]',
                  )}
                >
                  {day.dayLabel}
                </p>
                <p className="text-[10px] tabular-nums text-[var(--ink-muted)]">{day.shortDate}</p>
              </div>
            </button>
          );
        })}
      </div>

      {selectedDay ? (
        <Card className="space-y-2.5 p-3.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-[var(--ink-primary)]">
                {selectedDay.dayLabel} &bull; {selectedDay.shortDate}
              </span>
              <span className="text-[11px] tabular-nums text-[var(--ink-muted)]">
                {selectedDay.totalWorkingSets > 0
                  ? `${selectedDay.totalWorkingSets} working set${selectedDay.totalWorkingSets === 1 ? '' : 's'}`
                  : 'Rest day'}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setSelectedKey(null)}
              aria-label="Close day details"
              className="-mr-2 inline-flex h-11 w-11 items-center justify-center rounded-full text-[var(--ink-muted)] hover:bg-[var(--bg-elevated)] hover:text-[var(--ink-primary)] cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {selectedDay.exercises.length > 0 ? (
            <div className="space-y-1.5">
              {selectedDay.exercises.map((ex) => (
                <Link
                  key={ex.exerciseId}
                  to={`/exercises/${ex.exerciseId}`}
                  className="flex min-h-11 items-center justify-between gap-2 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-2 transition-colors hover:border-[var(--border-strong)]"
                >
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-[var(--ink-primary)]">
                      {ex.exerciseName}
                    </p>
                    <p className="truncate text-[11px] tabular-nums text-[var(--ink-muted)]">
                      {formatMuscleLabel(ex.primaryMuscle)} &bull;{' '}
                      {formatCompactSets(ex.sets, unit)}
                    </p>
                  </div>
                  <ChevronRight className="h-4 w-4 shrink-0 text-[var(--ink-muted)]" />
                </Link>
              ))}
            </div>
          ) : (
            <p className="py-2 text-xs text-[var(--ink-muted)]">
              No workouts logged on this day. Recovery builds strength too.
            </p>
          )}
        </Card>
      ) : null}
    </section>
  );
}
