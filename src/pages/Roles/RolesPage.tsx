import { useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { Link } from "react-router";
import { LuLock } from "react-icons/lu";
import { accessKeys, useAdminOptions, useModules, useRoleMutations, useRoles } from "@/api/access/hooks";
import type { Role } from "@/api/access/api";
import RoleDialog from "@/components/access/RoleDialog";
import ConfirmDialog from "@/components/common/ConfirmDialog";
import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import PageMeta from "@/components/common/PageMeta";
import { SelectFilter } from "@/components/filters/FilterBits";
import QueryStatus from "@/components/reference/QueryStatus";
import { cardShell } from "@/components/revenue/RevenueBits";
import Badge from "@/components/ui/badge/Badge";
import Button from "@/components/ui/button/Button";
import { useLevel } from "@/hooks/useCan";
import { useUrlFilters } from "@/hooks/useUrlFilters";
import { describeRoleDeleteError, groupByModule } from "@/lib/access";
import { toast } from "@/lib/toast";
import { cn } from "@/utils";

const BUILT_IN_LOCK = "Only the super admin can change a built-in role";

export default function RolesPage() {
  const qc = useQueryClient();
  const level = useLevel();
  const { params, set } = useUrlFilters();
  // Only the super admin may look at one admin's roles.
  const ownerId = level.isSuperAdmin ? (params.get("ownerId") ?? undefined) : undefined;

  const roles = useRoles(ownerId);
  const modules = useModules();
  const adminOptions = useAdminOptions(level.isSuperAdmin);
  const { remove } = useRoleMutations();
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(new Set());
  const [dialog, setDialog] = useState<{ kind: "create" } | { kind: "edit"; role: Role } | { kind: "delete"; role: Role } | null>(null);
  const [deleteError, setDeleteError] = useState<{ message: string; staffCount?: number } | null>(null);
  const items = roles.data?.items ?? [];
  const catalog = useMemo(() => modules.data?.items ?? [], [modules.data]);
  const close = () => {
    setDialog(null);
    setDeleteError(null);
  };

  const toggle = (id: string) =>
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  function confirmDelete(role: Role) {
    setDeleteError(null);
    remove.mutate(role.id, {
      onSuccess: () => {
        toast(`Role “${role.name}” deleted.`);
        close();
      },
      onError: (e) => {
        const view = describeRoleDeleteError(e);
        setDeleteError({ message: view.message, staffCount: view.staffCount });
        if (view.refresh) void qc.invalidateQueries({ queryKey: accessKeys.all });
      },
    });
  }

  return (
    <>
      <PageMeta title="Roles | Nebula Admin" description="Build roles from your modules and give them to staff." />
      <PageBreadcrumb pageTitle="Roles" />
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        {level.isSuperAdmin ? (
          <SelectFilter
            id="roles-owner"
            label="Admin"
            allLabel="All roles"
            value={ownerId}
            options={(adminOptions.data?.items ?? []).map((a) => ({ value: a.id, label: a.name ?? a.email }))}
            onChange={(v) => set("ownerId", v)}
            className="w-56"
          />
        ) : (
          <span />
        )}
        <Button type="button" size="sm" disabled={modules.isPending || modules.isError} onClick={() => setDialog({ kind: "create" })}>
          Create role
        </Button>
      </div>

      <QueryStatus
        isPending={roles.isPending}
        isError={roles.isError && !roles.data}
        error={roles.error}
        isEmpty={items.length === 0}
        emptyMessage="No roles yet. Create a role first, then add staff."
        forbiddenMessage="You don’t have access to roles"
        onRetry={() => roles.refetch()}
      >
        <ul className="space-y-3" aria-busy={roles.isFetching}>
          {items.map((r) => {
            const open = expanded.has(r.id);
            const groups = groupByModule(catalog, r.permissions);
            return (
              <li key={r.id} className={cn(cardShell, "p-5")}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-base font-semibold text-gray-800 dark:text-white/90">{r.name}</h3>
                      {r.isPreset && <Badge size="sm" color="info">Built-in</Badge>}
                    </div>
                    {r.description && <p className="mt-0.5 text-sm text-gray-600 dark:text-gray-300">{r.description}</p>}
                    <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                      {r.permissions.length} permissions · {r.staffCount} staff
                      {level.isSuperAdmin && ` · ${r.isPreset ? "Built-in" : (r.ownerName ?? "Unknown owner")}`}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Button type="button" size="sm" variant="outline" className="!px-3 !py-2" aria-expanded={open} onClick={() => toggle(r.id)}>
                      {open ? "Hide permissions" : "Show permissions"}
                    </Button>
                    {r.canEdit ? (
                      <Button type="button" size="sm" variant="outline" className="!px-3 !py-2" onClick={() => setDialog({ kind: "edit", role: r })}>Edit</Button>
                    ) : (
                      <span title={r.isPreset ? BUILT_IN_LOCK : "You cannot change this role"} className="inline-flex items-center gap-1 text-xs text-gray-500 dark:text-gray-400">
                        <LuLock size={14} aria-hidden /> {r.isPreset ? "Locked" : "Read-only"}
                      </span>
                    )}
                    {r.canEdit && !r.isPreset && (
                      <span title={r.staffCount > 0 ? `${r.staffCount} staff still have this role. Give them another role first` : undefined} className="inline-flex">
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          className="!border-error-300 !px-3 !py-2 !text-error-600 dark:!text-error-500"
                          disabled={r.staffCount > 0}
                          onClick={() => setDialog({ kind: "delete", role: r })}
                        >
                          Delete
                        </Button>
                      </span>
                    )}
                  </div>
                </div>

                {open && (
                  <div className="mt-4 grid gap-4 border-t border-gray-100 pt-4 sm:grid-cols-2 dark:border-white/5">
                    {groups.map((g) => (
                      <section key={g.module}>
                        <h4 className="text-sm font-semibold text-gray-800 dark:text-white/90">{g.label}</h4>
                        <ul className="mt-1 space-y-1">
                          {g.items.map((p) => (
                            <li key={p.key} className="text-xs text-gray-600 dark:text-gray-300">
                              <span className="font-mono text-gray-800 dark:text-white/90">{p.key}</span>
                              {p.description && ` — ${p.description}`}
                            </li>
                          ))}
                        </ul>
                      </section>
                    ))}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </QueryStatus>

      {dialog?.kind === "create" && modules.data && <RoleDialog modules={catalog} onClose={close} />}
      {dialog?.kind === "edit" && modules.data && <RoleDialog role={dialog.role} modules={catalog} onClose={close} />}
      {dialog?.kind === "delete" && (
        <ConfirmDialog
          isOpen
          destructive
          title={`Delete “${dialog.role.name}”?`}
          description="The role is removed. It cannot be undone from here."
          confirmLabel="Delete role"
          loading={remove.isPending}
          error={deleteError?.message ?? null}
          onCancel={close}
          onConfirm={() => confirmDelete(dialog.role)}
        >
          {deleteError?.staffCount !== undefined && (
            <p className="text-sm">
              <Link to="/staff" className="text-brand-500 hover:text-brand-600 dark:text-brand-400">
                Open staff to give them another role
              </Link>
            </p>
          )}
        </ConfirmDialog>
      )}
    </>
  );
}
