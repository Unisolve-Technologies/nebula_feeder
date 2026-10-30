import { useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { Link } from "react-router";
import { accessKeys, useAdminMutations, useAdmins, useModules } from "@/api/access/hooks";
import type { AdminAccount } from "@/api/access/api";
import { AdminFormDialog, DeleteAdminDialog } from "@/components/access/AdminDialogs";
import ResetPasswordDialog from "@/components/access/ResetPasswordDialog";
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
import { useInfiniteSentinel } from "@/hooks/useInfiniteSentinel";
import { useUrlFilters } from "@/hooks/useUrlFilters";
import { describeAdminActionError, moduleChips, statusBadge } from "@/lib/access";
import { oneOf, userQuery } from "@/lib/directory";
import { formatIstDateTime } from "@/lib/ist";
import { toast } from "@/lib/toast";
import { cn } from "@/utils";

type Dialog =
  | { kind: "create" }
  | { kind: "edit"; admin: AdminAccount }
  | { kind: "password"; admin: AdminAccount }
  | { kind: "disable"; admin: AdminAccount }
  | { kind: "delete"; admin: AdminAccount };

const STATUSES = ["active", "disabled"] as const;
const rowButton = "!px-2.5 !py-1.5 text-xs";

export default function AdminsPage() {
  const qc = useQueryClient();
  const { params, set } = useUrlFilters();
  const q = params.get("q") ?? undefined;
  const status = oneOf(params.get("status"), STATUSES);
  const filters = useMemo(() => ({ q, status }), [q, status]);

  const admins = useAdmins(filters);
  const modules = useModules();
  const mutations = useAdminMutations();
  const sentinel = useInfiniteSentinel(admins);
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const rows = admins.data?.pages.flatMap((p) => p.items) ?? [];
  const labels = useMemo(() => Object.fromEntries((modules.data?.items ?? []).map((m) => [m.key, m.label])), [modules.data]);
  const refresh = () => void qc.invalidateQueries({ queryKey: accessKeys.all });
  const close = () => setDialog(null);

  function setStatus(admin: AdminAccount, next: "active" | "disabled", done?: () => void) {
    mutations.setStatus.mutate(
      { id: admin.id, status: next },
      {
        onSuccess: () => {
          toast(next === "disabled" ? `${admin.name ?? admin.email} disabled and signed out everywhere.` : `${admin.name ?? admin.email} enabled.`);
          done?.();
        },
        onError: (e) => {
          const view = describeAdminActionError(e);
          toast(view.message, "error");
          if (view.refresh) refresh();
          done?.();
        },
      },
    );
  }

  return (
    <>
      <PageMeta title="Admins | Nebula Admin" description="Create admins and choose which modules they hold." />
      <PageBreadcrumb pageTitle="Admins" />
      <div className={cn(cardShell, "pb-4")}>
        <div className="flex flex-wrap items-end justify-between gap-3 p-5">
          <div className="flex flex-wrap items-end gap-3">
            <SearchBox id="adm-q" label="Search" placeholder="Name or email" applied={q} toQuery={userQuery} onApply={(v) => set("q", v)} tooShort="Type at least 2 characters" />
            <SelectFilter
              id="adm-status"
              label="Status"
              value={status}
              options={STATUSES.map((s) => ({ value: s, label: statusBadge(s).label }))}
              onChange={(v) => set("status", v)}
            />
          </div>
          <Button type="button" size="sm" disabled={modules.isPending || modules.isError} onClick={() => setDialog({ kind: "create" })}>
            Create admin
          </Button>
        </div>

        <QueryStatus
          isPending={admins.isPending}
          isError={admins.isError && !admins.data}
          error={admins.error}
          isEmpty={rows.length === 0}
          emptyMessage="No admins yet. Create one"
          forbiddenMessage="You don’t have access to admins"
          onRetry={() => admins.refetch()}
        >
          <div className={cn("max-w-full overflow-x-auto transition", admins.isPlaceholderData && "opacity-60")} aria-busy={admins.isFetching}>
            <table className="w-full min-w-[1100px]">
              <caption className="sr-only">Admins</caption>
              <thead className="border-b border-gray-100 dark:border-white/5">
                <tr>
                  <th scope="col" className={th}>Admin</th>
                  <th scope="col" className={th}>Modules</th>
                  <th scope="col" className={th}>Staff</th>
                  <th scope="col" className={th}>Status</th>
                  <th scope="col" className={th}>Last login (IST)</th>
                  <th scope="col" className={th}>Created (IST)</th>
                  <th scope="col" className={th}><span className="sr-only">Actions</span></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-white/5">
                {rows.map((a) => {
                  const chips = moduleChips(a.modules, labels);
                  const badge = statusBadge(a.status);
                  return (
                    <tr key={a.id}>
                      <td className={td}>
                        <div className="font-medium text-gray-800 dark:text-white/90">{a.name ?? "—"}</div>
                        <div className="text-xs text-gray-500 dark:text-gray-400">{a.email}</div>
                      </td>
                      <td className={td}>
                        <div className="flex flex-wrap gap-1">
                          {chips.shown.map((label) => (
                            <Badge key={label} size="sm" color="light">{label}</Badge>
                          ))}
                          {chips.more > 0 && (
                            <span title={a.modules.slice(3).map((k) => labels[k] ?? k).join(", ")} className="inline-flex">
                              <Badge size="sm" color="dark">+{chips.more}</Badge>
                            </span>
                          )}
                        </div>
                      </td>
                      <td className={td}>
                        <Link to={`/staff?adminId=${a.id}`} className="font-medium text-brand-500 hover:text-brand-600 dark:text-brand-400" title="See this admin’s staff">
                          {a.staffCount}
                        </Link>
                      </td>
                      <td className={td}><ToneBadge spec={badge} /></td>
                      <td className={cn(td, "whitespace-nowrap")}>{a.lastLoginAt ? formatIstDateTime(a.lastLoginAt) : "Never"}</td>
                      <td className={cn(td, "whitespace-nowrap")}>{formatIstDateTime(a.createdAt)}</td>
                      <td className={td}>
                        <div className="flex flex-wrap justify-end gap-1.5">
                          <Button type="button" size="sm" variant="outline" className={rowButton} onClick={() => setDialog({ kind: "edit", admin: a })}>Edit</Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            className={rowButton}
                            disabled={mutations.setStatus.isPending}
                            onClick={() => (a.status === "active" ? setDialog({ kind: "disable", admin: a }) : setStatus(a, "active"))}
                          >
                            {a.status === "active" ? "Disable" : "Enable"}
                          </Button>
                          <Button type="button" size="sm" variant="outline" className={rowButton} onClick={() => setDialog({ kind: "password", admin: a })}>Reset password</Button>
                          <Button type="button" size="sm" variant="outline" className={cn(rowButton, "!border-error-300 !text-error-600 dark:!text-error-500")} onClick={() => setDialog({ kind: "delete", admin: a })}>Delete</Button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div ref={sentinel} className="flex justify-center px-5 pt-4">
            <LoadMore hasNextPage={admins.hasNextPage} isFetchingNextPage={admins.isFetchingNextPage} onClick={() => admins.fetchNextPage()} />
          </div>
        </QueryStatus>
      </div>

      {dialog?.kind === "create" && modules.data && <AdminFormDialog modules={modules.data.items} onClose={close} />}
      {dialog?.kind === "edit" && modules.data && <AdminFormDialog admin={dialog.admin} modules={modules.data.items} onClose={close} />}
      {dialog?.kind === "password" && (
        <ResetPasswordDialog
          name={dialog.admin.name ?? dialog.admin.email}
          pending={mutations.resetPassword.isPending}
          onClose={close}
          reset={(newPassword, handlers) => mutations.resetPassword.mutate({ id: dialog.admin.id, newPassword }, handlers)}
        />
      )}
      {dialog?.kind === "disable" && (
        <ConfirmDialog
          isOpen
          destructive
          title={`Disable ${dialog.admin.name ?? dialog.admin.email}?`}
          description="Disabling signs them out everywhere at once. Their staff stay active."
          confirmLabel="Disable"
          loading={mutations.setStatus.isPending}
          onCancel={close}
          onConfirm={() => setStatus(dialog.admin, "disabled", close)}
        />
      )}
      {dialog?.kind === "delete" && <DeleteAdminDialog admin={dialog.admin} onClose={close} onRefresh={refresh} />}
    </>
  );
}
