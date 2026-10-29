import {
  keepPreviousData,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { ApiError } from "@/lib/http";
import { validateDayRange } from "@/lib/payouts";
import { payoutsApi } from "./api";
import type { AdjustmentBody, HistoryFilters, PayBody, PerformanceFilters, ReverseBody } from "./types";

export const payoutKeys = {
  all: ["payouts"] as const,
  overview: (to: string | undefined) => [...payoutKeys.all, "overview", to ?? "default"] as const,
  host: (hostId: string) => [...payoutKeys.all, "host", hostId] as const,
  preview: (hostId: string, from?: string, to?: string) =>
    [...payoutKeys.host(hostId), "preview", from ?? "", to ?? ""] as const,
  adjustments: (hostId: string) => [...payoutKeys.host(hostId), "adjustments"] as const,
  history: (f: HistoryFilters) => [...payoutKeys.all, "history", f.hostId ?? "all", f.status ?? "any"] as const,
  detail: (payoutId: string) => [...payoutKeys.all, "detail", payoutId] as const,
  performance: (f: PerformanceFilters) => [...payoutKeys.all, "performance", f] as const,
  performanceSummary: (f: PerformanceFilters) => [...payoutKeys.all, "performance-summary", f] as const,
};

export const useOverview = (to: string | undefined) =>
  useInfiniteQuery({
    queryKey: payoutKeys.overview(to),
    queryFn: ({ pageParam, signal }) => payoutsApi.overview(to, pageParam, signal),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (page) => page.nextCursor ?? undefined,
    placeholderData: keepPreviousData,
  });

export const usePayoutPreview = (hostId: string, from?: string, to?: string) =>
  useQuery({
    queryKey: payoutKeys.preview(hostId, from, to),
    queryFn: ({ signal }) => payoutsApi.preview(hostId, from, to, signal),
    enabled: Boolean(hostId) && validateDayRange(from, to) === null,
    placeholderData: keepPreviousData,
  });

export const useAdjustments = (hostId: string) =>
  useInfiniteQuery({
    queryKey: payoutKeys.adjustments(hostId),
    queryFn: ({ pageParam, signal }) => payoutsApi.adjustments(hostId, pageParam, signal),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (page) => page.nextCursor ?? undefined,
  });

export const usePayoutHistory = (filters: HistoryFilters = {}) =>
  useInfiniteQuery({
    queryKey: payoutKeys.history(filters),
    queryFn: ({ pageParam, signal }) => payoutsApi.history(filters, pageParam, signal),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (page) => page.nextCursor ?? undefined,
    placeholderData: keepPreviousData,
  });

export const usePayoutDetail = (payoutId: string) =>
  useQuery({
    queryKey: payoutKeys.detail(payoutId),
    queryFn: ({ signal }) => payoutsApi.detail(payoutId, signal),
    enabled: Boolean(payoutId),
    // A missing payout will not appear on retry.
    retry: (count, error) => !(error instanceof ApiError && error.status === 404) && count < 2,
  });

export const usePerformance = (filters: PerformanceFilters) =>
  useInfiniteQuery({
    queryKey: payoutKeys.performance(filters),
    queryFn: ({ pageParam, signal }) => payoutsApi.performance(filters, pageParam, signal),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (page) => page.nextCursor ?? undefined,
    enabled: validateDayRange(filters.from, filters.to) === null,
    placeholderData: keepPreviousData,
  });

export const usePerformanceSummary = (filters: PerformanceFilters) =>
  useQuery({
    queryKey: payoutKeys.performanceSummary(filters),
    queryFn: ({ signal }) => payoutsApi.performanceSummary(filters, signal),
    enabled: validateDayRange(filters.from, filters.to) === null,
    placeholderData: keepPreviousData,
  });

/**
 * Money moved, so every list that shows it is stale: refetch them all, on success AND
 * on failure (a failed pay usually means someone else already settled those days).
 */
function useRefetchPayouts() {
  const qc = useQueryClient();
  return () => qc.invalidateQueries({ queryKey: payoutKeys.all });
}

/** The caller supplies the Idempotency-Key, one per dialog opening, so retries cannot pay twice. */
export const usePayHost = (hostId: string) => {
  const refetch = useRefetchPayouts();
  return useMutation({
    mutationFn: ({ body, key }: { body: PayBody; key: string }) => payoutsApi.pay(hostId, body, key),
    onSettled: refetch,
  });
};

/** Refetches every payout list too: the reversed days are unpaid again in the overview. */
export const useReversePayout = (payoutId: string) => {
  const refetch = useRefetchPayouts();
  return useMutation({
    mutationFn: ({ body, key }: { body: ReverseBody; key: string }) => payoutsApi.reverse(payoutId, body, key),
    onSettled: refetch,
  });
};

export const useAdjustHost =(hostId: string) => {
  const refetch = useRefetchPayouts();
  return useMutation({
    mutationFn: ({ body, key }: { body: AdjustmentBody; key: string }) => payoutsApi.adjust(hostId, body, key),
    onSettled: refetch,
  });
};
