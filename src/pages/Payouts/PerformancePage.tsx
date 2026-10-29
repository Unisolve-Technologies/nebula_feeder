import { useMemo } from "react";
import { useNavigate, useSearchParams } from "react-router";
import { usePerformance, usePerformanceSummary } from "@/api/payouts/hooks";
import type { PerformanceFilters } from "@/api/payouts/types";
import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import PageMeta from "@/components/common/PageMeta";
import { BucketCell, HostLink, LoadMore, Money, StatCard } from "@/components/payouts/PayoutBits";
import QueryStatus from "@/components/reference/QueryStatus";
import Badge from "@/components/ui/badge/Badge";
import { useInfiniteSentinel } from "@/hooks/useInfiniteSentinel";
import { formatDate, formatRupees } from "@/lib/format";
import { formatIstDateTime } from "@/lib/ist";
import { NO_PAYOUT_ACCESS, isUuid, validateDayRange } from "@/lib/payouts";
import { cn } from "@/utils";

const field =
  "h-10 rounded-lg border border-gray-300 bg-transparent px-3 text-sm text-gray-800 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90";
const th = "px-4 py-3 text-start text-theme-xs font-medium whitespace-nowrap text-gray-500 dark:text-gray-400";
const td = "px-4 py-3 align-top text-theme-sm text-gray-700 dark:text-gray-300";
const number = new Intl.NumberFormat("en-IN");

function Labeled({ label, htmlFor, children }: { label: string; htmlFor: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={htmlFor} className="text-xs font-medium text-gray-500 dark:text-gray-400">{label}</label>
      {children}
    </div>
  );
}

