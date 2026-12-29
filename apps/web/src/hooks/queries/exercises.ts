import type {
  CreateExerciseBody,
  ExerciseDto,
  ExerciseHistorySession,
  ExerciseOverviewResponse,
  ExerciseQuery,
} from '@kilo/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '@/lib/api-client';
import { queryKeys } from '@/lib/query-keys';

export function useExercises(filters?: ExerciseQuery) {
  const params = new URLSearchParams();
  if (filters?.search) params.set('search', filters.search);
  if (filters?.muscle) params.set('muscle', filters.muscle);
  if (filters?.equipment) params.set('equipment', filters.equipment);
  const qs = params.toString();

  return useQuery({
    queryKey: queryKeys.exercises(filters),
    queryFn: () => apiFetch<ExerciseDto[]>(`/exercises${qs ? `?${qs}` : ''}`),
  });
}

export function useCreateExercise() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: CreateExerciseBody) =>
      apiFetch<ExerciseDto>('/exercises', {
        method: 'POST',
        body: JSON.stringify(body),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['exercises'] });
    },
  });
}

export function useExerciseOverview(exerciseId: string | undefined) {
  return useQuery({
    queryKey: queryKeys.exerciseOverview(exerciseId ?? ''),
    queryFn: () => apiFetch<ExerciseOverviewResponse>(`/exercises/${exerciseId}`),
    enabled: Boolean(exerciseId),
  });
}

export function useExerciseHistory(exerciseId: string | null, limit = 10) {
  return useQuery({
    queryKey: queryKeys.exerciseHistory(exerciseId ?? '', limit),
    queryFn: () =>
      apiFetch<ExerciseHistorySession[]>(`/exercises/${exerciseId}/history?limit=${limit}`),
    enabled: Boolean(exerciseId),
  });
}
