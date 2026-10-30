import { keepPreviousData, useInfiniteQuery } from "@tanstack/react-query";
import { hostDirectoryApi } from "./api";
import type { DirectoryFilters } from "./types";

export const directoryKeys = {
  all: ["host-directory"] as const,
  list: (f: DirectoryFilters) => [...directoryKeys.all, "list", f] as const,
};

export const REFRESH_MS = 20_000;

/**
 * Live data: refreshes every 20 seconds, and react-query pauses that while the tab is hidden.
 * Auto-refresh only runs while the first page is all that is loaded; once the admin has loaded
 * more rows it stops (a refresh would reload every page) and they refresh by hand.
 */
export const useHostDirectory = (filters: DirectoryFilters) =>
  useInfiniteQuery({
    queryKey: directoryKeys.list(filters),
    queryFn: ({ pageParam, signal }) => hostDirectoryApi.list(filters, pageParam, signal),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (page) => page.nextCursor ?? undefined,
    placeholderData: keepPreviousData,
    refetchInterval: (query) => ((query.state.data?.pages.length ?? 1) > 1 ? false : REFRESH_MS),
    refetchIntervalInBackground: false,
  });
