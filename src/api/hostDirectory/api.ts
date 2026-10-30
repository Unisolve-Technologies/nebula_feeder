import { adminApi } from "@/lib/adminApi";
import { buildQuery } from "@/lib/query";
import type { DirectoryFilters, DirectoryPage } from "./types";

export const hostDirectoryApi = {
  list: (f: DirectoryFilters, cursor: string | undefined, signal?: AbortSignal) =>
    adminApi<DirectoryPage>(
      `/api/v1/admin/host-directory${buildQuery({ ...f, suspended: f.suspended || undefined, cursor, limit: 30 })}`,
      { signal },
    ),
};
