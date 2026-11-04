import { useRef, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { useExportOwed, useOverview } from "@/api/payouts/hooks";
import DatePicker from "@/components/filters/DatePicker";
import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import PageMeta from "@/components/common/PageMeta";
import BulkPayDialog from "@/components/payouts/BulkPayDialog";
import { HostLink, InfoTip, LoadMore, Money, StatCard } from "@/components/payouts/PayoutBits";
import QueryStatus from "@/components/reference/QueryStatus";
import Badge from "@/components/ui/badge/Badge";
import Button from "@/components/ui/button/Button";
import { Checkbox } from "@/components/ui/checkbox";
import { useCan } from "@/hooks/useCan";
import { useInfiniteSentinel } from "@/hooks/useInfiniteSentinel";
import {
  CAP_TEXT,
  EXPORT_AUDIT_NOTE,
  EXPORT_SCOPE_NOTE,
  EXPORT_TIP,
  MAX_BULK,
  clearLoaded,
  hostsText,
  selectAllLoaded,
  selectedRows,
  toggleHost,
  totalPayable,
  unselectableReason,
} from "@/lib/bulkPay";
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

  // ----- bulk pay and export -----
  const can = useCan();
  const canManage = can("payouts.manage");
  const canView = can("payouts.view");
  const exportOwed = useExportOwed();
  // Set at once, so a very fast double click cannot start a second download before the button is disabled.
  const exporting = useRef(false);
  function download() {
    if (exporting.current) return;
    exporting.current = true;
    exportOwed.mutate(to, {
      onSettled: () => {
        exporting.current = false;
      },
    });
  }

  // The selection belongs to one "up to" date: it is thrown away when the date changes, but it is kept
  // while more pages load. Hosts that left the list or can no longer be paid drop out of it.
  const [selection, setSelection] = useState<{ forTo: string; ids: string[] }>({ forTo: "", ids: [] });
  const selectedIds = selection.forTo === effectiveTo ? selection.ids : [];
  const chosen = selectedRows(selectedIds, rows);
  const chosenTotal = totalPayable(chosen);
  const setIds = (ids: string[]) => setSelection({ forTo: effectiveTo, ids });
  const [paying, setPaying] = useState<typeof chosen | null>(null);

  const payable = rows.filter((r) => r.canPay);
  const allChecked = payable.length > 0 && payable.every((r) => selectedIds.includes(r.hostId));
  const someChecked = payable.some((r) => selectedIds.includes(r.hostId));
  const capReached = chosen.length >= MAX_BULK;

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
            <DatePicker id="payout-to" label="Count up to" value={requestedTo} max={yesterdayIst()} placeholder="Yesterday" onChange={(day) => setTo(day ?? "")} />
            {requestedTo && (
              <Button type="button" size="sm" variant="outline" className="!px-3 !py-2.5" onClick={() => setTo("")}>
                Use yesterday
              </Button>
            )}
            <span title={EXPORT_TIP} className="inline-flex">
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="!px-3 !py-2.5"
                disabled={!canView || exportOwed.isPending || Boolean(toError)}
                onClick={download}
              >
                {exportOwed.isPending ? (
                  <span className="inline-flex items-center gap-2">
                    <span aria-hidden className="size-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
                    Downloading…
                  </span>
                ) : (
                  "Download Excel"
                )}
              </Button>
            </span>
          </div>
        </div>
        <div className="px-5 pb-3 text-xs text-gray-500 dark:text-gray-400">
          <p>{EXPORT_SCOPE_NOTE}</p>
          <p>{EXPORT_AUDIT_NOTE}</p>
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
                  <th scope="col" className={cn(th, "w-10")}>
                    {canManage && (
                      <Checkbox
                        aria-label="Select all hosts on this page that can be paid"
                        checked={allChecked}
                        indeterminate={someChecked && !allChecked}
                        disabled={payable.length === 0}
                        onCheckedChange={(c) => setIds(c === true ? selectAllLoaded(selectedIds, rows) : clearLoaded(selectedIds, rows))}
                      />
                    )}
                  </th>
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
                  <tr key={r.hostId} className={cn(selectedIds.includes(r.hostId) && r.canPay && "bg-brand-50/40 dark:bg-brand-500/5")}>
                    <td className={td}>
                      {canManage && (
                        <span title={unselectableReason(r) ?? (capReached && !selectedIds.includes(r.hostId) ? CAP_TEXT : undefined)} className="inline-flex">
                          <Checkbox
                            aria-label={`Select ${r.hostName ?? "this host"}`}
                            checked={r.canPay && selectedIds.includes(r.hostId)}
                            disabled={!r.canPay || (capReached && !selectedIds.includes(r.hostId))}
                            onCheckedChange={(c) => setIds(toggleHost(selectedIds, r.hostId, c === true))}
                          />
                        </span>
                      )}
                    </td>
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

        {canManage && chosen.length > 0 && (
          <div role="region" aria-label="Selected hosts" className="sticky bottom-4 z-20 mx-5 mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-gray-200 bg-white p-4 shadow-theme-lg dark:border-gray-700 dark:bg-gray-900">
            <p className="text-sm text-gray-800 dark:text-white/90">
              <strong>{hostsText(chosen.length)} selected</strong>, <Money value={chosenTotal} strong /> total
              {capReached && <span className="ms-2 text-xs text-warning-700 dark:text-orange-300">{CAP_TEXT}</span>}
            </p>
            <div className="flex gap-2">
              <Button type="button" size="sm" variant="outline" onClick={() => setIds([])}>
                Clear
              </Button>
              <Button type="button" size="sm" onClick={() => setPaying(chosen)}>
                Pay selected
              </Button>
            </div>
          </div>
        )}
      </div>

      {paying && (
        <BulkPayDialog
          rows={paying}
          to={effectiveTo}
          onClose={() => setPaying(null)}
          onDone={(failed) => {
            setPaying(null);
            // Paid hosts leave the overview. The ones that failed stay selected so they can be looked at again.
            setIds(failed);
          }}
        />
      )}
    </>
  );
}
