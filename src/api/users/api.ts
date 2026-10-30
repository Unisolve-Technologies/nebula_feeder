import { adminApi } from "@/lib/adminApi";
import { buildQuery } from "@/lib/query";
import type { UserFilters, UserPage } from "./types";

export const usersApi = {
  list: (f: UserFilters, cursor: string | undefined, signal?: AbortSignal) =>
    adminApi<UserPage>(
      `/api/v1/admin/users${buildQuery({ ...f, includeDeleted: f.includeDeleted || undefined, cursor, limit: 30 })}`,
      { signal },
    ),
};
