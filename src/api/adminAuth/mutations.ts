import { useMutation } from "@tanstack/react-query";
import { clearAdminSession, readAdminSession, saveAdminSession } from "@/lib/adminSession";
import { ApiError } from "@/lib/http";
import { adminAuthApi } from "./api";
import type { AdminLoginInput } from "./types";

export const useAdminLogin = () =>
  useMutation({
    mutationFn: ({ email, password }: AdminLoginInput) =>
      adminAuthApi.login({ email: email.trim(), password }),
    onSuccess: (result) =>
      saveAdminSession({
        accessToken: result.accessToken,
        refreshToken: result.refreshToken,
        expiresAt: Date.now() + result.expiresIn * 1000,
        admin: result.admin,
      }),
  });

/** Ends the session locally first (instant), then tells the server on a best-effort basis. */
export function signOut() {
  const token = readAdminSession()?.accessToken;
  clearAdminSession();
  if (token) void adminAuthApi.logout(token).catch(() => undefined);
}

export const useChangePassword = () =>
  useMutation({ mutationFn: adminAuthApi.changePassword });

export interface LoginErrorView {
  /** Form-level message. */
  message: string;
  /** Field-level messages from VALIDATION_ERROR details. */
  fields: Partial<Record<"email" | "password", string>>;
}

/** Maps API failures to what the sign-in form should show. */
export function describeLoginError(error: unknown): LoginErrorView {
  if (!(error instanceof ApiError)) {
    return { message: "Something went wrong. Please try again.", fields: {} };
  }
  switch (error.code) {
    case "NETWORK_ERROR":
      return { message: "Cannot reach the server. Check your connection.", fields: {} };
    case "UNAUTHORIZED":
      // Wrong password and unknown email deliberately look the same.
      return { message: "Invalid email or password.", fields: {} };
    case "FORBIDDEN":
    case "ACCOUNT_BLOCKED":
      return { message: error.message || "This account is not allowed to sign in.", fields: {} };
    case "RATE_LIMITED":
      return {
        message: error.retryAfter
          ? `Too many attempts. Try again in ${error.retryAfter} seconds.`
          : "Too many attempts. Please wait a moment and try again.",
        fields: {},
      };
    case "VALIDATION_ERROR": {
      const fields: LoginErrorView["fields"] = {};
      if (Array.isArray(error.details)) {
        for (const d of error.details as { path?: unknown; message?: string }[]) {
          const key = String(Array.isArray(d.path) ? d.path[0] : d.path);
          if ((key === "email" || key === "password") && d.message) fields[key] ??= d.message;
        }
      }
      return { message: Object.keys(fields).length ? "" : error.message, fields };
    }
    default:
      return { message: error.message || "Sign in failed.", fields: {} };
  }
}
