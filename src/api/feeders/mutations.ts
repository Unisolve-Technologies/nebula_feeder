import { useMutation, useQueryClient } from "@tanstack/react-query";
import { feederKeys } from "./keys";
import { feedersApi } from "./source";
import type { Feeder, FeederPatch, NewFeeder } from "./types";

type ListSnapshot = [readonly unknown[], Feeder[] | undefined][];

export const useCreateFeeder = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: NewFeeder) => feedersApi.create(input),
    // Server assigns id/defaults, so no optimism: refetch lists only.
    onSuccess: () => qc.invalidateQueries({ queryKey: feederKeys.lists() }),
  });
};

export const useUpdateFeeder = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: FeederPatch }) =>
      feedersApi.update(id, patch),

    onMutate: async ({ id, patch }) => {
      // Stop in-flight refetches from overwriting the optimistic value.
      await qc.cancelQueries({ queryKey: feederKeys.all });

      const lists: ListSnapshot = qc.getQueriesData<Feeder[]>({
        queryKey: feederKeys.lists(),
      });
      const detail = qc.getQueryData<Feeder>(feederKeys.detail(id));

      qc.setQueriesData<Feeder[]>({ queryKey: feederKeys.lists() }, (rows) =>
        rows?.map((f) => (f.id === id ? { ...f, ...patch } : f)),
      );
      qc.setQueryData<Feeder>(feederKeys.detail(id), (f) =>
        f ? { ...f, ...patch } : f,
      );

      return { lists, detail };
    },

    onError: (_err, { id }, ctx) => {
      ctx?.lists.forEach(([key, rows]) => qc.setQueryData(key, rows));
      if (ctx?.detail) qc.setQueryData(feederKeys.detail(id), ctx.detail);
    },

    // Reconcile with the server either way, touching only affected keys.
    onSettled: (_data, _err, { id }) =>
      Promise.all([
        qc.invalidateQueries({ queryKey: feederKeys.lists() }),
        qc.invalidateQueries({ queryKey: feederKeys.detail(id) }),
      ]),
  });
};

export const useDeleteFeeder = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => feedersApi.remove(id),

    onMutate: async (id) => {
      await qc.cancelQueries({ queryKey: feederKeys.lists() });
      const lists: ListSnapshot = qc.getQueriesData<Feeder[]>({
        queryKey: feederKeys.lists(),
      });
      qc.setQueriesData<Feeder[]>({ queryKey: feederKeys.lists() }, (rows) =>
        rows?.filter((f) => f.id !== id),
      );
      return { lists };
    },

    onError: (_err, _id, ctx) =>
      ctx?.lists.forEach(([key, rows]) => qc.setQueryData(key, rows)),

    onSettled: (_data, _err, id) => {
      qc.removeQueries({ queryKey: feederKeys.detail(id) });
      return qc.invalidateQueries({ queryKey: feederKeys.lists() });
    },
  });
};
