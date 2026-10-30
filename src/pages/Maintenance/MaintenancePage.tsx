import { useState } from "react";
import { useMaintenance } from "@/api/maintenance/hooks";
import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import PageMeta from "@/components/common/PageMeta";
import EditDialog from "@/components/maintenance/EditDialog";
import HistoryTab from "@/components/maintenance/HistoryTab";
import MaintenanceCard from "@/components/maintenance/MaintenanceCard";
import QueryStatus from "@/components/reference/QueryStatus";
import { RefreshBar } from "@/components/revenue/RevenueBits";
import { useCan } from "@/hooks/useCan";
import { useUrlFilters } from "@/hooks/useUrlFilters";
import { NO_MAINTENANCE_ACCESS, type SwitchItem } from "@/lib/maintenance";
import { cn } from "@/utils";

const TABS = [
  { id: "switches", label: "Switches" },
  { id: "history", label: "History" },
] as const;

export default function MaintenancePage() {
  const canManage = useCan()("maintenance.manage");
  const { params, set } = useUrlFilters();
  const tab = params.get("tab") === "history" ? "history" : "switches";
  const maintenance = useMaintenance();
  const [editing, setEditing] = useState<{ item: SwitchItem; action: "edit" | "start" } | null>(null);

  return (
    <>
      <PageMeta title="Maintenance | Nebula Admin" description="Switch the app, payments or calls into maintenance." />
      <PageBreadcrumb pageTitle="Maintenance" />

      <div role="tablist" aria-label="Maintenance" className="mb-5 flex w-fit gap-1 rounded-lg bg-gray-100 p-0.5 dark:bg-gray-900">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => set("tab", t.id === "switches" ? undefined : t.id)}
            className={cn(
              "rounded-md px-4 py-2 text-sm font-medium",
              tab === t.id
                ? "bg-white text-gray-900 shadow-theme-xs dark:bg-gray-800 dark:text-white"
                : "text-gray-500 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white",
            )}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === "history" ? (
        <HistoryTab scopeParam={params.get("scope")} onScope={(s) => set("scope", s)} />
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-gray-500 dark:text-gray-400">
              {canManage ? "Changes can take up to about 5 seconds to reach all servers." : "You can view maintenance but not change it."}
            </p>
            <RefreshBar updatedAt={maintenance.dataUpdatedAt} fetching={maintenance.isFetching} onRefresh={() => maintenance.refetch()} />
          </div>

          <QueryStatus
            isPending={maintenance.isPending}
            isError={maintenance.isError && !maintenance.data}
            error={maintenance.error}
            isEmpty={false}
            emptyMessage=""
            forbiddenMessage={NO_MAINTENANCE_ACCESS}
            onRetry={() => maintenance.refetch()}
          >
            <div className="grid gap-4 lg:grid-cols-3" aria-busy={maintenance.isFetching}>
              {maintenance.data?.items.map((item) => (
                <MaintenanceCard key={item.scope} item={item} canManage={canManage} onOpen={(i, action) => setEditing({ item: i, action })} />
              ))}
            </div>
          </QueryStatus>
        </div>
      )}

      {editing && <EditDialog item={editing.item} action={editing.action} onClose={() => setEditing(null)} />}
    </>
  );
}
