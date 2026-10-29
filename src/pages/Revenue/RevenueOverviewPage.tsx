import { Link, useLocation } from "react-router";
import { useRevenueSummary } from "@/api/revenue/hooks";
import type { CallBucket } from "@/lib/revenue";
import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import PageMeta from "@/components/common/PageMeta";
import { InfoTip } from "@/components/payouts/PayoutBits";
import { CardsSkeleton, FigureCard, RefreshBar, RevenueAsync, Skeleton, cardShell } from "@/components/revenue/RevenueBits";
import RevenueHeader from "@/components/revenue/RevenueHeader";
import { useRevenueRange } from "@/hooks/useRevenueRange";
import { formatRupees } from "@/lib/format";
import { formatIstDateTime } from "@/lib/ist";
import { rangeMessageFromError } from "@/lib/revenue";
import { cn } from "@/utils";

const count = new Intl.NumberFormat("en-IN");

const UNUSED_RECHARGE_TIP =
  "Per user, the smaller of their balance and what they ever paid. Bonus credit is treated as spent first. When spent, this money becomes host share and platform earnings, so don’t add it to them.";

function BucketTile({ label, bucket }: { label: string; bucket: CallBucket }) {
  return (
    <div className="rounded-xl border border-gray-200 p-4 dark:border-gray-800">
      <p className="text-sm text-gray-500 dark:text-gray-400">{label}</p>
      <p className="mt-1 text-lg font-semibold text-gray-800 tabular-nums dark:text-white/90">{formatRupees(bucket.platformEarnings)}</p>
      <p className="text-xs text-gray-500 dark:text-gray-400">Platform earnings</p>
      <p className="mt-2 text-xs text-gray-500 dark:text-gray-400">
        {count.format(bucket.calls)} {bucket.calls === 1 ? "call" : "calls"} · {count.format(bucket.minutes)} min
      </p>
    </div>
  );
}

