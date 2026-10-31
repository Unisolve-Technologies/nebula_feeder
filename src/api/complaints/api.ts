import { adminApi } from "@/lib/adminApi";
import { buildQuery } from "@/lib/query";
import type { Data, Query } from "../types";

const BASE = "/api/v1/admin/complaints";

export type ComplaintPage = Data<typeof BASE, "get">;
export type ComplaintItem = ComplaintPage["items"][number];
export type ComplaintDetail = Data<"/api/v1/admin/complaints/{id}", "get">;
export type ComplaintFilters = Pick<Query<typeof BASE, "get">, "status" | "reason" | "hostId" | "complainantId" | "q" | "from" | "to">;

export const complaintsApi = {
  list: (f: ComplaintFilters, cursor: string | undefined, limit: number, signal?: AbortSignal) =>
    adminApi<ComplaintPage>(`${BASE}${buildQuery({ ...f, cursor, limit })}`, { signal }),

  detail: (id: string, signal?: AbortSignal) => adminApi<ComplaintDetail>(`${BASE}/${id}`, { signal }),

  /** The complaint was not valid. The answer is the updated detail. */
  dismiss: (id: string, note: string) => adminApi<ComplaintDetail>(`${BASE}/${id}/dismiss`, { method: "POST", body: { note } }),

  /** The complaint was valid: suspends the host and closes the complaint. The answer is the updated detail. */
  suspendHost: (id: string, note: string) => adminApi<ComplaintDetail>(`${BASE}/${id}/suspend-host`, { method: "POST", body: { note } }),
};
