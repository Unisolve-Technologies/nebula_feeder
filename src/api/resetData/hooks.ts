import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { resetDataApi } from "./api";

export const resetDataKeys = {
  all: ["reset-data"] as const,
};

// A manual screen: no polling and no refetch on focus. The admin refreshes by hand.
export const useResetPreview = () =>
  useQuery({
    queryKey: resetDataKeys.all,
    queryFn: ({ signal }) => resetDataApi.preview(signal),
    staleTime: Infinity,
    refetchOnWindowFocus: false,
    // A refusal here (not the super admin) will not change by trying again.
    retry: false,
  });

/**
 * Resets everything. Users, hosts, wallets, calls and revenue are all gone afterwards, so on success
 * every other cached screen is marked stale and the open ones refetch (and show empty data).
 */
export function useResetAllData() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => resetDataApi.reset(),
    onSuccess: () => qc.invalidateQueries({ predicate: (q) => q.queryKey[0] !== resetDataKeys.all[0] }),
  });
}