export default function PerformancePage() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const hostParam = params.get("hostId") ?? "";
  const from = params.get("from") ?? undefined;
  const to = params.get("to") ?? undefined;
  const status = params.get("status");

  const hostValid = hostParam === "" || isUuid(hostParam);
  const rangeError = validateDayRange(from, to);

  // These filters are shared by the table and the totals bar, so both always agree.
  const filters = useMemo<PerformanceFilters>(
    () => ({
      hostId: hostValid && hostParam ? hostParam : undefined,
      from,
      to,
      isPaid: status === "paid" ? true : status === "unpaid" ? false : undefined,
    }),
    [hostParam, hostValid, from, to, status],
  );

  const list = usePerformance(filters);
  const summary = usePerformanceSummary(filters);
  const sentinel = useInfiniteSentinel(list);
  const rows = list.data?.pages.flatMap((p) => p.items) ?? [];
  const s = summary.data;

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
      <PageMeta title="Host performance | Nebula Admin" description="Daily host earnings." />
      <PageBreadcrumb pageTitle="Host performance" />
      <div className="rounded-2xl border border-gray-200 bg-white pb-4 dark:border-gray-800 dark:bg-white/3">
        <p className="px-5 pt-4 text-sm text-gray-600 dark:text-gray-400">
          A <strong>day</strong> is the Indian calendar day the call <strong>ended</strong>.
        </p>

        <div className="flex flex-wrap items-end gap-3 p-5">
          <Labeled label="Host ID" htmlFor="perf-host">
            <input
              id="perf-host"
              className={cn(field, "w-80 max-w-full", !hostValid && "border-error-500")}
              placeholder="Paste a host id"
              defaultValue={hostParam}
              onChange={(e) => {
                const v = e.target.value.trim();
                if (v === "" || isUuid(v)) set("hostId", v || undefined);
              }}
            />
          </Labeled>
          <Labeled label="From" htmlFor="perf-from">
            <input id="perf-from" type="date" className={field} value={from ?? ""} onChange={(e) => set("from", e.target.value || undefined)} />
          </Labeled>
          <Labeled label="To" htmlFor="perf-to">
            <input id="perf-to" type="date" className={field} value={to ?? ""} onChange={(e) => set("to", e.target.value || undefined)} />
          </Labeled>
          <Labeled label="Status" htmlFor="perf-status">
            <select id="perf-status" className={field} value={status ?? ""} onChange={(e) => set("status", e.target.value || undefined)}>
              <option value="">All</option>
              <option value="paid">Paid</option>
              <option value="unpaid">Unpaid</option>
            </select>
          </Labeled>
        </div>
        {(rangeError || !hostValid) && (
          <p role="alert" className="px-5 pb-3 text-sm text-error-600 dark:text-error-500">
            {rangeError ?? "That is not a valid host id."}
          </p>
        )}

        <div className="grid gap-3 px-5 pb-4 sm:grid-cols-2 xl:grid-cols-6" aria-busy={summary.isFetching} aria-label="Totals for the current filters">
          <StatCard label="Total earned" value={s ? formatRupees(s.totalAmount) : ""} loading={summary.isPending} />
          <StatCard label="Total minutes" value={s ? number.format(s.totalMinutes) : ""} loading={summary.isPending} />
          <StatCard label="Total calls" value={s ? number.format(s.totalCalls) : ""} loading={summary.isPending} />
          <StatCard label="Credits" value={s ? formatRupees(s.manualCredit) : ""} loading={summary.isPending} />
          <StatCard label="Debits" value={s ? formatRupees(s.manualDebit) : ""} loading={summary.isPending} />
          <StatCard label="Still owed" hint="Payable on days that are not paid yet" value={s ? formatRupees(s.unpaidPayable) : ""} loading={summary.isPending} tone="owed" />
        </div>
        {summary.isError && !s && (
          <p role="alert" className="px-5 pb-3 text-sm text-error-600 dark:text-error-500">
            Couldn't load the totals.{" "}
            <button type="button" className="underline" onClick={() => summary.refetch()}>Try again</button>
          </p>
        )}

        {rangeError ? (
          <p className="py-8 text-center text-sm text-gray-500 dark:text-gray-400">Fix the date range to see days.</p>
        ) : (
          <QueryStatus
            isPending={list.isPending}
            isError={list.isError && !list.data}
            error={list.error}
            isEmpty={rows.length === 0}
            emptyMessage="No days match these filters"
            forbiddenMessage={NO_PAYOUT_ACCESS}
            onRetry={() => list.refetch()}
          >
            <div className={cn("max-w-full overflow-x-auto transition", list.isPlaceholderData && "opacity-60")} aria-busy={list.isFetching}>
              <table className="w-full min-w-[1500px]">
                <caption className="sr-only">Host earnings per Indian calendar day</caption>
                <thead className="border-b border-gray-100 dark:border-white/5">
                  <tr>
                    <th scope="col" className={th}>Date</th>
                    <th scope="col" className={th}>Host</th>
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
                    <th scope="col" className={th}>Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 dark:divide-white/5">
                  {rows.map((d) => (
                    <tr
                      key={`${d.hostId}-${d.id}`}
                      onClick={() => navigate(`/payouts/hosts/${d.hostId}`)}
                      className="cursor-pointer hover:bg-gray-50 dark:hover:bg-white/3"
                    >
                      <td className={cn(td, "whitespace-nowrap font-medium")}>{formatDate(d.date)}</td>
                      <td className={td}><HostLink hostId={d.hostId} name={d.hostName} phone={d.hostPhone} /></td>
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
                      <td className={td}>
                        {d.isPaid ? (
                          <div className="flex flex-col items-start gap-1">
                            <Badge size="sm" color="success">Paid</Badge>
                            {d.paidAt && <span className="text-xs text-gray-500">{formatIstDateTime(d.paidAt)}</span>}
                          </div>
                        ) : (
                          <Badge size="sm" color="warning">Unpaid</Badge>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div ref={sentinel} className="flex justify-center px-5 pt-4">
              <LoadMore hasNextPage={list.hasNextPage} isFetchingNextPage={list.isFetchingNextPage} onClick={() => list.fetchNextPage()} />
            </div>
          </QueryStatus>
        )}
      </div>
    </>
  );
}
