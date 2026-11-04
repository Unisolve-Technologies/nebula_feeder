import { useCallback, useEffect, useRef } from "react";
import { useCalls } from "@/api/calls/hooks";
import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import PageMeta from "@/components/common/PageMeta";
import CallDrawer from "@/components/calls/CallDrawer";
import CallFiltersBar from "@/components/calls/CallFiltersBar";
import CallsTable from "@/components/calls/CallsTable";
import CallTotals from "@/components/calls/CallTotals";
import LiveCalls from "@/components/calls/LiveCalls";
import QueryStatus from "@/components/reference/QueryStatus";
import Button from "@/components/ui/button/Button";
import { useCallFilters } from "@/hooks/useCallFilters";
import { validateRange } from "@/lib/calls";
import { describeError } from "@/lib/errors";
import { cn } from "@/utils";

const TABS = [
  { id: "history", label: "Call history" },
  { id: "live", label: "Live now" },
] as const;

function History({ onOpen }: { onOpen: (id: string) => void }) {
  const { filters, setFilters, clearFilters, hasFilters } = useCallFilters();
  const calls = useCalls(filters);
  const rows = calls.data?.pages.flatMap((p) => p.items) ?? [];
  const rangeError = validateRange(filters);

  // Infinite scroll: fetch the next page when the end of the table scrolls into view.
  const sentinel = useRef<HTMLDivElement>(null);
  const { hasNextPage, isFetchingNextPage, fetchNextPage } = calls;
  useEffect(() => {
    const el = sentinel.current;
    if (!el || !hasNextPage) return;
    const observer = new IntersectionObserver((entries) => {
      if (entries[0].isIntersecting && !isFetchingNextPage) void fetchNextPage();
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [hasNextPage, isFetchingNextPage, fetchNextPage]);

  return (
    <>
      <CallFiltersBar filters={filters} onChange={setFilters} onClear={clearFilters} hasFilters={hasFilters} />
      {!rangeError && <CallTotals filters={filters} />}
      {rangeError ? (
        <p className="py-8 text-center text-sm text-gray-500 dark:text-gray-400">Fix the date range to see calls.</p>
      ) : (
        <QueryStatus
          isPending={calls.isPending}
          isError={calls.isError && !calls.data}
          error={calls.error}
          isEmpty={rows.length === 0}
          emptyMessage="No calls match these filters"
          onRetry={() => calls.refetch()}
        >
          <div className={cn("min-w-0 transition", calls.isPlaceholderData && "opacity-60")} aria-busy={calls.isFetching}>
            {calls.isError && (
              <p role="alert" className="px-5 pb-2 text-sm text-warning-600 dark:text-orange-400">
                {describeError(calls.error, "Couldn't refresh.").message} Showing the last loaded calls.
              </p>
            )}
            <CallsTable calls={rows} onOpen={onOpen} />
            <div ref={sentinel} className="flex flex-col items-center gap-2 px-5 pt-4">
              {calls.isFetchNextPageError && (
                <p role="alert" className="text-sm text-error-600 dark:text-error-500">
                  {describeError(calls.error, "Couldn't load more.").message}
                </p>
              )}
              {calls.hasNextPage && (
                <Button type="button" size="sm" variant="outline" disabled={calls.isFetchingNextPage} onClick={() => calls.fetchNextPage()}>
                  {calls.isFetchingNextPage ? "Loading…" : "Load more"}
                </Button>
              )}
            </div>
          </div>
        </QueryStatus>
      )}
    </>
  );
}

export default function CallsPage() {
  const { params, setParams } = useCallFilters();
  const tab = params.get("tab") === "live" ? "live" : "history";
  const openId = params.get("call");

  // The open call lives in the URL, so a link opens straight to it and Back closes it.
  const open = useCallback(
    (id: string) =>
      setParams((prev) => {
        const next = new URLSearchParams(prev);
        next.set("call", id);
        return next;
      }),
    [setParams],
  );
  const close = useCallback(
    () =>
      setParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          next.delete("call");
          return next;
        },
        { replace: true },
      ),
    [setParams],
  );

  const selectTab = (id: (typeof TABS)[number]["id"]) =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (id === "history") next.delete("tab");
        else next.set("tab", id);
        return next;
      },
      { replace: true },
    );

  return (
    <>
      <PageMeta title="Calls | Nebula Admin" description="Call history, totals and call details." />
      <PageBreadcrumb pageTitle="Calls" />
      <div className="min-w-0 rounded-2xl border border-gray-200 bg-white pb-4 dark:border-gray-800 dark:bg-white/3">
        <div role="tablist" aria-label="Calls" className="mb-4 flex gap-1 border-b border-gray-200 px-5 pt-3 dark:border-gray-800">
          {TABS.map((t) => (
            <button
              key={t.id}
              role="tab"
              type="button"
              aria-selected={tab === t.id}
              onClick={() => selectTab(t.id)}
              className={cn(
                "-mb-px border-b-2 px-4 py-2.5 text-sm font-medium transition-colors",
                tab === t.id
                  ? "border-brand-500 text-brand-500 dark:border-brand-400 dark:text-brand-400"
                  : "border-transparent text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-300",
              )}
            >
              {t.label}
            </button>
          ))}
        </div>
        <div role="tabpanel" className="min-w-0">{tab === "live" ? <LiveCalls onOpen={open} /> : <History onOpen={open} />}</div>
      </div>
      {openId && <CallDrawer key={openId} callId={openId} onClose={close} />}
    </>
  );
}
