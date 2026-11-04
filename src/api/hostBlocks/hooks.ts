import { keepPreviousData, useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { validateDays } from "@/lib/directory";
import { hostBlocksApi, type BlockDetail, type BlockFilters } from "./api";

export const blockKeys = {
  all: ["host-blocks"] as const,
  list: (f: BlockFilters) => [...blockKeys.all, "list", f] as const,
  detail: (id: string) => [...blockKeys.all, "detail", id] as const,
};

/** The list. The filters are in the key, so any change starts again from the first page. */
export const useHostBlocks = (filters: BlockFilters) =>
  useInfiniteQuery({
    queryKey: blockKeys.list(filters),
    queryFn: ({ pageParam, signal }) => hostBlocksApi.list(filters, pageParam, 20, signal),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (page) => page.nextCursor ?? undefined,
    enabled: validateDays(filters.from, filters.to) === null,
    placeholderData: keepPreviousData,
    staleTime: Infinity,
    refetchOnMount: "always",
    refetchOnWindowFocus: false,
  });

export const useHostBlock = (id: string) =>
  useQuery({
    queryKey: blockKeys.detail(id),
    queryFn: ({ signal }) => hostBlocksApi.detail(id, signal),
    enabled: Boolean(id),
    staleTime: Infinity,
    refetchOnMount: "always",
    refetchOnWindowFocus: false,
    // A missing block will not appear on retry.
    retry: false,
  });

/** Refreshes the list and one block, after a "this block was already lifted" or "not found" answer. */
export function useRefreshBlocks() {
  const qc = useQueryClient();
  return (id?: string) => {
    void qc.invalidateQueries({ queryKey: [...blockKeys.all, "list"] });
    if (id) void qc.invalidateQueries({ queryKey: blockKeys.detail(id) });
  };
}

/** The answer is the updated block, which replaces the cached one; the list reloads so the row follows. */
export function useLiftBlock(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (note: string) => hostBlocksApi.remove(id, note),
    onSuccess: (updated: BlockDetail) => {
      qc.setQueryData(blockKeys.detail(id), updated);
      void qc.invalidateQueries({ queryKey: [...blockKeys.all, "list"] });
    },
  });
}