export default function RevenueOverviewPage() {
  const { search } = useLocation();
  const r = useRevenueRange();
  const summary = useRevenueSummary(r.range);
  const s = summary.data;

  return (
    <>
      <PageMeta title="Revenue | Nebula Admin" description="Cash in, platform earnings, host share and payouts." />
      <PageBreadcrumb pageTitle="Revenue" />
      <RevenueHeader
        {...r.controlProps}
        serverError={rangeMessageFromError(summary.error)}
        includesToday={s?.includesToday}
        actions={<RefreshBar updatedAt={summary.dataUpdatedAt} fetching={summary.isFetching} onRefresh={() => summary.refetch()} />}
      />

      <RevenueAsync
        query={summary}
        blocked={r.rangeError !== null}
        skeleton={
          <div className="space-y-6">
            <CardsSkeleton />
            <Skeleton className="h-24" />
            <Skeleton className="h-64" />
          </div>
        }
      >
        {s && (
          <div className="space-y-6" aria-busy={summary.isFetching}>
            {!s.reconciliation.ok && (
              <div role="alert" className="rounded-2xl border-2 border-warning-500 bg-warning-50 p-5 dark:border-warning-500/60 dark:bg-warning-500/10">
                <p className="text-base font-semibold text-warning-800 dark:text-orange-300">
                  Wallet totals don’t match the ledger by {formatRupees(s.reconciliation.difference)}. Money may have moved outside the recorded flows. Tell the developers.
                </p>
                <dl className="mt-3 grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
                  <div className="flex justify-between gap-4">
                    <dt className="text-warning-700 dark:text-orange-400">Expected by the ledger</dt>
                    <dd className="font-medium tabular-nums">{formatRupees(s.reconciliation.expectedBalance)}</dd>
                  </div>
                  <div className="flex justify-between gap-4">
                    <dt className="text-warning-700 dark:text-orange-400">Actually in wallets</dt>
                    <dd className="font-medium tabular-nums">{formatRupees(s.reconciliation.actualBalance)}</dd>
                  </div>
                </dl>
              </div>
            )}

            <section aria-label="Figures for the chosen days" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
              <FigureCard label="Cash in" value={formatRupees(s.cashIn.amount)} subtitle={`${count.format(s.cashIn.orders)} paid recharges`} />
              <FigureCard
                label="Platform earnings"
                value={formatRupees(s.calls.platformEarnings)}
                subtitle={`${count.format(s.calls.calls)} billed calls, ${count.format(s.calls.minutes)} min`}
              />
              <FigureCard label="Host share" value={formatRupees(s.calls.hostShare)} subtitle="Earned by hosts from calls" />
              <FigureCard
                label="Host cash payouts"
                value={formatRupees(s.hostPayouts.net)}
                subtitle={`Paid ${formatRupees(s.hostPayouts.paid)} − reversed ${formatRupees(s.hostPayouts.reversed)}`}
              />
              <FigureCard label="Bonuses given" value={formatRupees(s.bonusesGiven.total)} subtitle="Free credit, not revenue" />
            </section>

            <section
              aria-label="Held right now"
              className="rounded-2xl border border-dashed border-gray-300 bg-gray-50 p-5 dark:border-gray-700 dark:bg-white/5"
            >
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h3 className="text-base font-semibold text-gray-800 dark:text-white/90">Held right now</h3>
                <p className="text-xs text-gray-500 dark:text-gray-400">As of {formatIstDateTime(s.wallets.asOf)} · not affected by the dates above</p>
              </div>
              <div className="mt-3 grid gap-4 sm:grid-cols-2">
                <div>
                  <p className="flex items-center gap-1.5 text-sm text-gray-500 dark:text-gray-400">
                    Unused recharge <InfoTip text={UNUSED_RECHARGE_TIP} />
                  </p>
                  <p className="text-xl font-semibold text-gray-800 tabular-nums dark:text-white/90">{formatRupees(s.wallets.unusedRecharge)}</p>
                  <p className="text-xs text-gray-500 dark:text-gray-400">Money users paid for and haven’t spent yet</p>
                </div>
                <div>
                  <p className="text-sm text-gray-500 dark:text-gray-400">Total in wallets</p>
                  <p className="text-xl font-semibold text-gray-800 tabular-nums dark:text-white/90">{formatRupees(s.wallets.balance)}</p>
                  <p className="text-xs text-gray-500 dark:text-gray-400">Includes bonus credit</p>
                </div>
              </div>
            </section>

            <section className={cn(cardShell, "p-5")}>
              <h3 className="mb-3 text-base font-semibold text-gray-800 dark:text-white/90">Call earnings</h3>
              <div className="grid gap-4 sm:grid-cols-2">
                <BucketTile label="Day · Audio" bucket={s.calls.dayAudio} />
                <BucketTile label="Day · Video" bucket={s.calls.dayVideo} />
                <BucketTile label="Night · Audio" bucket={s.calls.nightAudio} />
                <BucketTile label="Night · Video" bucket={s.calls.nightVideo} />
              </div>
              <p className="mt-4 text-sm text-gray-700 dark:text-gray-300">
                Callers paid <strong>{formatRupees(s.calls.charged)}</strong> = hosts <strong>{formatRupees(s.calls.hostShare)}</strong> + platform{" "}
                <strong>{formatRupees(s.calls.platformEarnings)}</strong>
              </p>
            </section>

            <section className={cn(cardShell, "p-5")}>
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h3 className="text-base font-semibold text-gray-800 dark:text-white/90">Bonuses given</h3>
                <Link to={{ pathname: "/revenue/bonuses", search }} className="text-sm text-brand-500 hover:text-brand-600 dark:text-brand-400">
                  See every bonus given
                </Link>
              </div>
              <dl className="mt-3 grid gap-4 sm:grid-cols-2">
                <div>
                  <dt className="text-sm text-gray-500 dark:text-gray-400">Sign-up bonuses ({count.format(s.bonusesGiven.register.count)})</dt>
                  <dd className="text-lg font-semibold tabular-nums text-gray-800 dark:text-white/90">{formatRupees(s.bonusesGiven.register.amount)}</dd>
                </div>
                <div>
                  <dt className="text-sm text-gray-500 dark:text-gray-400">Recharge-plan bonuses ({count.format(s.bonusesGiven.recharge.orders)} orders)</dt>
                  <dd className="text-lg font-semibold tabular-nums text-gray-800 dark:text-white/90">{formatRupees(s.bonusesGiven.recharge.amount)}</dd>
                </div>
              </dl>
              <p className="mt-3 text-xs text-gray-500 dark:text-gray-400">Free credit. It is not revenue.</p>
            </section>

            {s.reconciliation.ok && (
              <p className="flex items-center gap-2 text-sm text-success-600 dark:text-success-500">
                <span aria-hidden>✓</span> Wallets reconcile
              </p>
            )}
          </div>
        )}
      </RevenueAsync>
    </>
  );
}
