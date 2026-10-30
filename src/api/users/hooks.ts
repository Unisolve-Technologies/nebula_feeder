import { keepPreviousData, useInfiniteQuery } from "@tanstack/react-query";
import { validateDays } from "@/lib/directory";
import { usersApi } from "./api";
import type { UserFilters } from "./types";

export const userKeys = {
  all: ["users"] as const,
  list: (f: UserFilters) => [...userKeys.all, "list", f] as const,
};

/** The filters are in the key, so any change starts again from the first page. */
export const useUsers = (filters: UserFilters) =>
  useInfiniteQuery({
    queryKey: userKeys.list(filters),
    queryFn: ({ pageParam, signal }) => usersApi.list(filters, pageParam, signal),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (page) => page.nextCursor ?? undefined,
    enabled: validateDays(filters.from, filters.to) === null,
    placeholderData: keepPreviousData,
  });
