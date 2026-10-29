import { useMemo } from "react";
import { useSearchParams } from "react-router";
import { usePayoutHistory } from "@/api/payouts/hooks";
import type { HistoryFilters, PayoutStatus } from "@/api/payouts/types";
import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import PageMeta from "@/components/common/PageMeta";
import { LoadMore } from "@/components/payouts/PayoutBits";
import PayoutHistoryTable from "@/components/payouts/PayoutHistoryTable";
import QueryStatus from "@/components/reference/QueryStatus";
import { useInfiniteSentinel } from "@/hooks/useInfiniteSentinel";
import { NO_PAYOUT_ACCESS, isUuid } from "@/lib/payouts";
import { cn } from "@/utils";

const field =
  "h-10 rounded-lg border border-gray-300 bg-transparent px-3 text-sm text-gray-800 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90";

const parseStatus = (v: string | null): PayoutStatus | undefined => (v === "paid" || v === "reversed" ? v : undefined);

export default function PayoutHistoryPage() {
  const [params, setParams] = useSearchParams();
  const hostParam = params.get("hostId") ?? "";
  const hostValid = hostParam === "" || isUuid(hostParam);
  const status = parseStatus(params.get("status"));

  const filters = useMemo<HistoryFilters>(
    () => ({ hostId: hostValid && hostParam ? hostParam : undefined, status }),
    [hostParam, hostValid, status],
  );
  const history = usePayoutHistory(filters);
  const sentinel = useInfiniteSentinel(history);
  const rows = history.data?.pages.flatMap((p) => p.items) ?? [];

  const set = (key: string, value: string | undefined) =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (value) next.set(key, value);
        else next.delete(key);
        return next;
      },
      { replace: true },
    );

  return (
    <>
      <PageMeta title="Payout history | Nebula Admin" description="Cash payouts made to hosts." />
      <PageBreadcrumb pageTitle="Payout history" />
      <div className="rounded-2xl border border-gray-200 bg-white pb-4 dark:border-gray-800 dark:bg-white/3">
        <div className="flex flex-wrap items-end gap-3 p-5">
          <div className="flex flex-col gap-1">
            <label htmlFor="history-host" className="text-xs font-medium text-gray-500 dark:text-gray-400">Host ID (optional)</label>
            <input
              id="history-host"
              className={cn(field, "w-80 max-w-full", !hostValid && "border-error-500")}
              placeholder="Paste a host id"
              defaultValue={hostParam}
              onChange={(e) => {
                const v = e.target.value.trim();
                if (v === "" || isUuid(v)) set("hostId", v || undefined);
              }}
            />
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor="history-status" className="text-xs font-medium text-gray-500 dark:text-gray-400">Status</label>
            <select id="history-status" className={field} value={status ?? ""} onChange={(e) => set("status", e.target.value || undefined)}>
              <option value="">All</option>
              <option value="paid">Paid</option>
              <option value="reversed">Reversed</option>
            </select>
          </div>
          {!hostValid && <p role="alert" className="text-sm text-error-600 dark:text-error-500">That is not a valid host id.</p>}
        </div>

        <QueryStatus
          isPending={history.isPending}
          isError={history.isError && !history.data}
          error={history.error}
          isEmpty={rows.length === 0}
          emptyMessage={status === "reversed" ? "No reversed payouts" : "No payouts yet"}
          forbiddenMessage={NO_PAYOUT_ACCESS}
          onRetry={() => history.refetch()}
        >
          <div aria-busy={history.isFetching}>
            <PayoutHistoryTable rows={rows} dimmed={history.isPlaceholderData} />
          </div>
          <div ref={sentinel} className="flex justify-center px-5 pt-4">
            <LoadMore hasNextPage={history.hasNextPage} isFetchingNextPage={history.isFetchingNextPage} onClick={() => history.fetchNextPage()} />
          </div>
        </QueryStatus>
      </div>
    </>
  );
}
