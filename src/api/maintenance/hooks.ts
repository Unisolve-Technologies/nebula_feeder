import { keepPreviousData, useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { Scope, UpdateBody } from "@/lib/maintenance";
import { maintenanceApi } from "./api";
import type { MaintenanceList } from "./types";

export const maintenanceKeys = {
  all: ["maintenance"] as const,
  list: () => [...maintenanceKeys.all, "list"] as const,
  history: (scope?: Scope) => [...maintenanceKeys.all, "history", scope ?? "all"] as const,
};

// Not refreshed by itself: the admin presses Refresh.
export const useMaintenance = () =>
  useQuery({
    queryKey: maintenanceKeys.list(),
    queryFn: ({ signal }) => maintenanceApi.list(signal),
    staleTime: Infinity,
    refetchOnWindowFocus: false,
  });

/** Replaces the changed card with the server's answer, and refreshes the history. */
export function useUpdateMaintenance(scope: Scope) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: UpdateBody) => maintenanceApi.update(scope, body),
    onSuccess: (updated) => {
      qc.setQueryData<MaintenanceList>(maintenanceKeys.list(), (old) =>
        old ? { items: old.items.map((i) => (i.scope === updated.scope ? updated : i)) } : old,
      );
      void qc.invalidateQueries({ queryKey: [...maintenanceKeys.all, "history"] });
    },
  });
}

export const useMaintenanceHistory = (scope?: Scope) =>
  useInfiniteQuery({
    queryKey: maintenanceKeys.history(scope),
    queryFn: ({ pageParam, signal }) => maintenanceApi.history(scope, pageParam, signal),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (page) => page.nextCursor ?? undefined,
    placeholderData: keepPreviousData,
    staleTime: Infinity,
    refetchOnWindowFocus: false,
  });
