import { useIsFetching, useQueryClient } from "@tanstack/react-query";
import { lazy, Suspense } from "react";
import { useDailyTrend } from "@/api/dashboard/extras";
import { dashboardKeys, useDashboard } from "@/api/dashboard/hooks";
import type { Dashboard } from "@/api/dashboard/types";
import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import PageMeta from "@/components/common/PageMeta";
import { Skeleton } from "@/components/dashboard/DashboardBits";
import RecentActivity from "@/components/dashboard/RecentActivity";
import { CallsCard, HostsCard, PayoutsCard, RevenueCard, UsersCard } from "@/components/dashboard/Sections";
import { RefreshBar } from "@/components/revenue/RevenueBits";
import Button from "@/components/ui/button/Button";
import { useAdminSession } from "@/hooks/useAdminSession";
import { useAdminMe, useCan } from "@/hooks/useCan";
import { EMPTY_TEXT, accessKey, describeDashboardError, monthLabel, todayLabel, visibleSections, type SectionKey } from "@/lib/dashboard";
import { parseIst } from "@/lib/ist";
import { cn } from "@/utils";

/** The server decides the sections; a section it left out is never drawn, whatever this account seems to hold. */
function drawSection(key: SectionKey, d: Dashboard) {
  switch (key) {
    case "users":
      return d.users && <UsersCard key={key} data={d.users} />;
    case "hosts":
      return d.hosts && <HostsCard key={key} data={d.hosts} />;
    case "calls":
      return d.calls && <CallsCard key={key} data={d.calls} />;
    case "revenue":
      return d.revenue && <RevenueCard key={key} data={d.revenue} />;
    case "payouts":
      return d.payouts && <PayoutsCard key={key} data={d.payouts} />;
  }
}

// ApexCharts only runs in the browser, so the charts load on demand.
const DashboardCharts = lazy(() => import("@/components/dashboard/DashboardCharts"));

// Calls and revenue have two columns inside, so they take the full width.
const WIDE: SectionKey[] = ["calls", "revenue"];

export default function AdminDashboard() {
  // The key changes when this account's access does (the profile is re-read on focus and every minute),
  // so the dashboard reloads and sections appear or go.
  const session = useAdminSession();
  const me = useAdminMe().data ?? session?.admin;
  const access = accessKey(me?.role, me?.modules ?? [], me?.permissions ?? []);
  const dashboard = useDashboard(access);
  const data = dashboard.data;

  const sections = data
    ? visibleSections(data.sections, (k) => data[k] !== undefined && data[k] !== null)
    : [];
  const failed = dashboard.isError;

  // The charts and the feed read other endpoints. The dashboard's own sections say what this account
  // may see; the maintenance history has no section, so it follows the permission.
  const qc = useQueryClient();
  const can = useCan();
  const hasRevenue = sections.includes("revenue") && Boolean(data?.revenue);
  const trend = useDailyTrend(data?.today, hasRevenue);
  const fetching = useIsFetching({ queryKey: dashboardKeys.all }) > 0;
  const refreshAll = () => void qc.invalidateQueries({ queryKey: dashboardKeys.all });
  const activitySources = {
    calls: sections.includes("calls"),
    users: sections.includes("users"),
    payouts: sections.includes("payouts"),
    maintenance: can("maintenance.view"),
  };
  const showActivity = Object.values(activitySources).some(Boolean);
  const hostsData = sections.includes("hosts") ? data?.hosts : undefined;

  return (
    <>
      <PageMeta title="Dashboard | Nebula Admin" description="Today and this month at a glance." />
      <PageBreadcrumb pageTitle="Dashboard" />

      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-gray-600 dark:text-gray-300">{data ? `${todayLabel(data.today)} · ${monthLabel(data.monthStart)}` : " "}</p>
        <RefreshBar updatedAt={data ? parseIst(data.generatedAt) : 0} fetching={fetching} onRefresh={refreshAll} />
      </div>

      {failed && (
        <div role="alert" className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-error-200 bg-error-50 p-4 text-sm text-error-700 dark:border-error-500/30 dark:bg-error-500/10 dark:text-error-400">
          <span>
            {describeDashboardError(dashboard.error)}
            {data && " These are the last numbers we had."}
          </span>
          <Button type="button" size="sm" variant="outline" className="!px-3 !py-2" disabled={dashboard.isFetching} onClick={() => dashboard.refetch()}>
            Try again
          </Button>
        </div>
      )}

      {!data && !failed && (
        <div className="grid gap-5 lg:grid-cols-2" aria-hidden>
          <Skeleton className="h-64" />
          <Skeleton className="h-64" />
          <Skeleton className="h-72 lg:col-span-2" />
        </div>
      )}

      {data && sections.length === 0 && (
        <div className="rounded-2xl border border-gray-200 bg-white px-6 py-16 text-center dark:border-gray-800 dark:bg-white/3">
          <p className="text-gray-700 dark:text-gray-300">{EMPTY_TEXT}</p>
        </div>
      )}

      {data && sections.length > 0 && (
        <div className={cn("grid gap-5 transition lg:grid-cols-2", dashboard.isPlaceholderData && "opacity-60")} aria-busy={dashboard.isFetching}>
          {sections.map((key) => (
            <div key={key} className={cn(WIDE.includes(key) && "lg:col-span-2")}>
              {drawSection(key, data)}
            </div>
          ))}
        </div>
      )}

      {data && sections.length > 0 && (hasRevenue || hostsData) && (
        <div className="mt-5">
          <Suspense fallback={<Skeleton className="h-72" />}>
            <DashboardCharts
              trend={hasRevenue ? { items: trend.data?.items, loading: trend.isPending, failed: trend.isError, onRetry: () => trend.refetch() } : undefined}
              hosts={hostsData}
            />
          </Suspense>
        </div>
      )}

      {data && showActivity && (
        <div className="mt-5">
          <RecentActivity sources={activitySources} />
        </div>
      )}
    </>
  );
}
