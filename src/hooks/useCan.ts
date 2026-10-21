import { useQuery } from "@tanstack/react-query";
import { adminAuthApi } from "@/api/adminAuth/api";
import type { Permission } from "@/api/adminAuth/types";
import { useAdminSession } from "./useAdminSession";

/** The signed-in admin as the server sees them (role + current permissions). */
export function useAdminMe() {
  const session = useAdminSession();
  return useQuery({
    queryKey: ["admin", "me"],
    queryFn: ({ signal }) => adminAuthApi.me(signal),
    enabled: Boolean(session),
    staleTime: 5 * 60_000,
  });
}

/**
 * Permission check for hiding or disabling UI. The server enforces it too, so a
 * wrong answer here only costs a 403, never a leak. Falls back to the permissions
 * returned at login until /me answers.
 */
export function useCan() {
  const session = useAdminSession();
  const { data: me } = useAdminMe();
  const role = me?.role ?? session?.admin.role;
  const permissions = me?.permissions ?? session?.admin.permissions ?? [];
  return (permission: Permission) =>
    role === "super_admin" || permissions.includes(permission);
}
