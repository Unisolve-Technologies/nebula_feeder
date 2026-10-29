import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { usePayoutDetail } from "@/api/payouts/hooks";
import type { PayoutDayRow, PayoutDetail } from "@/api/payouts/types";
import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import PageMeta from "@/components/common/PageMeta";
import { BucketCell, Money, PayoutStatusBadge } from "@/components/payouts/PayoutBits";
import ReverseDialog from "@/components/payouts/ReverseDialog";
import QueryStatus from "@/components/reference/QueryStatus";
import Badge from "@/components/ui/badge/Badge";
import Button from "@/components/ui/button/Button";
import { useCan } from "@/hooks/useCan";
import { formatDate, formatRupees } from "@/lib/format";
import { ApiError } from "@/lib/http";
import { formatIstDateTime } from "@/lib/ist";
import { NO_PAYOUT_ACCESS, dayStanding, sumDayRows } from "@/lib/payouts";
import { cn } from "@/utils";

const th = "px-4 py-3 text-start text-theme-xs font-medium whitespace-nowrap text-gray-500 dark:text-gray-400";
const td = "px-4 py-3 align-top text-theme-sm text-gray-700 dark:text-gray-300";
const number = new Intl.NumberFormat("en-IN");

function Standing({ day, payoutId }: { day: PayoutDayRow; payoutId: string }) {
  const standing = dayStanding(day, payoutId);
  if (standing.kind === "unpaid") return <Badge size="sm" color="warning">Unpaid now</Badge>;
  if (standing.kind === "paid-again" && standing.payoutId) {
    return (
      <Link to={`/payouts/${standing.payoutId}`} className="inline-flex" title={`Paid again in payout ${standing.payoutId}`}>
        <Badge size="sm" color="info">Paid again in payout {standing.payoutId.slice(0, 8)}…</Badge>
      </Link>
    );
  }
  return <Badge size="sm" color="success">Paid</Badge>;
}

function DayTable({ payout }: { payout: PayoutDetail }) {
  const totals = sumDayRows(payout.dayRows);
  return (
    <div className="max-w-full overflow-x-auto">
      <table className="w-full min-w-[1500px]">
        <caption className="sr-only">Days settled by this payout</caption>
        <thead className="border-b border-gray-100 dark:border-white/5">
          <tr>
            <th scope="col" className={th}>Date</th>
            <th scope="col" className={th}>Day audio</th>
            <th scope="col" className={th}>Day video</th>
            <th scope="col" className={th}>Night audio</th>
            <th scope="col" className={th}>Night video</th>
            <th scope="col" className={th}>Total minutes</th>
            <th scope="col" className={th}>Total calls</th>
            <th scope="col" className={th}>Total ₹</th>
            <th scope="col" className={th}>Credit</th>
            <th scope="col" className={th}>Debit</th>
            <th scope="col" className={th}>Payable</th>
            <th scope="col" className={th}>Now</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100 dark:divide-white/5">
          {payout.dayRows.map((d) => (
            <tr key={d.id}>
              <td className={`${td} whitespace-nowrap font-medium`}>{formatDate(d.date)}</td>
              <td className={td}><BucketCell bucket={d.dayAudio} /></td>
              <td className={td}><BucketCell bucket={d.dayVideo} /></td>
              <td className={td}><BucketCell bucket={d.nightAudio} /></td>
              <td className={td}><BucketCell bucket={d.nightVideo} /></td>
              <td className={td}>{number.format(d.totalMinutes)}</td>
              <td className={td}>{number.format(d.totalCalls)}</td>
              <td className={td}><Money value={d.totalAmount} /></td>
              <td className={td}><Money value={d.manualCredit} /></td>
              <td className={td}><Money value={d.manualDebit} /></td>
              <td className={td}><Money value={d.payable} strong /></td>
              <td className={td}><Standing day={d} payoutId={payout.id} /></td>
            </tr>
          ))}
        </tbody>
        <tfoot className="border-t border-gray-200 bg-gray-50 dark:border-white/10 dark:bg-white/5">
          <tr className="font-medium">
            <th scope="row" className={cn(td, "text-start")}>Total</th>
            <td className={td}><BucketCell bucket={totals.dayAudio} /></td>
            <td className={td}><BucketCell bucket={totals.dayVideo} /></td>
            <td className={td}><BucketCell bucket={totals.nightAudio} /></td>
            <td className={td}><BucketCell bucket={totals.nightVideo} /></td>
            <td className={td}>{number.format(totals.totalMinutes)}</td>
            <td className={td}>{number.format(totals.totalCalls)}</td>
            <td className={td}><Money value={totals.totalAmount} /></td>
            <td className={td}><Money value={totals.manualCredit} /></td>
            <td className={td}><Money value={totals.manualDebit} /></td>
            <td className={td}><Money value={totals.payable} strong /></td>
            <td className={td} />
          </tr>
        </tfoot>
      </table>
    </div>
  );
}

