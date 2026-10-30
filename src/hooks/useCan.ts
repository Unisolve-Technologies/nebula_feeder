import { useQuery } from "@tanstack/react-query";
import { adminAuthApi } from "@/api/adminAuth/api";
import type { Permission } from "@/api/adminAuth/types";
import { canManageAdmins, canManageStaff, type Level } from "@/lib/access";
import { useAdminSession } from "./useAdminSession";

/**
 * The signed-in admin as the server sees them: level, role name, modules and permissions.
 * Re-read when the window regains focus and about every minute (react-query pauses that while the
 * tab is hidden), so modules the super admin gives or takes away show up without signing in again.
 */
export function useAdminMe() {
  const session = useAdminSession();
  return useQuery({
    queryKey: ["admin", "me"],
    queryFn: ({ signal }) => adminAuthApi.me(signal),
    enabled: Boolean(session),
    staleTime: 20_000,
    refetchInterval: 60_000,
    refetchOnWindowFocus: true,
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
  const permissions: string[] = me?.permissions ?? session?.admin.permissions ?? [];
  return (permission: Permission) => role === "super_admin" || permissions.includes(permission);
}

/** The account's level, for the access-management screens (Admins, Staff, Roles). */
export function useLevel() {
  const session = useAdminSession();
  const { data: me } = useAdminMe();
  const profile = me ?? session?.admin;
  const role = profile?.role as Level | undefined;
  return {
    role,
    id: profile?.id,
    roleName: profile?.roleName ?? null,
    modules: (profile?.modules ?? []) as string[],
    isSuperAdmin: role === "super_admin",
    canManageAdmins: canManageAdmins(role),
    canManageStaff: canManageStaff(role),
  };
}
