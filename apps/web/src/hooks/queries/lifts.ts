import type { PinnedLiftDto, PutMyLiftsBody, ReorderMyLiftsBody } from '@kilo/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '@/lib/api-client';
import { queryKeys } from '@/lib/query-keys';

export function useMyLifts() {
  return useQuery({
    queryKey: queryKeys.myLifts,
    queryFn: () => apiFetch<PinnedLiftDto[]>('/my-lifts'),
  });
}

export function usePutMyLifts() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: PutMyLiftsBody) =>
      apiFetch<PinnedLiftDto[]>('/my-lifts', {
        method: 'PUT',
        body: JSON.stringify(body),
      }),
    onSuccess: (lifts) => {
      qc.setQueryData(queryKeys.myLifts, lifts);
      void qc.invalidateQueries({ queryKey: queryKeys.me });
      void qc.invalidateQueries({ queryKey: ['exercises'] });
    },
  });
}

export function useReorderMyLifts() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: ReorderMyLiftsBody) =>
      apiFetch<PinnedLiftDto[]>('/my-lifts/reorder', {
        method: 'PATCH',
        body: JSON.stringify(body),
      }),
    onMutate: async (body) => {
      await qc.cancelQueries({ queryKey: queryKeys.myLifts });
      const previous = qc.getQueryData<PinnedLiftDto[]>(queryKeys.myLifts);
      if (previous) {
        const byId = new Map(previous.map((item) => [item.exerciseId, item]));
        const reordered = body.exerciseIds
          .map((id, idx) => {
            const found = byId.get(id);
            return found ? { ...found, sortOrder: idx } : null;
          })
          .filter((item): item is PinnedLiftDto => item !== null);
        if (reordered.length === previous.length) {
          qc.setQueryData(queryKeys.myLifts, reordered);
        }
      }
      return { previous };
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.previous) {
        qc.setQueryData(queryKeys.myLifts, ctx.previous);
      }
    },
    onSuccess: (lifts) => {
      qc.setQueryData(queryKeys.myLifts, lifts);
    },
  });
}
