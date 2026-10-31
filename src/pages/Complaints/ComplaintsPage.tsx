import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router";
import { useComplaints, useRefreshOpenCount } from "@/api/complaints/hooks";
import type { ComplaintFilters } from "@/api/complaints/api";
import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import PageMeta from "@/components/common/PageMeta";
import { CallTypeIcon, ReasonBadge, StatusBadge, TotalComplaints } from "@/components/complaints/ComplaintBits";
import DateFilter from "@/components/filters/DateFilter";
import { SearchBox, SelectFilter } from "@/components/filters/FilterBits";
import { LoadMore } from "@/components/payouts/PayoutBits";
import QueryStatus from "@/components/reference/QueryStatus";
import { cardShell, td, th } from "@/components/revenue/RevenueBits";
import Badge from "@/components/ui/badge/Badge";
import Button from "@/components/ui/button/Button";
import { useInfiniteSentinel } from "@/hooks/useInfiniteSentinel";
import { useUrlFilters } from "@/hooks/useUrlFilters";
import { REASONS, NO_COMPLAINT_ACCESS, SEARCH_MIN, durationText, endReasonText, looksLikePhone, parseReason, parseTab, searchQuery, statusForTab, truncate, urlSafeQuery, type Tab } from "@/lib/complaints";
import { filterErrorMessage, validateDays } from "@/lib/directory";
import { formatIstDateTime } from "@/lib/ist";
import { isUuid } from "@/lib/payouts";
import { cn } from "@/utils";

const TABS: { id: Tab; label: string }[] = [
  { id: "open", label: "Open" },
  { id: "reviewed", label: "Reviewed" },
  { id: "all", label: "All" },
];

