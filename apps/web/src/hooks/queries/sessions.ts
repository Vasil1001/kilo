import type {
  CompleteSessionBody,
  CompleteSessionResponse,
  CreateSessionBody,
  PaginationMeta,
  QuickLogExerciseBody,
  SessionListQuery,
  UpsertSessionSetsBody,
  WorkoutSessionDto,
  WorkoutSetDto,
} from '@kilo/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiFetch, apiFetchWithMeta } from '@/lib/api-client';
import { queryKeys } from '@/lib/query-keys';

export function useSessions(query?: Partial<SessionListQuery>) {
  const params = new URLSearchParams();
  if (query?.limit) params.set('limit', String(query.limit));
  if (query?.offset !== undefined) params.set('offset', String(query.offset));
  if (query?.status) params.set('status', query.status);
  const qs = params.toString();

  return useQuery({
    queryKey: queryKeys.sessions(query),
    queryFn: () =>
      apiFetchWithMeta<WorkoutSessionDto[], PaginationMeta>(`/sessions${qs ? `?${qs}` : ''}`),
  });
}

export function useSessionDetail(sessionId: string | null) {
  return useQuery({
    queryKey: queryKeys.sessionDetail(sessionId ?? ''),
    queryFn: () => apiFetch<WorkoutSessionDto>(`/sessions/${sessionId}`),
    enabled: Boolean(sessionId),
  });
}

export function useStartSession() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: CreateSessionBody) =>
      apiFetch<WorkoutSessionDto>('/sessions', {
        method: 'POST',
        body: JSON.stringify(body),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['sessions'] });
    },
  });
}

export function useSyncSessionSets() {
  return useMutation({
    mutationFn: ({ sessionId, sets }: { sessionId: string } & UpsertSessionSetsBody) =>
      apiFetch<{ sessionId: string; sets: WorkoutSetDto[] }>(`/sessions/${sessionId}/sets`, {
        method: 'PUT',
        body: JSON.stringify({ sets }),
      }),
  });
}

function invalidateSessionDependents(qc: ReturnType<typeof useQueryClient>) {
  void qc.invalidateQueries({ queryKey: ['sessions'] });
  void qc.invalidateQueries({ queryKey: ['routines'] });
  void qc.invalidateQueries({ queryKey: ['analytics'] });
  void qc.invalidateQueries({ queryKey: ['exercises'] });
  void qc.invalidateQueries({ queryKey: queryKeys.myLifts });
}

export function useCompleteSession() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ sessionId, body }: { sessionId: string; body?: CompleteSessionBody }) =>
      apiFetch<CompleteSessionResponse>(`/sessions/${sessionId}/complete`, {
        method: 'POST',
        body: JSON.stringify(body ?? {}),
      }),
    onSuccess: () => invalidateSessionDependents(qc),
  });
}

export function useQuickLogExercise() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: QuickLogExerciseBody) =>
      apiFetch<CompleteSessionResponse>('/sessions/quick-log', {
        method: 'POST',
        body: JSON.stringify(body),
      }),
    onSuccess: () => invalidateSessionDependents(qc),
  });
}

export function useDeleteSession() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (sessionId: string) =>
      apiFetch<{ deletedSessionId: string; recomputedExerciseIds: string[] }>(
        `/sessions/${sessionId}`,
        { method: 'DELETE' },
      ),
    onSuccess: () => invalidateSessionDependents(qc),
  });
}
