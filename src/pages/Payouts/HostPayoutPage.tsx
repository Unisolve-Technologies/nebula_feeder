import { useState } from "react";
import { Link, useParams, useSearchParams } from "react-router";
import { usePayoutHistory, usePayoutPreview } from "@/api/payouts/hooks";
import type { AdjustmentKind, PayoutPreview } from "@/api/payouts/types";
import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import PageMeta from "@/components/common/PageMeta";
import AdjustDialog from "@/components/payouts/AdjustDialog";
import AdjustmentsHistory from "@/components/payouts/AdjustmentsHistory";
import PayDialog from "@/components/payouts/PayDialog";
import { DayBuckets, LoadMore, Money } from "@/components/payouts/PayoutBits";
import PayoutHistoryTable from "@/components/payouts/PayoutHistoryTable";
import QueryStatus from "@/components/reference/QueryStatus";
import Badge from "@/components/ui/badge/Badge";
import Button from "@/components/ui/button/Button";
import { useCan } from "@/hooks/useCan";
import { useInfiniteSentinel } from "@/hooks/useInfiniteSentinel";
import { formatDate, formatRupees } from "@/lib/format";
import { NO_PAYOUT_ACCESS, blockedMessage, lastWeekMonToSun, validateDayRange, validatePayoutTo, yesterdayIst } from "@/lib/payouts";

const dateInput =
  "h-10 rounded-lg border border-gray-300 bg-transparent px-3 text-sm text-gray-800 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90";
const th = "px-4 py-3 text-start text-theme-xs font-medium whitespace-nowrap text-gray-500 dark:text-gray-400";
const td = "px-4 py-3 align-top text-theme-sm text-gray-700 dark:text-gray-300";

