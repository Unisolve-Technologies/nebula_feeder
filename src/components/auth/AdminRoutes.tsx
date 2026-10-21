import type { ReactNode } from "react";
import { Navigate, useLocation } from "react-router";
import { useAdminSession } from "@/hooks/useAdminSession";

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
