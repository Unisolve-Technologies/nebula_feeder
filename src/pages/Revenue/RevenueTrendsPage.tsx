import { Fragment, lazy, Suspense, useState } from "react";
import { useSearchParams } from "react-router";
import { useRevenueDaily } from "@/api/revenue/hooks";
import type { TrendItem } from "@/api/revenue/types";
import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import PageMeta from "@/components/common/PageMeta";
import { ExportButton, RefreshBar, RevenueAsync, Skeleton, TableSkeleton, cardShell, td, th } from "@/components/revenue/RevenueBits";
import RevenueHeader from "@/components/revenue/RevenueHeader";
import { useRevenueRange } from "@/hooks/useRevenueRange";
import { formatRupees } from "@/lib/format";
import {
  METRICS,
  effectiveGroupBy,
  parseGroupBy,
  parseMetric,
  periodLabel,
  rangeMessageFromError,
  sumTrendItems,
  type GroupBy,
} from "@/lib/revenue";
import { cn } from "@/utils";

// ApexCharts only runs in the browser, so the chart loads on demand.
const TrendChart = lazy(() => import("@/components/revenue/TrendChart"));

const count = new Intl.NumberFormat("en-IN");
const GROUPS: { id: GroupBy; label: string }[] = [
  { id: "day", label: "Day" },
  { id: "week", label: "Week" },
  { id: "month", label: "Month" },
];

function BucketRow({ item }: { item: TrendItem }) {
  const buckets = [
    { label: "Day · Audio", b: item.calls.dayAudio },
    { label: "Day · Video", b: item.calls.dayVideo },
    { label: "Night · Audio", b: item.calls.nightAudio },
    { label: "Night · Video", b: item.calls.nightVideo },
  ];
  return (
    <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {buckets.map(({ label, b }) => (
        <div key={label}>
          <dt className="text-xs text-gray-500 dark:text-gray-400">{label} · platform earnings</dt>
          <dd className="font-medium tabular-nums text-gray-800 dark:text-white/90">{formatRupees(b.platformEarnings)}</dd>
          <dd className="text-xs text-gray-500 dark:text-gray-400">
            {count.format(b.calls)} calls · {count.format(b.minutes)} min
          </dd>
        </div>
      ))}
    </dl>
  );
}

