import type {
  AuthResponse,
  LoginBody,
  RegisterBody,
  UpdateMeBody,
  UserResponse,
} from '@kilo/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ApiClientError, apiFetch } from '@/lib/api-client';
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

export function useUpdateProfile() {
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
