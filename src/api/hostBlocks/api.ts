import { adminApi } from "@/lib/adminApi";
import { buildQuery } from "@/lib/query";
import type { Data, Query } from "../types";

const BASE = "/api/v1/admin/host-blocks";

export type BlockPage = Data<typeof BASE, "get">;
export type HostBlock = BlockPage["items"][number];
export type BlockDetail = Data<"/api/v1/admin/host-blocks/{id}", "get">;
export type BlockFilters = Pick<Query<typeof BASE, "get">, "state" | "hostId" | "userId" | "q" | "from" | "to">;

export const hostBlocksApi = {
  list: (f: BlockFilters, cursor: string | undefined, limit: number, signal?: AbortSignal) =>
    adminApi<BlockPage>(`${BASE}${buildQuery({ ...f, cursor, limit })}`, { signal }),

  detail: (id: string, signal?: AbortSignal) => adminApi<BlockDetail>(`${BASE}/${id}`, { signal }),

  /** Lifts an active block. The answer is the updated block. Nobody is notified. */
  remove: (id: string, note: string) => adminApi<BlockDetail>(`${BASE}/${id}/remove`, { method: "POST", body: { note } }),
};