export default function RevenueTrendsPage() {
  const r = useRevenueRange();
  const [params, setParams] = useSearchParams();
  const requested = parseGroupBy(params.get("groupBy"));
  const metric = METRICS.find((m) => m.key === parseMetric(params.get("metric"))) ?? METRICS[0];
  // A by-day series is limited to 366 days, so a longer range shows weeks instead.
  const { groupBy, switched } = effectiveGroupBy(requested, r.range.from, r.range.to);
  const [open, setOpen] = useState<ReadonlySet<string>>(new Set());

  const daily = useRevenueDaily(r.range, groupBy);
  const items = daily.data?.items ?? [];
  const totals = sumTrendItems(items);

  const setParam = (key: string, value: string | undefined) =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (value) next.set(key, value);
        else next.delete(key);
        return next;
      },
      { replace: true },
    );

  const toggle = (key: string) =>
    setOpen((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });

  return (
    <>
      <PageMeta title="Revenue trends | Nebula Admin" description="Revenue figures by day, week or month." />
      <PageBreadcrumb pageTitle="Revenue trends" />
      <RevenueHeader
        {...r.controlProps}
        serverError={rangeMessageFromError(daily.error)}
        includesToday={items.some((i) => i.includesToday)}
        actions={
          <>
            <RefreshBar updatedAt={daily.dataUpdatedAt} fetching={daily.isFetching} onRefresh={() => daily.refetch()} />
            <ExportButton report="daily" range={r.range} groupBy={groupBy} disabled={r.rangeError !== null} />
          </>
        }
      />

      <div className="mb-4 flex flex-wrap items-end gap-4">
        <div role="group" aria-label="Group by" className="flex gap-1 rounded-lg bg-gray-100 p-0.5 dark:bg-gray-900">
          {GROUPS.map((g) => (
            <button
              key={g.id}
              type="button"
              aria-pressed={groupBy === g.id}
              onClick={() => setParam("groupBy", g.id === "day" ? undefined : g.id)}
              className={cn(
                "rounded-md px-3 py-2 text-sm font-medium",
                groupBy === g.id
                  ? "bg-white text-gray-900 shadow-theme-xs dark:bg-gray-800 dark:text-white"
                  : "text-gray-500 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white",
              )}
            >
              {g.label}
            </button>
          ))}
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor="trend-metric" className="text-xs font-medium text-gray-500 dark:text-gray-400">Show</label>
          <select
            id="trend-metric"
            className="h-10 rounded-lg border border-gray-300 bg-transparent px-3 text-sm text-gray-800 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90"
            value={metric.key}
            onChange={(e) => setParam("metric", e.target.value === "cashIn" ? undefined : e.target.value)}
          >
            {METRICS.map((m) => (
              <option key={m.key} value={m.key}>{m.label}</option>
            ))}
          </select>
        </div>
        {switched && (
          <p role="status" className="text-xs text-gray-500 dark:text-gray-400">
            A by-day view is limited to 366 days, so this longer range is shown by week.
          </p>
        )}
      </div>

      <RevenueAsync
        query={daily}
        blocked={r.rangeError !== null}
        skeleton={
          <div className="space-y-6">
            <Skeleton className="h-80" />
            <div className={cardShell}><TableSkeleton /></div>
          </div>
        }
      >
        <div className="space-y-6" aria-busy={daily.isFetching}>
          <section className={cn(cardShell, "p-5")}>
            <h3 className="mb-3 text-base font-semibold text-gray-800 dark:text-white/90">{metric.label}</h3>
            {items.length === 0 ? (
              <p className="py-10 text-center text-sm text-gray-500 dark:text-gray-400">Nothing to show for these days.</p>
            ) : (
              <Suspense fallback={<Skeleton className="h-80" />}>
                <TrendChart items={items} metric={metric} groupBy={groupBy} />
              </Suspense>
            )}
            {items.some((i) => i.includesToday) && (
              <p className="mt-2 text-xs text-gray-500 dark:text-gray-400">
                The dashed line or lighter bar is today, which is still in progress.
              </p>
            )}
          </section>

          <section className={cn(cardShell, "py-2")}>
            <div className="max-w-full overflow-x-auto">
              <table className="w-full min-w-[820px]">
                <caption className="sr-only">Figures by {groupBy}. Each column is a separate figure and is never added to another.</caption>
                <thead className="border-b border-gray-100 dark:border-white/5">
                  <tr>
                    <th scope="col" className={th}>Period</th>
                    <th scope="col" className={th}>Cash in</th>
                    <th scope="col" className={th}>Platform earnings</th>
                    <th scope="col" className={th}>Host share</th>
                    <th scope="col" className={th}>Bonuses given</th>
                    <th scope="col" className={th}>Host payouts (net)</th>
                    <th scope="col" className={th}>Calls</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 dark:divide-white/5">
                  {items.map((i) => {
                    const key = `${i.from}_${i.to}`;
                    const expanded = open.has(key);
                    return (
                      <Fragment key={key}>
                        <tr className="hover:bg-gray-50 dark:hover:bg-white/3">
                          <td className={cn(td, "whitespace-nowrap font-medium")}>
                            <button
                              type="button"
                              aria-expanded={expanded}
                              onClick={() => toggle(key)}
                              className="flex items-center gap-2 text-start"
                              title={i.includesToday ? "Today is still in progress" : undefined}
                            >
                              <span aria-hidden className={cn("inline-block text-xs transition", expanded && "rotate-90")}>▶</span>
                              {periodLabel(i.from, i.to)}
                              {i.includesToday && <span className="rounded-full bg-warning-50 px-2 py-0.5 text-xs font-normal text-warning-700 dark:bg-warning-500/15 dark:text-orange-400">in progress</span>}
                            </button>
                          </td>
                          <td className={cn(td, "tabular-nums")}>{formatRupees(i.cashIn.amount)}</td>
                          <td className={cn(td, "tabular-nums")}>{formatRupees(i.calls.platformEarnings)}</td>
                          <td className={cn(td, "tabular-nums")}>{formatRupees(i.calls.hostShare)}</td>
                          <td className={cn(td, "tabular-nums")}>{formatRupees(i.bonusesGiven.total)}</td>
                          <td className={cn(td, "tabular-nums")}>{formatRupees(i.hostPayouts.net)}</td>
                          <td className={cn(td, "tabular-nums")}>{count.format(i.calls.calls)}</td>
                        </tr>
                        {expanded && (
                          <tr className="bg-gray-50 dark:bg-white/3">
                            <td colSpan={7} className="px-4 py-4"><BucketRow item={i} /></td>
                          </tr>
                        )}
                      </Fragment>
                    );
                  })}
                </tbody>
                {items.length > 0 && (
                  <tfoot className="border-t border-gray-200 bg-gray-50 font-medium dark:border-white/10 dark:bg-white/5">
                    <tr>
                      <th scope="row" className={cn(td, "text-start")}>Total of each column</th>
                      <td className={cn(td, "tabular-nums")}>{formatRupees(totals.cashIn)}</td>
                      <td className={cn(td, "tabular-nums")}>{formatRupees(totals.platformEarnings)}</td>
                      <td className={cn(td, "tabular-nums")}>{formatRupees(totals.hostShare)}</td>
                      <td className={cn(td, "tabular-nums")}>{formatRupees(totals.bonuses)}</td>
                      <td className={cn(td, "tabular-nums")}>{formatRupees(totals.payoutsNet)}</td>
                      <td className={cn(td, "tabular-nums")}>{count.format(totals.calls)}</td>
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>
          </section>
        </div>
      </RevenueAsync>
    </>
  );
}
