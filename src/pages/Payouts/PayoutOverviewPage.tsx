import { Link, useSearchParams } from "react-router";
import { useOverview } from "@/api/payouts/hooks";
import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import PageMeta from "@/components/common/PageMeta";
import { HostLink, InfoTip, LoadMore, Money, StatCard } from "@/components/payouts/PayoutBits";
import QueryStatus from "@/components/reference/QueryStatus";
import Badge from "@/components/ui/badge/Badge";
import Button from "@/components/ui/button/Button";
import { useInfiniteSentinel } from "@/hooks/useInfiniteSentinel";
import { formatDate, formatRupees } from "@/lib/format";
import { NO_PAYOUT_ACCESS, sumRupees, validatePayoutTo, yesterdayIst } from "@/lib/payouts";
import { cn } from "@/utils";

const th = "px-4 py-3 text-start text-theme-xs font-medium whitespace-nowrap text-gray-500 dark:text-gray-400";
const td = "px-4 py-3 align-top text-theme-sm text-gray-700 dark:text-gray-300";

export default function PayoutOverviewPage() {
  const [params, setParams] = useSearchParams();
  const requestedTo = params.get("to") ?? undefined;
  const toError = validatePayoutTo(requestedTo);
  // An invalid date is not sent; the server then uses its default (yesterday).
  const to = toError ? undefined : requestedTo;

  const overview = useOverview(to);
  const sentinel = useInfiniteSentinel(overview);

  const rows = overview.data?.pages.flatMap((p) => p.items) ?? [];
  const effectiveTo = overview.data?.pages[0]?.to ?? to ?? yesterdayIst();
  const payableTotal = sumRupees(rows.filter((r) => r.canPay).map((r) => r.payable));

  const setTo = (value: string) =>
    setParams(value ? { to: value } : {}, { replace: true });

  return (
    <>
      <PageMeta title="Weekly payout | Nebula Admin" description="Hosts who are owed money." />
      <PageBreadcrumb pageTitle="Weekly payout" />
      <div className="rounded-2xl border border-gray-200 bg-white pb-4 dark:border-gray-800 dark:bg-white/3">
        <div className="flex flex-wrap items-end justify-between gap-4 p-5">
          <div>
            <p className="text-sm text-gray-700 dark:text-gray-300">
              Counting days up to <strong>{formatDate(effectiveTo)}</strong>
            </p>
            <p className="text-xs text-gray-500 dark:text-gray-400">
              Today is never included. Days are Indian calendar days, by the day the call ended.
            </p>
          </div>
          <div className="flex items-end gap-2">
            <div className="flex flex-col gap-1">
              <label htmlFor="payout-to" className="text-xs font-medium text-gray-500 dark:text-gray-400">
                Count up to
              </label>
              <input
                id="payout-to"
                type="date"
                max={yesterdayIst()}
                value={requestedTo ?? ""}
                onChange={(e) => setTo(e.target.value)}
                className="h-10 rounded-lg border border-gray-300 bg-transparent px-3 text-sm text-gray-800 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90"
              />
            </div>
            {requestedTo && (
              <Button type="button" size="sm" variant="outline" className="!px-3 !py-2.5" onClick={() => setTo("")}>
                Use yesterday
              </Button>
            )}
          </div>
        </div>
        {toError && (
          <p role="alert" className="px-5 pb-3 text-sm text-error-600 dark:text-error-500">
            {toError}
          </p>
        )}

        <div className="grid gap-3 px-5 pb-4 sm:grid-cols-2">
          <StatCard label="Hosts shown" value={String(rows.length)} loading={overview.isPending} />
          <StatCard
            label="Payable to hosts you can pay"
            hint="Adds up the loaded rows where payment is possible. Load more to include the rest."
            value={formatRupees(payableTotal)}
            loading={overview.isPending}
            tone="owed"
          />
        </div>

        <QueryStatus
          isPending={overview.isPending}
          isError={overview.isError && !overview.data}
          error={overview.error}
          isEmpty={rows.length === 0}
          emptyMessage={`Nobody is owed money up to ${formatDate(effectiveTo)}.`}
          forbiddenMessage={NO_PAYOUT_ACCESS}
          onRetry={() => overview.refetch()}
        >
          <div className={cn("max-w-full overflow-x-auto transition", overview.isPlaceholderData && "opacity-60")} aria-busy={overview.isFetching}>
            <table className="w-full min-w-[960px]">
              <caption className="sr-only">Hosts who are owed money</caption>
              <thead className="border-b border-gray-100 dark:border-white/5">
                <tr>
                  <th scope="col" className={th}>Host</th>
                  <th scope="col" className={th}>Unpaid days</th>
                  <th scope="col" className={th}>Earned</th>
                  <th scope="col" className={th}>Credits</th>
                  <th scope="col" className={th}>Debits</th>
                  <th scope="col" className={th}>Payable</th>
                  <th scope="col" className={th}>
                    Balance{" "}
                    <InfoTip text="The balance can be higher than Payable because it also holds today's earnings, which are not payable yet." />
                  </th>
                  <th scope="col" className={th}><span className="sr-only">Action</span></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-white/5">
                {rows.map((r) => (
                  <tr key={r.hostId}>
                    <td className={td}><HostLink hostId={r.hostId} name={r.hostName} phone={r.hostPhone} /></td>
                    <td className={td}>
                      {r.unpaidDays}
                      <div className="text-xs text-gray-500 dark:text-gray-400">
                        {formatDate(r.firstUnpaidDate)} to {formatDate(r.lastUnpaidDate)}
                      </div>
                    </td>
                    <td className={td}><Money value={r.earned} /></td>
                    <td className={td}><Money value={r.manualCredit} /></td>
                    <td className={td}><Money value={r.manualDebit} /></td>
                    <td className={td}><Money value={r.payable} strong /></td>
                    <td className={td}><Money value={r.balance} /></td>
                    <td className={td}>
                      {r.canPay ? (
                        <Link to={`/payouts/hosts/${r.hostId}`}>
                          <Button type="button" size="sm" className="!px-3 !py-1.5">Review and pay</Button>
                        </Link>
                      ) : (
                        <div className="flex flex-col items-start gap-1.5">
                          <Button type="button" size="sm" disabled className="!px-3 !py-1.5">Review and pay</Button>
                          <Badge size="sm" color={r.isSuspended ? "dark" : "light"}>
                            {r.isSuspended ? "Suspended" : "Nothing to pay"}
                          </Badge>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div ref={sentinel} className="flex justify-center px-5 pt-4">
            <LoadMore hasNextPage={overview.hasNextPage} isFetchingNextPage={overview.isFetchingNextPage} onClick={() => overview.fetchNextPage()} />
          </div>
        </QueryStatus>
      </div>
    </>
  );
}
