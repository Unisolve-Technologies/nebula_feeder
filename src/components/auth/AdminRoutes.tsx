import type { ReactNode } from "react";
import { Navigate, useLocation } from "react-router";
import type { Permission } from "@/api/adminAuth/types";
import { useAdminSession } from "@/hooks/useAdminSession";
import { NoAccess } from "@/components/auth/RequirePermission";
import { useCan, useLevel } from "@/hooks/useCan";

/** Renders children only for a signed-in admin; everyone else goes to /signin. */
export function RequireAdmin({ children }: { children: ReactNode }) {
  const session = useAdminSession();
  const location = useLocation();
  if (!session) {
    return <Navigate to="/signin" replace state={{ from: location }} />;
  }
  return children;
}

/** Sign-in page only for signed-out visitors; admins are sent to the dashboard. */
export function GuestOnly({ children }: { children: ReactNode }) {
  const session = useAdminSession();
  return session ? <Navigate to="/" replace /> : children;
}

/**
 * Access-management screens depend on the account's level, not on a permission:
 * "admins" is for the super admin; "staff" is for admins and the super admin.
 */
export function RequireLevel({ allow, children }: { allow: "admins" | "staff"; children: ReactNode }) {
  const level = useLevel();
  const ok = allow === "admins" ? level.canManageAdmins : level.canManageStaff;
  return ok ? children : <NoAccess />;
}

// First screen an admin can open, in menu order.
const LANDING: { path: string; permission?: Permission; level?: "admins" | "staff" }[] = [
  { path: "/hosts", permission: "hosts.view" },
  { path: "/calls", permission: "calls.view" },
  { path: "/payouts", permission: "payouts.view" },
  { path: "/pricing", permission: "pricing.view" },
  { path: "/plans", permission: "plans.view" },
  { path: "/reference", permission: "reference.view" },
  { path: "/staff", level: "staff" },
  { path: "/queues", permission: "queues.view" },
  { path: "/account" },
];

/** "/" sends the admin to the first screen they have permission for. */
export function HomeRedirect() {
  const can = useCan();
  const level = useLevel();
  const target = LANDING.find((l) => {
    if (l.permission) return can(l.permission);
    if (l.level === "staff") return level.canManageStaff;
    if (l.level === "admins") return level.canManageAdmins;
    return true;
  });
  return <Navigate to={target?.path ?? "/account"} replace />;
}
