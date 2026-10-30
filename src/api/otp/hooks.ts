import { keepPreviousData, useInfiniteQuery } from "@tanstack/react-query";
import { validateDays } from "@/lib/directory";
import { otpApi } from "./api";
import type { OtpFilters } from "./types";

export const otpKeys = {
  all: ["otp-logs"] as const,
  list: (f: OtpFilters) => [...otpKeys.all, "list", f] as const,
};

// The code endpoint has no hook on purpose: a query or mutation would keep the code in a cache.
export const useOtpLogs = (filters: OtpFilters) =>
  useInfiniteQuery({
    queryKey: otpKeys.list(filters),
    queryFn: ({ pageParam, signal }) => otpApi.list(filters, pageParam, signal),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (page) => page.nextCursor ?? undefined,
    enabled: validateDays(filters.from, filters.to) === null,
    placeholderData: keepPreviousData,
  });