function Days({ preview }: { preview: PayoutPreview }) {
  return (
    <div className="max-w-full overflow-x-auto">
      <table className="w-full min-w-[820px]">
        <caption className="sr-only">Unpaid days</caption>
        <thead className="border-b border-gray-100 dark:border-white/5">
          <tr>
            <th scope="col" className={th}>Date</th>
            <th scope="col" className={th}>Breakdown</th>
            <th scope="col" className={th}>Earned</th>
            <th scope="col" className={th}>Credit</th>
            <th scope="col" className={th}>Debit</th>
            <th scope="col" className={th}>Payable</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100 dark:divide-white/5">
          {preview.days.map((d) => (
            <tr key={d.id}>
              <td className={`${td} whitespace-nowrap font-medium`}>{formatDate(d.date)}</td>
              <td className={td}><DayBuckets day={d} /></td>
              <td className={td}><Money value={d.totalAmount} /></td>
              <td className={td}><Money value={d.manualCredit} /></td>
              <td className={td}><Money value={d.manualDebit} /></td>
              <td className={td}><Money value={d.payable} strong /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function HostPayouts({ hostId }: { hostId: string }) {
  const history = usePayoutHistory({ hostId });
  const sentinel = useInfiniteSentinel(history);
  const rows = history.data?.pages.flatMap((p) => p.items) ?? [];
  return (
    <QueryStatus
      isPending={history.isPending}
      isError={history.isError && !history.data}
      error={history.error}
      isEmpty={rows.length === 0}
      emptyMessage="No payouts yet"
      forbiddenMessage={NO_PAYOUT_ACCESS}
      onRetry={() => history.refetch()}
    >
      <PayoutHistoryTable rows={rows} showHost={false} />
      <div ref={sentinel} className="flex justify-center px-5 pt-4">
        <LoadMore hasNextPage={history.hasNextPage} isFetchingNextPage={history.isFetchingNextPage} onClick={() => history.fetchNextPage()} />
      </div>
    </QueryStatus>
  );
}

export default function HostPayoutPage() {
  const { hostId = "" } = useParams();
  const can = useCan();
  const canManage = can("payouts.manage");
  const [params, setParams] = useSearchParams();
  const from = params.get("from") ?? undefined;
  const to = params.get("to") ?? undefined;
  const rangeError = validateDayRange(from, to) ?? validatePayoutTo(to);

  const preview = usePayoutPreview(hostId, from, rangeError ? undefined : to);
  const data = preview.data;

  const [paying, setPaying] = useState<PayoutPreview | null>(null);
  const [adjusting, setAdjusting] = useState<AdjustmentKind | null>(null);

  const setRange = (range: { from?: string; to?: string }) =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        for (const k of ["from", "to"] as const) {
          if (range[k]) next.set(k, range[k]!);
          else next.delete(k);
        }
        return next;
      },
      { replace: true },
    );

  const blocked = data ? blockedMessage(data.blockedReason) : null;

  return (
    <>
      <PageMeta title="Host payout | Nebula Admin" description="Review and pay a host." />
      <PageBreadcrumb pageTitle="Host payout" />
      <div className="space-y-6" aria-busy={preview.isFetching}>
        <Link to="/payouts" className="text-sm text-brand-500 hover:text-brand-600 dark:text-brand-400">
          ← Back to weekly payout
        </Link>

        <QueryStatus
          isPending={preview.isPending}
          isError={preview.isError && !data}
          error={preview.error}
          isEmpty={false}
          emptyMessage=""
          forbiddenMessage={NO_PAYOUT_ACCESS}
          onRetry={() => preview.refetch()}
        >
          {data && (
            <>
              <header className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-lg font-semibold text-gray-800 dark:text-white/90">{data.hostName ?? "Unnamed host"}</h2>
                    {data.isSuspended && <Badge size="sm" color="dark">Suspended</Badge>}
                  </div>
                  <p className="text-sm text-gray-500 dark:text-gray-400">{data.hostPhone}</p>
                </div>
                <div className="text-end">
                  <p className="text-xs text-gray-500 dark:text-gray-400">Current balance</p>
                  <p className="text-2xl font-semibold text-gray-900 dark:text-white">{formatRupees(data.balance)}</p>
                </div>
              </header>

              <section className="rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/3">
                <h3 className="mb-3 text-base font-semibold text-gray-800 dark:text-white/90">Unpaid days</h3>
                <div className="mb-4 flex flex-wrap items-end gap-3">
                  <div className="flex flex-col gap-1">
                    <label htmlFor="pv-from" className="text-xs font-medium text-gray-500 dark:text-gray-400">From</label>
                    <input id="pv-from" type="date" className={dateInput} max={yesterdayIst()} value={from ?? ""} onChange={(e) => setRange({ from: e.target.value || undefined, to })} />
                  </div>
                  <div className="flex flex-col gap-1">
                    <label htmlFor="pv-to" className="text-xs font-medium text-gray-500 dark:text-gray-400">To</label>
                    <input id="pv-to" type="date" className={dateInput} max={yesterdayIst()} value={to ?? ""} onChange={(e) => setRange({ from, to: e.target.value || undefined })} />
                  </div>
                  <Button type="button" size="sm" variant="outline" className="!px-3 !py-2.5" onClick={() => setRange(lastWeekMonToSun())}>
                    Last week (Mon to Sun)
                  </Button>
                  <Button type="button" size="sm" variant="outline" className="!px-3 !py-2.5" onClick={() => setRange({})}>
                    All unpaid
                  </Button>
                </div>
                {rangeError && (
                  <p role="alert" className="mb-3 text-sm text-error-600 dark:text-error-500">
                    {rangeError}
                  </p>
                )}
                <p className="mb-3 text-xs text-gray-500 dark:text-gray-400">
                  A day is the Indian calendar day the call ended. Today is never included.
                </p>

                {data.days.length === 0 ? (
                  <p className="py-8 text-center text-sm text-gray-500 dark:text-gray-400">No unpaid days in this range.</p>
                ) : (
                  <Days preview={data} />
                )}

                <div className="mt-5 grid gap-3 rounded-xl bg-gray-50 p-4 sm:grid-cols-4 dark:bg-white/5">
                  <div><p className="text-xs text-gray-500">Earned</p><p className="font-medium"><Money value={data.earned} /></p></div>
                  <div><p className="text-xs text-gray-500">Credits</p><p className="font-medium"><Money value={data.manualCredit} /></p></div>
                  <div><p className="text-xs text-gray-500">Debits</p><p className="font-medium"><Money value={data.manualDebit} /></p></div>
                  <div>
                    <p className="text-xs text-gray-500">Payable (cash to hand over)</p>
                    <p className="text-2xl font-semibold text-brand-600 dark:text-brand-400">{formatRupees(data.payable)}</p>
                  </div>
                </div>

                {blocked && (
                  <p role="status" className="mt-4 text-sm text-warning-600 dark:text-orange-400">
                    {blocked}
                  </p>
                )}
                {canManage && (
                  <div className="mt-4">
                    <Button type="button" size="sm" disabled={!data.canPay || preview.isFetching} onClick={() => setPaying(data)}>
                      Mark as paid in cash ({formatRupees(data.payable)})
                    </Button>
                  </div>
                )}
              </section>

              {canManage && (
                <section className="rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/3">
                  <h3 className="mb-1 text-base font-semibold text-gray-800 dark:text-white/90">Credit or debit by hand</h3>
                  <p className="mb-3 text-sm text-gray-500 dark:text-gray-400">
                    A credit or debit is recorded on today's date and added to the next payout.
                  </p>
                  <div className="flex flex-wrap gap-3">
                    <Button type="button" size="sm" variant="outline" onClick={() => setAdjusting("credit")}>
                      Add money (credit)
                    </Button>
                    <Button type="button" size="sm" variant="outline" onClick={() => setAdjusting("debit")}>
                      Take money (debit)
                    </Button>
                  </div>
                </section>
              )}

              <section className="rounded-2xl border border-gray-200 bg-white py-5 dark:border-gray-800 dark:bg-white/3">
                <h3 className="mb-3 px-5 text-base font-semibold text-gray-800 dark:text-white/90">Manual credits and debits</h3>
                <AdjustmentsHistory hostId={hostId} />
              </section>

              <section className="rounded-2xl border border-gray-200 bg-white py-5 dark:border-gray-800 dark:bg-white/3">
                <h3 className="mb-3 px-5 text-base font-semibold text-gray-800 dark:text-white/90">Payout history</h3>
                <HostPayouts hostId={hostId} />
              </section>

              {paying && (
                <PayDialog preview={paying} stillPayable={data.canPay} onClose={() => setPaying(null)} />
              )}
              {adjusting && (
                <AdjustDialog hostId={hostId} hostName={data.hostName} kind={adjusting} balance={data.balance} onClose={() => setAdjusting(null)} />
              )}
            </>
          )}
        </QueryStatus>
      </div>
    </>
  );
}
