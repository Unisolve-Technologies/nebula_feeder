import { adminApi } from "@/lib/adminApi";
import { filtersToQuery, type CallFilters } from "@/lib/calls";
import type { CallDetail, CallPage, CallsSummary } from "./types";

const base = "/api/v1/admin/calls";

export const callsApi = {
  list: (filters: CallFilters, cursor: string | undefined, signal?: AbortSignal) => {
    const query = filtersToQuery(filters);
    query.set("limit", "50");
    if (cursor) query.set("cursor", cursor);
    return adminApi<CallPage>(`${base}?${query}`, { signal });
  },
  /** Same filters as the list, without paging: totals for everything they match. */
  summary: (filters: CallFilters, signal?: AbortSignal) =>
    adminApi<CallsSummary>(`${base}/summary?${filtersToQuery(filters)}`, { signal }),
  get: (id: string, signal?: AbortSignal) => adminApi<CallDetail>(`${base}/${id}`, { signal }),
  forceEnd: (id: string, reason?: string) =>
    adminApi<CallDetail>(`${base}/${id}/force-end`, {
      method: "POST",
      body: reason ? { reason } : {},
    }),
};
