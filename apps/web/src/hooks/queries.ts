import type {
  AnalyticsRange,
  AnalyticsSummaryResponse,
  AuthResponse,
  CompleteSessionBody,
  CompleteSessionResponse,
  CreateExerciseBody,
  CreateRoutineBody,
  CreateSessionBody,
  ExerciseAnalyticsResponse,
  ExerciseDto,
  ExerciseHistorySession,
  ExerciseQuery,
  LoginBody,
  MuscleVolumeResponse,
  PaginationMeta,
  RegisterBody,
  RoutineDetail,
  RoutineSummary,
  SessionListQuery,
  UpdateMeBody,
  UpdateRoutineBody,
  UpsertSessionSetsBody,
  UserResponse,
  WorkoutSessionDto,
  WorkoutSetDto,
} from '@kilo/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ApiClientError, apiFetch, apiFetchWithMeta } from '@/lib/api-client';
import { queryKeys } from '@/lib/query-keys';
import { useWorkoutDraftStore } from '@/stores/workout-draft.store';

export function useMe() {
  return useQuery({
    queryKey: queryKeys.me,
    queryFn: async () => {
      try {
        return await apiFetch<UserResponse>('/auth/me');
      } catch (err) {
        if (err instanceof ApiClientError && err.status === 401) {
          return null;
        }
        throw err;
      }
    },
    retry: false,
    staleTime: 60_000,
  });
}

export function useLogin() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: LoginBody) =>
      apiFetch<AuthResponse>('/auth/login', {
        method: 'POST',
        body: JSON.stringify(body),
      }),
    onSuccess: (res) => {
      useWorkoutDraftStore.getState().clearDraft();
      qc.removeQueries({ predicate: (q) => q.queryKey[0] !== 'auth' });
      qc.setQueryData(queryKeys.me, res.user);
    },
  });
}

export function useRegister() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: RegisterBody) =>
      apiFetch<AuthResponse>('/auth/register', {
        method: 'POST',
        body: JSON.stringify(body),
      }),
    onSuccess: (res) => {
      useWorkoutDraftStore.getState().clearDraft();
      qc.removeQueries({ predicate: (q) => q.queryKey[0] !== 'auth' });
      qc.setQueryData(queryKeys.me, res.user);
    },
  });
}

export function useDemoLogin() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () =>
      apiFetch<AuthResponse>('/auth/demo', {
        method: 'POST',
        body: JSON.stringify({}),
      }),
    onSuccess: (res) => {
      useWorkoutDraftStore.getState().clearDraft();
      qc.removeQueries({ predicate: (q) => q.queryKey[0] !== 'auth' });
      qc.setQueryData(queryKeys.me, res.user);
    },
  });
}

export function useLogout() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () =>
      apiFetch<{ loggedOut: true }>('/auth/logout', {
        method: 'POST',
        body: JSON.stringify({}),
      }),
    onSuccess: () => {
      useWorkoutDraftStore.getState().clearDraft();
      qc.setQueryData(queryKeys.me, null);
      qc.removeQueries({ predicate: (q) => q.queryKey[0] !== 'auth' });
    },
  });
}

export function useUpdateUnitPref() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: UpdateMeBody) =>
      apiFetch<UserResponse>('/auth/me', {
        method: 'PATCH',
        body: JSON.stringify(body),
      }),
    onSuccess: (user) => {
      qc.setQueryData(queryKeys.me, user);
    },
  });
}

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

export function useExerciseHistory(exerciseId: string | null, limit = 10) {
  return useQuery({
    queryKey: queryKeys.exerciseHistory(exerciseId ?? '', limit),
    queryFn: () =>
      apiFetch<ExerciseHistorySession[]>(`/exercises/${exerciseId}/history?limit=${limit}`),
    enabled: Boolean(exerciseId),
  });
}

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

export function useCompleteSession() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ sessionId, body }: { sessionId: string; body?: CompleteSessionBody }) =>
      apiFetch<CompleteSessionResponse>(`/sessions/${sessionId}/complete`, {
        method: 'POST',
        body: JSON.stringify(body ?? {}),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['sessions'] });
      void qc.invalidateQueries({ queryKey: ['routines'] });
      void qc.invalidateQueries({ queryKey: ['analytics'] });
      void qc.invalidateQueries({ queryKey: ['exercises'] });
    },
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
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['sessions'] });
      void qc.invalidateQueries({ queryKey: ['routines'] });
      void qc.invalidateQueries({ queryKey: ['analytics'] });
      void qc.invalidateQueries({ queryKey: ['exercises'] });
    },
  });
}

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
