import { adminApi } from "@/lib/adminApi";
import { buildQuery } from "@/lib/query";
import type { OtpCode, OtpFilters, OtpLogPage } from "./types";

const base = "/api/v1/admin/otp-logs";

export const otpApi = {
  list: (f: OtpFilters, cursor: string | undefined, signal?: AbortSignal) =>
    adminApi<OtpLogPage>(`${base}${buildQuery({ ...f, cursor, limit: 30 })}`, { signal }),

  /** Never called automatically or in bulk, and its result must never reach a cache. */
  code: (id: string) => adminApi<OtpCode>(`${base}/${id}/code`),
};
