import type { AnalyticsRange, ExerciseQuery, SessionListQuery } from '@kilo/shared';

export const queryKeys = {
  me: ['auth', 'me'] as const,
  myLifts: ['my-lifts'] as const,
  exercises: (filters?: ExerciseQuery) => ['exercises', filters ?? {}] as const,
  exerciseOverview: (id: string) => ['exercises', id, 'overview'] as const,
  exerciseHistory: (id: string, limit = 10) => ['exercises', id, 'history', limit] as const,
  routines: ['routines'] as const,
  routineDetail: (id: string) => ['routines', id] as const,
  sessions: (query?: Partial<SessionListQuery>) => ['sessions', query ?? {}] as const,
  sessionDetail: (id: string) => ['sessions', id] as const,
  exerciseAnalytics: (id: string, range: AnalyticsRange) =>
    ['analytics', 'exercises', id, range] as const,
  muscleVolume: (weeks: number) => ['analytics', 'muscle-volume', weeks] as const,
  analyticsSummary: ['analytics', 'summary'] as const,
};
