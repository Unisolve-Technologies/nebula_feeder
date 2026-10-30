import { adminApi } from "@/lib/adminApi";
import { buildQuery } from "@/lib/query";
import type { Scope, SwitchItem, UpdateBody } from "@/lib/maintenance";
import type { HistoryPage, MaintenanceList } from "./types";

const base = "/api/v1/admin/maintenance";

export const maintenanceApi = {
  list: (signal?: AbortSignal) => adminApi<MaintenanceList>(base, { signal }),

  /** Fields left out keep their stored value; a time sent as null is cleared. */
  update: (scope: Scope, body: UpdateBody) => adminApi<SwitchItem>(`${base}/${scope}`, { method: "PUT", body }),

  history: (scope: Scope | undefined, cursor: string | undefined, signal?: AbortSignal) =>
    adminApi<HistoryPage>(`${base}/history${buildQuery({ scope, cursor, limit: 30 })}`, { signal }),
};
