import type { ReactNode } from "react";
import type { Permission } from "@/api/adminAuth/types";
import { useCan } from "@/hooks/useCan";

export function NoAccess({ what = "this page" }: { what?: string }) {
  return (
    <div className="rounded-2xl border border-gray-200 bg-white px-6 py-16 text-center dark:border-gray-800 dark:bg-white/3">
      <h2 className="text-lg font-semibold text-gray-800 dark:text-white/90">No access</h2>
      <p className="mt-2 text-sm text-gray-500 dark:text-gray-400">
        You do not have permission to view {what}. Ask a super admin if you need it.
      </p>
    </div>
  );
}

/** Route-level gate. The server enforces permissions as well; this just avoids a dead page. */
export default function RequirePermission({
  permission,
  children,
}: {
  permission: Permission;
  children: ReactNode;
}) {
  const can = useCan();
  return can(permission) ? children : <NoAccess />;
}
