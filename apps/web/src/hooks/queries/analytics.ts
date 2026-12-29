import type {
  AnalyticsRange,
  AnalyticsSummaryResponse,
  ExerciseAnalyticsResponse,
  MuscleVolumeResponse,
} from '@kilo/shared';
import { useQuery } from '@tanstack/react-query';
import { apiFetch } from '@/lib/api-client';
import { queryKeys } from '@/lib/query-keys';

export function useExerciseAnalytics(exerciseId: string | undefined, range: AnalyticsRange) {
  return useQuery({
    queryKey: queryKeys.exerciseAnalytics(exerciseId ?? '', range),
    queryFn: () =>
      apiFetch<ExerciseAnalyticsResponse>(`/analytics/exercises/${exerciseId}?range=${range}`),
    enabled: Boolean(exerciseId),
  });
}

export function useMuscleVolume(weeks: number) {
  return useQuery({
    queryKey: queryKeys.muscleVolume(weeks),
    queryFn: () => apiFetch<MuscleVolumeResponse>(`/analytics/muscle-volume?weeks=${weeks}`),
  });
}

export function useAnalyticsSummary() {
  return useQuery({
    queryKey: queryKeys.analyticsSummary,
    queryFn: () => apiFetch<AnalyticsSummaryResponse>('/analytics/summary'),
  });
}
