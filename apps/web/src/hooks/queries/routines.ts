import type {
  CreateRoutineBody,
  RoutineDetail,
  RoutineSummary,
  UpdateRoutineBody,
} from '@kilo/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '@/lib/api-client';
import { queryKeys } from '@/lib/query-keys';

export function useRoutines() {
  return useQuery({
    queryKey: queryKeys.routines,
    queryFn: () => apiFetch<RoutineSummary[]>('/routines'),
  });
}

export function useRoutineDetail(routineId: string | undefined) {
  return useQuery({
    queryKey: queryKeys.routineDetail(routineId ?? ''),
    queryFn: () => apiFetch<RoutineDetail>(`/routines/${routineId}`),
    enabled: Boolean(routineId),
  });
}

export function useCreateRoutine() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: CreateRoutineBody) =>
      apiFetch<RoutineDetail>('/routines', {
        method: 'POST',
        body: JSON.stringify(body),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: queryKeys.routines });
      void qc.invalidateQueries({ queryKey: queryKeys.analyticsSummary });
    },
  });
}

export function useUpdateRoutine(routineId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: UpdateRoutineBody) =>
      apiFetch<RoutineDetail>(`/routines/${routineId}`, {
        method: 'PUT',
        body: JSON.stringify(body),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: queryKeys.routines });
      void qc.invalidateQueries({ queryKey: queryKeys.routineDetail(routineId) });
      void qc.invalidateQueries({ queryKey: queryKeys.analyticsSummary });
    },
  });
}

export function useArchiveRoutine() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (routineId: string) =>
      apiFetch<{ id: string; archivedAt: string }>(`/routines/${routineId}`, {
        method: 'DELETE',
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: queryKeys.routines });
      void qc.invalidateQueries({ queryKey: queryKeys.analyticsSummary });
    },
  });
}
