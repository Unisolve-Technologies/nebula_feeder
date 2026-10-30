import { useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { accessKeys, useAdminOptions, useModules, useRoles, useStaff, useStaffMutations } from "@/api/access/hooks";
import type { StaffAccount } from "@/api/access/api";
import ResetPasswordDialog from "@/components/access/ResetPasswordDialog";
import StaffDialog from "@/components/access/StaffDialog";
import ConfirmDialog from "@/components/common/ConfirmDialog";
import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import PageMeta from "@/components/common/PageMeta";
import { ToneBadge } from "@/components/directory/DirectoryBits";
import { SearchBox, SelectFilter } from "@/components/filters/FilterBits";
import { LoadMore } from "@/components/payouts/PayoutBits";
import QueryStatus from "@/components/reference/QueryStatus";
import { cardShell, td, th } from "@/components/revenue/RevenueBits";
import Badge from "@/components/ui/badge/Badge";
import Button from "@/components/ui/button/Button";
import { useLevel } from "@/hooks/useCan";
import { useInfiniteSentinel } from "@/hooks/useInfiniteSentinel";
import { useUrlFilters } from "@/hooks/useUrlFilters";
import { describeStaffActionError, statusBadge } from "@/lib/access";
import { oneOf, userQuery } from "@/lib/directory";
import { formatIstDateTime } from "@/lib/ist";
import { toast } from "@/lib/toast";
import { cn } from "@/utils";

type Dialog =
  | { kind: "create" }
  | { kind: "edit"; staff: StaffAccount }
  | { kind: "password"; staff: StaffAccount }
  | { kind: "disable"; staff: StaffAccount }
  | { kind: "delete"; staff: StaffAccount };

const STATUSES = ["active", "disabled"] as const;
const rowButton = "!px-2.5 !py-1.5 text-xs";

export default function StaffPage() {
  const qc = useQueryClient();
  const level = useLevel();
  const { params, set } = useUrlFilters();
  const q = params.get("q") ?? undefined;
  const status = oneOf(params.get("status"), STATUSES);
  // Only the super admin may filter by admin; the server ignores it for everyone else.
  const adminId = level.isSuperAdmin ? (params.get("adminId") ?? undefined) : undefined;
  const filters = useMemo(() => ({ q, status, adminId }), [q, status, adminId]);

  const staff = useStaff(filters);
  const roles = useRoles();
  const modules = useModules();
  const adminOptions = useAdminOptions(level.isSuperAdmin);
  const mutations = useStaffMutations();
  const sentinel = useInfiniteSentinel(staff);
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const rows = staff.data?.pages.flatMap((p) => p.items) ?? [];
  const refresh = () => void qc.invalidateQueries({ queryKey: accessKeys.all });
  const close = () => setDialog(null);
  const ready = Boolean(roles.data && modules.data) && (!level.isSuperAdmin || Boolean(adminOptions.data));

  function act(run: (handlers: { onSuccess: () => void; onError: (e: unknown) => void }) => void, success: string) {
    run({
      onSuccess: () => {
        toast(success);
        close();
      },
      onError: (e) => {
        const view = describeStaffActionError(e);
        toast(view.message, "error");
        if (view.refresh) refresh();
        close();
      },
    });
  }

  const setStatus = (s: StaffAccount, next: "active" | "disabled") =>
    act((h) => mutations.setStatus.mutate({ id: s.id, status: next }, h), next === "disabled" ? `${s.name ?? s.email} disabled and signed out.` : `${s.name ?? s.email} enabled.`);

  return (
    <>
      <PageMeta title="Staff | Nebula Admin" description="Staff accounts and the roles they hold." />
      <PageBreadcrumb pageTitle="Staff" />
      <div className={cn(cardShell, "pb-4")}>
        <div className="flex flex-wrap items-end justify-between gap-3 p-5">
          <div className="flex flex-wrap items-end gap-3">
            <SearchBox id="stf-q" label="Search" placeholder="Name or email" applied={q} toQuery={userQuery} onApply={(v) => set("q", v)} tooShort="Type at least 2 characters" />
            <SelectFilter
              id="stf-status"
              label="Status"
              value={status}
              options={STATUSES.map((s) => ({ value: s, label: statusBadge(s).label }))}
              onChange={(v) => set("status", v)}
            />
            {level.isSuperAdmin && (
              <SelectFilter
                id="stf-admin-filter"
                label="Admin"
                allLabel="All admins"
                value={adminId}
                options={(adminOptions.data?.items ?? []).map((a) => ({ value: a.id, label: a.name ?? a.email }))}
                onChange={(v) => set("adminId", v)}
                className="w-56"
              />
            )}
          </div>
          <Button type="button" size="sm" disabled={!ready} onClick={() => setDialog({ kind: "create" })}>
            Create staff
          </Button>
        </div>

        <QueryStatus
          isPending={staff.isPending}
          isError={staff.isError && !staff.data}
          error={staff.error}
          isEmpty={rows.length === 0}
          emptyMessage="No staff yet. Create one"
          forbiddenMessage="You don’t have access to staff"
          onRetry={() => staff.refetch()}
        >
          <div className={cn("max-w-full overflow-x-auto transition", staff.isPlaceholderData && "opacity-60")} aria-busy={staff.isFetching}>
            <table className="w-full min-w-[1000px]">
              <caption className="sr-only">Staff accounts</caption>
              <thead className="border-b border-gray-100 dark:border-white/5">
                <tr>
                  <th scope="col" className={th}>Staff</th>
                  <th scope="col" className={th}>Role</th>
                  {level.isSuperAdmin && <th scope="col" className={th}>Admin</th>}
                  <th scope="col" className={th}>Status</th>
                  <th scope="col" className={th}>Last login (IST)</th>
                  <th scope="col" className={th}>Created (IST)</th>
                  <th scope="col" className={th}><span className="sr-only">Actions</span></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-white/5">
                {rows.map((s) => (
                  <tr key={s.id}>
                    <td className={td}>
                      <div className="font-medium text-gray-800 dark:text-white/90">{s.name ?? "—"}</div>
                      <div className="text-xs text-gray-500 dark:text-gray-400">{s.email}</div>
                    </td>
                    <td className={td}>{s.role ? <Badge size="sm" color="info">{s.role}</Badge> : <span className="text-gray-400">—</span>}</td>
                    {level.isSuperAdmin && <td className={td}>{s.adminName ?? <span className="text-gray-500">Super admin</span>}</td>}
                    <td className={td}><ToneBadge spec={statusBadge(s.status)} /></td>
                    <td className={cn(td, "whitespace-nowrap")}>{s.lastLoginAt ? formatIstDateTime(s.lastLoginAt) : "Never"}</td>
                    <td className={cn(td, "whitespace-nowrap")}>{formatIstDateTime(s.createdAt)}</td>
                    <td className={td}>
                      <div className="flex flex-wrap justify-end gap-1.5">
                        <Button type="button" size="sm" variant="outline" className={rowButton} disabled={!ready} onClick={() => setDialog({ kind: "edit", staff: s })}>Edit</Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          className={rowButton}
                          disabled={mutations.setStatus.isPending}
                          onClick={() => (s.status === "active" ? setDialog({ kind: "disable", staff: s }) : setStatus(s, "active"))}
                        >
                          {s.status === "active" ? "Disable" : "Enable"}
                        </Button>
                        <Button type="button" size="sm" variant="outline" className={rowButton} onClick={() => setDialog({ kind: "password", staff: s })}>Reset password</Button>
                        <Button type="button" size="sm" variant="outline" className={cn(rowButton, "!border-error-300 !text-error-600 dark:!text-error-500")} onClick={() => setDialog({ kind: "delete", staff: s })}>Delete</Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div ref={sentinel} className="flex justify-center px-5 pt-4">
            <LoadMore hasNextPage={staff.hasNextPage} isFetchingNextPage={staff.isFetchingNextPage} onClick={() => staff.fetchNextPage()} />
          </div>
        </QueryStatus>
      </div>

      {(dialog?.kind === "create" || dialog?.kind === "edit") && roles.data && modules.data && (
        <StaffDialog
          staff={dialog.kind === "edit" ? dialog.staff : undefined}
          roles={roles.data.items}
          admins={adminOptions.data?.items ?? []}
          catalog={modules.data.items}
          isSuperAdmin={level.isSuperAdmin}
          meId={level.id}
          onClose={close}
        />
      )}
      {dialog?.kind === "password" && (
        <ResetPasswordDialog
          name={dialog.staff.name ?? dialog.staff.email}
          pending={mutations.resetPassword.isPending}
          onClose={close}
          reset={(newPassword, handlers) => mutations.resetPassword.mutate({ id: dialog.staff.id, newPassword }, handlers)}
        />
      )}
      {dialog?.kind === "disable" && (
        <ConfirmDialog
          isOpen
          destructive
          title={`Disable ${dialog.staff.name ?? dialog.staff.email}?`}
          description="Disabling signs them out at once."
          confirmLabel="Disable"
          loading={mutations.setStatus.isPending}
          onCancel={close}
          onConfirm={() => setStatus(dialog.staff, "disabled")}
        />
      )}
      {dialog?.kind === "delete" && (
        <ConfirmDialog
          isOpen
          destructive
          title={`Delete ${dialog.staff.name ?? dialog.staff.email}?`}
          description="They are signed out at once and their email can be used again."
          confirmLabel="Delete staff"
          loading={mutations.remove.isPending}
          onCancel={close}
          onConfirm={() => act((h) => mutations.remove.mutate(dialog.staff.id, h), `${dialog.staff.name ?? dialog.staff.email} deleted.`)}
        />
      )}
    </>
  );
}
