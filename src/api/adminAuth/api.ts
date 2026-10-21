import { api } from "@/lib/api";
import type { AdminLoginInput, AdminLoginResult } from "./types";

export const adminAuthApi = {
  login: (input: AdminLoginInput) =>
    api<AdminLoginResult>("/api/v1/admin/auth/login", {
      method: "POST",
      body: input,
    }),
};
