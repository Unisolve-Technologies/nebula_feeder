import { useInfiniteQuery, useMutation, useQuery } from "@tanstack/react-query";
import { ApiError } from "@/lib/http";
import { filenameFromDisposition, validateRange, type ReportKind } from "@/lib/revenue";
import { toast } from "@/lib/toast";
import { revenueApi } from "./api";
import type { GroupBy, RevenueRange } from "./types";

export const revenueKeys = {
  all: ["revenue"] as const,
  summary: (r: RevenueRange) => [...revenueKeys.all, "summary", r.from, r.to] as const,
  daily: (r: RevenueRange, g: GroupBy) => [...revenueKeys.all, "daily", g, r.from, r.to] as const,
  plans: (r: RevenueRange) => [...revenueKeys.all, "plans", r.from, r.to] as const,
  hosts: (r: RevenueRange, limit: number) => [...revenueKeys.all, "hosts", limit, r.from, r.to] as const,
  bonuses: (r: RevenueRange) => [...revenueKeys.all, "bonuses", r.from, r.to] as const,
};

// Revenue is read on demand: no polling, and no refetch just because the window regained focus.
// The admin refreshes by hand.
const manual = { staleTime: Infinity, refetchOnWindowFocus: false } as const;

/** False when the range is one the backend would refuse, so no request is wasted. */
const rangeOk = (r: RevenueRange) => validateRange(r.from, r.to) === null;

export const useRevenueSummary = (r: RevenueRange) =>
  useQuery({ queryKey: revenueKeys.summary(r), queryFn: ({ signal }) => revenueApi.summary(r, signal), enabled: rangeOk(r), ...manual });

export const useRevenueDaily = (r: RevenueRange, groupBy: GroupBy) =>
  useQuery({ queryKey: revenueKeys.daily(r, groupBy), queryFn: ({ signal }) => revenueApi.daily(r, groupBy, signal), enabled: rangeOk(r), ...manual });

export const useRevenuePlans = (r: RevenueRange, enabled = true) =>
  useQuery({ queryKey: revenueKeys.plans(r), queryFn: ({ signal }) => revenueApi.plans(r, signal), enabled: enabled && rangeOk(r), ...manual });

export const useRevenueHosts = (r: RevenueRange, limit: number, enabled = true) =>
  useQuery({ queryKey: revenueKeys.hosts(r, limit), queryFn: ({ signal }) => revenueApi.hosts(r, limit, signal), enabled: enabled && rangeOk(r), ...manual });

/** The cursor lives in the query, and the range is in the key, so a new range starts from page one. */
export const useRevenueBonuses = (r: RevenueRange) =>
  useInfiniteQuery({
    queryKey: revenueKeys.bonuses(r),
    queryFn: ({ pageParam, signal }) => revenueApi.bonuses(r, pageParam, signal),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (page) => page.nextCursor ?? undefined,
    enabled: rangeOk(r),
    ...manual,
  });

function saveBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  // Give the browser a tick to start the download before releasing the file.
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Downloads a report. The button is disabled while `isPending` (the export is rate-limited). */
export function useRevenueExport() {
  return useMutation({
    mutationFn: async ({ report, range, groupBy }: { report: ReportKind; range: RevenueRange; groupBy?: GroupBy }) => {
      const { blob, disposition } = await revenueApi.export(report, range, groupBy);
      const fallback = `revenue-${report}-${range.from}_${range.to}.csv`;
      const filename = filenameFromDisposition(disposition, fallback);
      saveBlob(blob, filename);
      return filename;
    },
    onSuccess: (filename) => toast(`Downloaded ${filename}`),
    onError: (e) => {
      if (e instanceof ApiError && e.status === 400) toast(e.message || "Too many rows, narrow the date range", "error");
      else if (e instanceof ApiError && e.status === 429) toast("Too many downloads. Wait a minute and try again.", "error");
      else if (e instanceof ApiError && e.status === 403) toast("You don’t have access to revenue", "error");
      else toast("The download failed. Please try again.", "error");
    },
  });
}