export default function PayoutDetailPage() {
  const { payoutId = "" } = useParams();
  const navigate = useNavigate();
  const canManage = useCan()("payouts.manage");
  const detail = usePayoutDetail(payoutId);
  const [reversing, setReversing] = useState(false);
  const p = detail.data;
  const notFound = detail.error instanceof ApiError && detail.error.status === 404;

  // After a reversal, "Pay again" is useful until every day has been paid again.
  const hasUnpaidDays = p?.dayRows.some((d) => !d.isPaid) ?? false;

  return (
    <>
      <PageMeta title="Payout | Nebula Admin" description="Details of one payout." />
      <PageBreadcrumb pageTitle="Payout" />
      <div className="space-y-6" aria-busy={detail.isFetching}>
        <Link to="/payouts/history" className="text-sm text-brand-500 hover:text-brand-600 dark:text-brand-400">
          ← Back to payout history
        </Link>

        {notFound ? (
          <div className="rounded-2xl border border-gray-200 bg-white py-12 text-center dark:border-gray-800 dark:bg-white/3">
            <p className="text-gray-800 dark:text-white/90">Payout not found</p>
            <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">It may have been removed, or the link is wrong.</p>
          </div>
        ) : (
          <QueryStatus
            isPending={detail.isPending}
            isError={detail.isError && !p}
            error={detail.error}
            isEmpty={false}
            emptyMessage=""
            forbiddenMessage={NO_PAYOUT_ACCESS}
            onRetry={() => detail.refetch()}
          >
            {p && (
              <>
                {p.status === "reversed" && (
                  <div role="status" className="rounded-2xl border border-error-200 bg-error-50 p-4 text-sm text-error-700 dark:border-error-500/30 dark:bg-error-500/10 dark:text-error-400">
                    Reversed on {p.reversedAt ? formatIstDateTime(p.reversedAt) : "an unknown date"}
                    {p.reverseReason ? `: ${p.reverseReason}` : ""}
                    {hasUnpaidDays && canManage && (
                      <div className="mt-3">
                        <Button
                          type="button"
                          size="sm"
                          onClick={() => navigate(`/payouts/hosts/${p.hostId}?from=${p.from}&to=${p.to}`)}
                        >
                          Pay again
                        </Button>
                      </div>
                    )}
                  </div>
                )}

                <header className="rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/3">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <Link to={`/payouts/hosts/${p.hostId}`} className="text-lg font-semibold text-brand-500 hover:text-brand-600 dark:text-brand-400">
                          {p.hostName ?? "Unnamed host"}
                        </Link>
                        <PayoutStatusBadge status={p.status} />
                      </div>
                      <p className="text-sm text-gray-500 dark:text-gray-400">{p.hostPhone}</p>
                    </div>
                    <div className="text-end">
                      <p className="text-xs text-gray-500 dark:text-gray-400">Amount handed over</p>
                      <p className={cn("text-2xl font-semibold text-gray-900 dark:text-white", p.status === "reversed" && "text-gray-400 line-through dark:text-gray-500")}>
                        {formatRupees(p.amount)}
                      </p>
                    </div>
                  </div>

                  <dl className="mt-4 grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2 lg:grid-cols-4">
                    <div>
                      <dt className="text-gray-500 dark:text-gray-400">Period</dt>
                      <dd className="text-gray-800 dark:text-white/90">{formatDate(p.from)} to {formatDate(p.to)}</dd>
                    </div>
                    <div>
                      <dt className="text-gray-500 dark:text-gray-400">Days</dt>
                      <dd className="text-gray-800 dark:text-white/90">{p.days}</dd>
                    </div>
                    <div>
                      <dt className="text-gray-500 dark:text-gray-400">Paid on (IST)</dt>
                      <dd className="text-gray-800 dark:text-white/90">{formatIstDateTime(p.paidAt)}</dd>
                    </div>
                    <div>
                      <dt className="text-gray-500 dark:text-gray-400">Note</dt>
                      <dd className="text-gray-800 dark:text-white/90">{p.note ?? "-"}</dd>
                    </div>
                  </dl>

                  <p className="mt-4 rounded-xl bg-gray-50 p-3 text-sm text-gray-700 dark:bg-white/5 dark:text-gray-300" aria-label="Amount breakdown">
                    <Money value={p.earned} /> earned + <Money value={p.manualCredit} /> credit − <Money value={p.manualDebit} /> debit ={" "}
                    <Money value={p.amount} strong />
                  </p>

                  {canManage && p.status === "paid" && (
                    <div className="mt-4">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className="!border-error-300 !text-error-600 hover:!bg-error-50 dark:!border-error-500/40 dark:!text-error-500"
                        onClick={() => setReversing(true)}
                      >
                        Reverse payout
                      </Button>
                    </div>
                  )}
                </header>

                <section className="rounded-2xl border border-gray-200 bg-white py-5 dark:border-gray-800 dark:bg-white/3">
                  <h3 className="mb-3 px-5 text-base font-semibold text-gray-800 dark:text-white/90">Days in this payout</h3>
                  {p.dayRows.length === 0 ? (
                    <p className="py-8 text-center text-sm text-gray-500 dark:text-gray-400">No days are listed for this payout.</p>
                  ) : (
                    <DayTable payout={p} />
                  )}
                </section>

                {reversing && <ReverseDialog payout={p} onClose={() => setReversing(false)} />}
              </>
            )}
          </QueryStatus>
        )}
      </div>
    </>
  );
}