export default function ComplaintsPage() {
  const navigate = useNavigate();
  const { params, set, setMany } = useUrlFilters();
  const refreshBadge = useRefreshOpenCount();
  // Opening the screen re-reads the menu badge (it is not refreshed on a timer).
  useEffect(() => {
    refreshBadge();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const tab = parseTab(params.get("status"));
  const reason = parseReason(params.get("reason"));
  const from = params.get("from") ?? undefined;
  const to = params.get("to") ?? undefined;
  const hostParam = params.get("hostId") ?? "";
  const complainantParam = params.get("complainantId") ?? "";
  const hostId = isUuid(hostParam) ? hostParam : undefined;
  const complainantId = isUuid(complainantParam) ? complainantParam : undefined;

  // A search with digits might be a phone number, so it is never put in the address bar; it lives here instead.
  const [privateQ, setPrivateQ] = useState<string | undefined>();
  const q = privateQ ?? params.get("q") ?? undefined;

  const filters = useMemo<ComplaintFilters>(
    () => ({ status: statusForTab(tab), reason, hostId, complainantId, q, from, to }),
    [tab, reason, hostId, complainantId, q, from, to],
  );
  const complaints = useComplaints(filters);
  const sentinel = useInfiniteSentinel(complaints);
  const rows = complaints.data?.pages.flatMap((p) => p.items) ?? [];
  const dayError = validateDays(from, to);
  const filterError = dayError ?? filterErrorMessage(complaints.error);
  const filtered = Boolean(reason || from || to || q || hostId || complainantId);

  function applySearch(value: string | undefined) {
    if (value && looksLikePhone(value)) {
      setPrivateQ(value);
      set("q", undefined);
    } else {
      setPrivateQ(undefined);
      set("q", urlSafeQuery(value));
    }
  }

  const emptyMessage = filtered || tab !== "open" ? "No complaints match" : "No open complaints. The queue is clear.";

  return (
    <>
      <PageMeta title="Complaints | Nebula Admin" description="Complaints users made about hosts." />
      <PageBreadcrumb pageTitle="Complaints" />
      <div className={cn(cardShell, "pb-4")}>
        <div role="tablist" aria-label="Complaint status" className="flex gap-1 border-b border-gray-200 px-5 pt-3 dark:border-gray-800">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={tab === t.id}
              onClick={() => set("status", t.id === "open" ? undefined : t.id)}
              className={cn(
                "-mb-px border-b-2 px-4 py-2.5 text-sm font-medium",
                tab === t.id ? "border-brand-500 text-brand-600 dark:text-brand-400" : "border-transparent text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200",
              )}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-end gap-3 p-5">
          <SelectFilter
            id="cmp-reason"
            label="Reason"
            allLabel="Any reason"
            value={reason}
            options={REASONS.map((r) => ({ value: r.value, label: r.label }))}
            onChange={(v) => set("reason", v)}
            className="w-56"
          />
          <DateFilter id="cmp-date" label="Received" from={from} to={to} onChange={(r) => setMany({ from: r.from, to: r.to })} />
          <SearchBox
            id="cmp-q"
            label="Search"
            placeholder="Nick name, customer code or phone"
            applied={q}
            toQuery={searchQuery}
            onApply={applySearch}
            tooShort={`Type at least ${SEARCH_MIN} characters`}
          />
          {hostId && (
            <Button type="button" size="sm" variant="outline" className="!px-3 !py-2.5" onClick={() => set("hostId", undefined)}>
              One host only ×
            </Button>
          )}
          {complainantId && (
            <Button type="button" size="sm" variant="outline" className="!px-3 !py-2.5" onClick={() => set("complainantId", undefined)}>
              One complainant only ×
            </Button>
          )}
        </div>
        {filterError && (
          <p role="alert" className="px-5 pb-3 text-sm text-error-600 dark:text-error-500">
            {filterError}
          </p>
        )}

        {filterError ? null : (
          <QueryStatus
            isPending={complaints.isPending}
            isError={complaints.isError && !complaints.data}
            error={complaints.error}
            isEmpty={rows.length === 0}
            emptyMessage={emptyMessage}
            forbiddenMessage={NO_COMPLAINT_ACCESS}
            onRetry={() => complaints.refetch()}
          >
            <div className={cn("max-w-full overflow-x-auto transition", complaints.isPlaceholderData && "opacity-60")} aria-busy={complaints.isFetching}>
              <table className="w-full min-w-[1200px]">
                <caption className="sr-only">Complaints, newest first</caption>
                <thead className="border-b border-gray-100 dark:border-white/5">
                  <tr>
                    <th scope="col" className={th}>Received (IST)</th>
                    <th scope="col" className={th}>Reason</th>
                    <th scope="col" className={th}>What the user wrote</th>
                    <th scope="col" className={th}>Host</th>
                    <th scope="col" className={th}>Complaints about host</th>
                    <th scope="col" className={th}>Complainant</th>
                    <th scope="col" className={th}>Call</th>
                    <th scope="col" className={th}>Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 dark:divide-white/5">
                  {rows.map((c) => (
                    <tr key={c.id} onClick={() => navigate(`/complaints/${c.id}`)} className="cursor-pointer hover:bg-gray-50 dark:hover:bg-white/3">
                      <td className={cn(td, "whitespace-nowrap")}>
                        <a
                          href={`/complaints/${c.id}`}
                          onClick={(e) => {
                            if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
                            e.preventDefault();
                            e.stopPropagation();
                            navigate(`/complaints/${c.id}`);
                          }}
                          className="font-medium text-brand-500 hover:text-brand-600 dark:text-brand-400"
                        >
                          {formatIstDateTime(c.createdAt)}
                        </a>
                      </td>
                      <td className={td}><ReasonBadge reason={c.reason} label={c.reasonLabel} /></td>
                      <td className={cn(td, "max-w-72")} title={c.details ?? undefined}>
                        {c.details ? truncate(c.details) : <span className="text-gray-400">No description</span>}
                      </td>
                      <td className={td}>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-medium text-gray-800 dark:text-white/90">{c.host.nickName ?? c.host.name}</span>
                          {c.host.isSuspended && <Badge size="sm" color="error">Suspended</Badge>}
                        </div>
                      </td>
                      <td className={td}><TotalComplaints total={c.host.totalComplaints} /></td>
                      <td className={td}>
                        <div>{c.complainant.name ?? c.complainant.customerCode}</div>
                        <div className="text-xs text-gray-500 dark:text-gray-400">{c.complainant.phone}</div>
                      </td>
                      <td className={td}>
                        <div className="flex items-center gap-2 whitespace-nowrap">
                          <CallTypeIcon type={c.call.type} />
                          <span className="tabular-nums">{durationText(c.call.billedSeconds)}</span>
                        </div>
                        <div className="text-xs text-gray-500 dark:text-gray-400">{endReasonText(c.call.endReason)}</div>
                      </td>
                      <td className={td}><StatusBadge status={c.status} outcome={c.outcome ?? null} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div ref={sentinel} className="flex justify-center px-5 pt-4">
              <LoadMore hasNextPage={complaints.hasNextPage} isFetchingNextPage={complaints.isFetchingNextPage} onClick={() => complaints.fetchNextPage()} />
            </div>
          </QueryStatus>
        )}
      </div>
    </>
  );
}
