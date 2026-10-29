import { adminApi, adminDownload } from "@/lib/adminApi";
import type { ReportKind } from "@/lib/revenue";
import type { GroupBy, RevenueBonuses, RevenueDaily, RevenueHosts, RevenuePlans, RevenueRange, RevenueSummary } from "./types";

const base = "/api/v1/admin/revenue";

const qs = (entries: Record<string, string | number | undefined>) => {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(entries)) if (v !== undefined && v !== "") q.set(k, String(v));
  const s = q.toString();
  return s ? `?${s}` : "";
};

export const revenueApi = {
  summary: (r: RevenueRange, signal?: AbortSignal) =>
    adminApi<RevenueSummary>(`${base}/summary${qs({ from: r.from, to: r.to })}`, { signal }),

  daily: (r: RevenueRange, groupBy: GroupBy, signal?: AbortSignal) =>
    adminApi<RevenueDaily>(`${base}/daily${qs({ from: r.from, to: r.to, groupBy })}`, { signal }),

  plans: (r: RevenueRange, signal?: AbortSignal) =>
    adminApi<RevenuePlans>(`${base}/plans${qs({ from: r.from, to: r.to })}`, { signal }),

  hosts: (r: RevenueRange, limit: number, signal?: AbortSignal) =>
    adminApi<RevenueHosts>(`${base}/hosts${qs({ from: r.from, to: r.to, limit })}`, { signal }),

  bonuses: (r: RevenueRange, cursor: string | undefined, signal?: AbortSignal) =>
    adminApi<RevenueBonuses>(`${base}/bonuses${qs({ from: r.from, to: r.to, cursor, limit: 30 })}`, { signal }),

  /** A CSV file. `groupBy` only matters for the daily report. */
  export: (report: ReportKind, r: RevenueRange, groupBy?: GroupBy) =>
    adminDownload(
      `${base}/export${qs({ report, from: r.from, to: r.to, groupBy: report === "daily" ? groupBy : undefined })}`,
    ),
};
