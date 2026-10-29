import { useSearchParams } from "react-router";
import { useRevenueBonuses, useRevenueSummary } from "@/api/revenue/hooks";
import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import PageMeta from "@/components/common/PageMeta";
import { LoadMore } from "@/components/payouts/PayoutBits";
import { ExportButton, RefreshBar, RevenueAsync, TableSkeleton, cardShell, td, th } from "@/components/revenue/RevenueBits";
import RevenueHeader from "@/components/revenue/RevenueHeader";
import Badge from "@/components/ui/badge/Badge";
import { useInfiniteSentinel } from "@/hooks/useInfiniteSentinel";
import { useRevenueRange } from "@/hooks/useRevenueRange";
import { formatRupees } from "@/lib/format";
import { formatIstDateTime } from "@/lib/ist";
import { parseBonusFilter, rangeMessageFromError, shortId, type BonusFilter } from "@/lib/revenue";
import { cn } from "@/utils";

const count = new Intl.NumberFormat("en-IN");
const FILTERS: { id: BonusFilter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "register_bonus", label: "Sign-up" },
  { id: "recharge_bonus", label: "Recharge" },
];

export default function RevenueBonusesPage() {
  const r = useRevenueRange();
  const [params, setParams] = useSearchParams();
  const filter = parseBonusFilter(params.get("type"));

  const bonuses = useRevenueBonuses(r.range);
  const summary = useRevenueSummary(r.range);
  const sentinel = useInfiniteSentinel(bonuses);
  const loaded = bonuses.data?.pages.flatMap((p) => p.items) ?? [];
  // There is no server filter, so this only narrows the rows loaded so far.
  const rows = filter === "all" ? loaded : loaded.filter((b) => b.kind === filter);
  const s = summary.data;

  const setFilter = (id: BonusFilter) =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (id === "all") next.delete("type");
        else next.set("type", id);
        return next;
      },
      { replace: true },
    );

  return (
    <>
      <PageMeta title="Bonuses given | Nebula Admin" description="Every free credit the platform gave." />
      <PageBreadcrumb pageTitle="Bonuses given" />
      <RevenueHeader
        {...r.controlProps}
        serverError={rangeMessageFromError(bonuses.error)}
        actions={
          <>
            <RefreshBar
              updatedAt={bonuses.dataUpdatedAt}
              fetching={bonuses.isFetching && !bonuses.isFetchingNextPage}
              onRefresh={() => {
                void bonuses.refetch();
                void summary.refetch();
              }}
            />
            <ExportButton report="bonuses" range={r.range} disabled={r.rangeError !== null} />
          </>
        }
      />

      <div className={cn(cardShell, "pb-4")}>
        <div className="flex flex-wrap items-center justify-between gap-3 p-5">
          <p className="text-sm text-gray-700 dark:text-gray-300" aria-live="polite">
            {s ? (
              <>
                {count.format(s.bonusesGiven.register.count)} sign-up bonuses {formatRupees(s.bonusesGiven.register.amount)} ·{" "}
                {count.format(s.bonusesGiven.recharge.orders)} recharge bonuses {formatRupees(s.bonusesGiven.recharge.amount)}
              </>
            ) : (
              <span className="inline-block h-4 w-72 animate-pulse rounded bg-gray-100 align-middle dark:bg-white/5" aria-hidden />
            )}
          </p>
          <div role="group" aria-label="Bonus type" className="flex gap-1 rounded-lg bg-gray-100 p-0.5 dark:bg-gray-900">
            {FILTERS.map((f) => (
              <button
                key={f.id}
                type="button"
                aria-pressed={filter === f.id}
                onClick={() => setFilter(f.id)}
                className={cn(
                  "rounded-md px-3 py-1.5 text-sm font-medium",
                  filter === f.id
                    ? "bg-white text-gray-900 shadow-theme-xs dark:bg-gray-800 dark:text-white"
                    : "text-gray-500 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white",
                )}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        <RevenueAsync query={bonuses} blocked={r.rangeError !== null} skeleton={<TableSkeleton />}>
          {loaded.length === 0 ? (
            <p className="py-10 text-center text-gray-500 dark:text-gray-400">No bonuses were given in this period</p>
          ) : (
            <>
              <div className="max-w-full overflow-x-auto" aria-busy={bonuses.isFetching}>
                <table className="w-full min-w-[760px]">
                  <caption className="sr-only">Bonuses given, newest first</caption>
                  <thead className="border-b border-gray-100 dark:border-white/5">
                    <tr>
                      <th scope="col" className={th}>Time (IST)</th>
                      <th scope="col" className={th}>Type</th>
                      <th scope="col" className={th}>User</th>
                      <th scope="col" className={th}>Amount</th>
                      <th scope="col" className={th}>Order</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 dark:divide-white/5">
                    {rows.map((b) => (
                      <tr key={b.id}>
                        <td className={cn(td, "whitespace-nowrap")}>{formatIstDateTime(b.at)}</td>
                        <td className={td}>
                          {b.kind === "register_bonus" ? (
                            <Badge size="sm" color="info">Sign-up bonus</Badge>
                          ) : (
                            <Badge size="sm" color="purple">Recharge bonus</Badge>
                          )}
                        </td>
                        <td className={td}>
                          {/* Bonus users are callers; there is no caller page to link to yet. */}
                          <div className="font-medium text-gray-800 dark:text-white/90">{b.customerCode ?? "-"}</div>
                          <div className="text-xs text-gray-500 dark:text-gray-400">{b.phone ?? ""}</div>
                        </td>
                        <td className={cn(td, "tabular-nums")}>{formatRupees(b.amount)}</td>
                        <td className={td} title={b.orderId ?? undefined}>{b.orderId ? shortId(b.orderId) : "-"}</td>
                      </tr>
                    ))}
                    {rows.length === 0 && (
                      <tr>
                        <td colSpan={5} className="py-8 text-center text-sm text-gray-500 dark:text-gray-400">
                          None of the {loaded.length} loaded rows match.{bonuses.hasNextPage ? " Load more to look further." : ""}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
              <div ref={sentinel} className="flex flex-col items-center gap-2 px-5 pt-4">
                <LoadMore hasNextPage={bonuses.hasNextPage} isFetchingNextPage={bonuses.isFetchingNextPage} onClick={() => bonuses.fetchNextPage()} />
                {filter !== "all" && <p className="text-xs text-gray-500 dark:text-gray-400">The type filter applies to the rows loaded so far.</p>}
              </div>
            </>
          )}
        </RevenueAsync>
      </div>
    </>
  );
}
