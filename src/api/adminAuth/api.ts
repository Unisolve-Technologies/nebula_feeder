import { adminApi } from "@/lib/adminApi";
import { api } from "@/lib/api";
import type { Data } from "../types";
import type { AdminLoginInput, AdminLoginResult, AdminMe, ChangePasswordInput } from "./types";

const base = "/api/v1/admin/auth";

export const adminAuthApi = {
  login: (input: AdminLoginInput) =>
    api<AdminLoginResult>(`${base}/login`, { method: "POST", body: input }),
  me: (signal?: AbortSignal) => adminApi<AdminMe>(`${base}/me`, { signal }),
  /** Takes the token explicitly: the stored session is cleared before this runs. */
  logout: (token: string) =>
    api<Data<"/api/v1/admin/auth/logout", "post">>(`${base}/logout`, {
      method: "POST",
      token,
    }),
  changePassword: (input: ChangePasswordInput) =>
    adminApi<Data<"/api/v1/admin/auth/password", "put">>(`${base}/password`, {
      method: "PUT",
      body: input,
    }),
  queuesSession: () =>
    adminApi<Data<"/api/v1/admin/auth/queues-session", "post">>(`${base}/queues-session`, {
      method: "POST",
    }),
};
