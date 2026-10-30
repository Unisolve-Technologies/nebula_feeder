import { useMemo } from "react";
import { useSearchParams } from "react-router";
import { usePayoutHistory } from "@/api/payouts/hooks";
import type { HistoryFilters, PayoutStatus } from "@/api/payouts/types";
import { SearchBox, SelectFilter } from "@/components/filters/FilterBits";
import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import PageMeta from "@/components/common/PageMeta";
import { LoadMore } from "@/components/payouts/PayoutBits";
import PayoutHistoryTable from "@/components/payouts/PayoutHistoryTable";
import QueryStatus from "@/components/reference/QueryStatus";
import { useInfiniteSentinel } from "@/hooks/useInfiniteSentinel";
import { NO_PAYOUT_ACCESS, isUuid } from "@/lib/payouts";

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
          <SearchBox
            id="history-host"
            label="Host ID (optional)"
            placeholder="Paste a host id"
            applied={hostValid && hostParam ? hostParam : undefined}
            toQuery={(t) => (isUuid(t) ? t.trim() : undefined)}
            onApply={(v) => set("hostId", v)}
            tooShort="That is not a valid host id."
          />
          <SelectFilter
            id="history-status"
            label="Status"
            value={status}
            options={[
              { value: "paid", label: "Paid" },
              { value: "reversed", label: "Reversed" },
            ]}
            onChange={(v) => set("status", v)}
          />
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
