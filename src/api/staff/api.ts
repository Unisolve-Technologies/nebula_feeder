import { adminApi } from "@/lib/adminApi";
import type { Body, Data } from "../types";

const BASE = "/api/v1/admin/staff";

export type StaffPage = Data<typeof BASE, "get">;
export type StaffAccount = StaffPage["items"][number];
export type NewStaff = Body<typeof BASE, "post">;
export type StaffStatus = Body<"/api/v1/admin/staff/{id}/status", "patch">["status"];

export const staffApi = {
  list: (cursor: string | undefined, signal?: AbortSignal) => {
    const query = new URLSearchParams({ limit: "20" });
    if (cursor) query.set("cursor", cursor);
    return adminApi<StaffPage>(`${BASE}?${query}`, { signal });
  },
  create: (input: NewStaff) => adminApi<StaffAccount>(BASE, { method: "POST", body: input }),
  setStatus: (id: string, status: StaffStatus) =>
    adminApi<StaffAccount>(`${BASE}/${id}/status`, { method: "PATCH", body: { status } }),
  resetPassword: (id: string, newPassword: string) =>
    adminApi<{ reset: boolean }>(`${BASE}/${id}/password`, { method: "PUT", body: { newPassword } }),
};
