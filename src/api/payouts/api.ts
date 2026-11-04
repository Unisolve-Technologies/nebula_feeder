import { adminApi, adminDownload } from "@/lib/adminApi";
import type { BulkBody } from "@/lib/bulkPay";
import type {
  AdjustmentBody,
  AdjustmentPage,
  AdjustmentResult,
  BulkPayResult,
  HistoryFilters,
  HistoryPage,
  OverviewPage,
  PayBody,
  PayResult,
  PayoutDetail,
  PayoutPreview,
  PerformanceFilters,
  PerformancePage,
  PerformanceSummary,
  ReverseBody,
} from "./types";

const base = "/api/v1/admin";

const qs = (entries: Record<string, string | number | boolean | undefined>) => {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(entries)) if (v !== undefined && v !== "") q.set(k, String(v));
  const s = q.toString();
  return s ? `?${s}` : "";
};

const filterQuery = (f: PerformanceFilters) => ({
  hostId: f.hostId,
  from: f.from,
  to: f.to,
  isPaid: f.isPaid,
});

export const payoutsApi = {
  overview: (to: string | undefined, cursor: string | undefined, signal?: AbortSignal) =>
    adminApi<OverviewPage>(`${base}/payouts/overview${qs({ to, cursor, limit: 50 })}`, { signal }),

  preview: (hostId: string, from: string | undefined, to: string | undefined, signal?: AbortSignal) =>
    adminApi<PayoutPreview>(`${base}/payouts/hosts/${hostId}/preview${qs({ from, to })}`, { signal }),

  /** The Idempotency-Key makes a retried or double-clicked request settle only once. */
  pay: (hostId: string, body: PayBody, idempotencyKey: string) =>
    adminApi<PayResult>(`${base}/payouts/hosts/${hostId}/pay`, {
      method: "POST",
      body,
      headers: { "Idempotency-Key": idempotencyKey },
    }),

  /**
   * Pays many hosts in one run. It answers 200 even when some hosts failed. The same Idempotency-Key
   * returns the payouts already made instead of paying twice, so a retry after a network error is safe.
   */
  bulkPay: (body: BulkBody, idempotencyKey: string) =>
    adminApi<BulkPayResult>(`${base}/payouts/bulk-pay`, {
      method: "POST",
      body,
      headers: { "Idempotency-Key": idempotencyKey },
    }),

  /** The Excel file of who is owed what, up to `to` (or yesterday). The answer is the file, not JSON. */
  exportOwed: (to: string | undefined) => adminDownload(`${base}/payouts/export${qs({ to })}`),

  adjust: (hostId: string, body: AdjustmentBody, idempotencyKey: string) =>
    adminApi<AdjustmentResult>(`${base}/payouts/hosts/${hostId}/adjustments`, {
      method: "POST",
      body,
      headers: { "Idempotency-Key": idempotencyKey },
    }),

  adjustments: (hostId: string, cursor: string | undefined, signal?: AbortSignal) =>
    adminApi<AdjustmentPage>(`${base}/payouts/hosts/${hostId}/adjustments${qs({ cursor, limit: 50 })}`, { signal }),

  history: (f: HistoryFilters, cursor: string | undefined, signal?: AbortSignal) =>
    adminApi<HistoryPage>(`${base}/payouts/history${qs({ hostId: f.hostId, status: f.status, cursor, limit: 50 })}`, { signal }),

  detail: (payoutId: string, signal?: AbortSignal) =>
    adminApi<PayoutDetail>(`${base}/payouts/${payoutId}`, { signal }),

  /** Returns the payout, now with status "reversed". The Idempotency-Key makes a retry safe. */
  reverse: (payoutId: string, body: ReverseBody, idempotencyKey: string) =>
    adminApi<PayoutDetail>(`${base}/payouts/${payoutId}/reverse`, {
      method: "POST",
      body,
      headers: { "Idempotency-Key": idempotencyKey },
    }),

  performance: (f: PerformanceFilters, cursor: string | undefined, signal?: AbortSignal) =>
    adminApi<PerformancePage>(`${base}/host-performance${qs({ ...filterQuery(f), cursor, limit: 50 })}`, { signal }),

  /** Same filters as the list, without paging. */
  performanceSummary: (f: PerformanceFilters, signal?: AbortSignal) =>
    adminApi<PerformanceSummary>(`${base}/host-performance/summary${qs(filterQuery(f))}`, { signal }),
};
