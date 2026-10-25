import {
  keepPreviousData,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { filtersToQuery, isTerminalStatus, validateRange, type CallFilters } from "@/lib/calls";
import { callsApi } from "./api";

// Keys use the query string the API will receive, so equal filters share a cache entry.
export const callKeys = {
  all: ["calls"] as const,
  lists: () => [...callKeys.all, "list"] as const,
  list: (f: CallFilters) => [...callKeys.lists(), filtersToQuery(f).toString()] as const,
  summaries: () => [...callKeys.all, "summary"] as const,
  summary: (f: CallFilters) => [...callKeys.summaries(), filtersToQuery(f).toString()] as const,
  details: () => [...callKeys.all, "detail"] as const,
  detail: (id: string) => [...callKeys.details(), id] as const,
};

/** Infinite call history for a filter set. Optionally re-polled (the Live tab). */
export const useCalls = (filters: CallFilters, options: { refetchInterval?: number } = {}) =>
  useInfiniteQuery({
    queryKey: callKeys.list(filters),
    queryFn: ({ pageParam, signal }) => callsApi.list(filters, pageParam, signal),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (page) => page.nextCursor ?? undefined,
    // Do not call the API with a range it would reject with a 422.
    enabled: validateRange(filters) === null,
    refetchInterval: options.refetchInterval,
    placeholderData: keepPreviousData,
  });

/** Totals for the same filters as the table, not just the loaded page. */
export const useCallsSummary = (filters: CallFilters) =>
  useQuery({
    queryKey: callKeys.summary(filters),
    queryFn: ({ signal }) => callsApi.summary(filters, signal),
    enabled: validateRange(filters) === null,
    placeholderData: keepPreviousData,
  });

/** One call. While it is still going it refreshes every 5 seconds; it stops once it is over. */
export const useCall = (id: string | null) =>
  useQuery({
    queryKey: callKeys.detail(id ?? ""),
    queryFn: ({ signal }) => callsApi.get(id!, signal),
    enabled: Boolean(id),
    refetchInterval: (query) => {
      const status = query.state.data?.status;
      return status && !isTerminalStatus(status) ? 5_000 : false;
    },
  });

/** After ending a call we refetch it, the lists and the totals instead of patching them. */
export const useForceEndCall = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, reason }: { id: string; reason?: string }) => callsApi.forceEnd(id, reason),
    // Also on failure: a 409 CALL_ALREADY_OVER means the screen is stale.
    onSettled: (_data, _error, { id }) =>
      Promise.all([
        qc.invalidateQueries({ queryKey: callKeys.detail(id) }),
        qc.invalidateQueries({ queryKey: callKeys.lists() }),
        qc.invalidateQueries({ queryKey: callKeys.summaries() }),
      ]),
  });
};
