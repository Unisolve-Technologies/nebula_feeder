import { useRef, type ReactNode } from "react";
import type { GroupBy, RevenueRange } from "@/api/revenue/types";
import { useRevenueExport } from "@/api/revenue/hooks";
import Button from "@/components/ui/button/Button";
import { formatIstDateTime } from "@/lib/ist";
import { NO_REVENUE_ACCESS, isForbidden, rangeMessageFromError, type ReportKind } from "@/lib/revenue";
import { cn } from "@/utils";

export const cardShell = "rounded-2xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-white/3";
export const th = "px-4 py-3 text-start text-theme-xs font-medium whitespace-nowrap text-gray-500 dark:text-gray-400";
export const td = "px-4 py-3 align-top text-theme-sm text-gray-700 dark:text-gray-300";

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("animate-pulse rounded-lg bg-gray-100 dark:bg-white/5", className)} aria-hidden />;
}

export function TableSkeleton({ rows = 6 }: { rows?: number }) {
  return (
    <div className="space-y-3 p-5" aria-hidden>
      {Array.from({ length: rows }, (_, i) => (
        <Skeleton key={i} className="h-10" />
      ))}
    </div>
  );
}

export function CardsSkeleton({ count = 5 }: { count?: number }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5" aria-hidden>
      {Array.from({ length: count }, (_, i) => (
        <Skeleton key={i} className="h-28" />
      ))}
    </div>
  );
}

/** One figure on its own. The cards never add up to a total, by design. */
export function FigureCard({ label, value, subtitle }: { label: string; value: string; subtitle: string }) {
  return (
    <div className={cn(cardShell, "p-5")}>
      <p className="text-sm text-gray-500 dark:text-gray-400">{label}</p>
      <p className="mt-2 text-title-sm font-semibold text-gray-800 tabular-nums dark:text-white/90">{value}</p>
      <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">{subtitle}</p>
    </div>
  );
}

interface AsyncQuery {
  isPending: boolean;
  isError: boolean;
  error: unknown;
  refetch: () => unknown;
}

/**
 * Skeleton while loading, a 403 page, an error with retry, or the content.
 * A 400 or 422 about the dates is explained under the date control, so only a pointer shows here.
 */
export function RevenueAsync({
  query,
  skeleton,
  blocked = false,
  children,
}: {
  query: AsyncQuery;
  skeleton: ReactNode;
  /** True while the chosen dates are not valid, so nothing was requested. */
  blocked?: boolean;
  children: ReactNode;
}) {
  if (blocked) {
    return <p className="py-10 text-center text-sm text-gray-500 dark:text-gray-400">Fix the date range to see figures.</p>;
  }
  if (query.isError) {
    if (isForbidden(query.error)) {
      return (
        <div className={cn(cardShell, "px-6 py-16 text-center")}>
          <h2 className="text-lg font-semibold text-gray-800 dark:text-white/90">{NO_REVENUE_ACCESS}</h2>
          <p className="mt-2 text-sm text-gray-500 dark:text-gray-400">Ask a super admin if you need it.</p>
        </div>
      );
    }
    if (rangeMessageFromError(query.error)) {
      return <p className="py-10 text-center text-sm text-gray-500 dark:text-gray-400">Fix the date range above to see figures.</p>;
    }
    return (
      <div className={cn(cardShell, "space-y-3 py-10 text-center")} role="alert">
        <p className="text-error-600 dark:text-error-500">Couldn’t load this.</p>
        <Button type="button" size="sm" variant="outline" onClick={() => query.refetch()}>
          Try again
        </Button>
      </div>
    );
  }
  if (query.isPending) return <>{skeleton}</>;
  return <>{children}</>;
}

/** "Updated 6:30 PM" and a manual refresh. Nothing on these screens refreshes by itself. */
export function RefreshBar({ updatedAt, fetching, onRefresh }: { updatedAt: number; fetching: boolean; onRefresh: () => void }) {
  return (
    <div className="flex items-center gap-3 text-xs text-gray-500 dark:text-gray-400">
      {updatedAt > 0 && <span>Updated {formatIstDateTime(new Date(updatedAt).toISOString())}</span>}
      <Button type="button" size="sm" variant="outline" className="!px-3 !py-2" disabled={fetching} onClick={onRefresh}>
        {fetching ? "Refreshing…" : "Refresh"}
      </Button>
    </div>
  );
}

/** Downloads a CSV with the bearer token. Disabled while a download runs (exports are rate-limited). */
export function ExportButton({
  report,
  range,
  groupBy,
  disabled,
}: {
  report: ReportKind;
  range: RevenueRange;
  groupBy?: GroupBy;
  disabled?: boolean;
}) {
  const download = useRevenueExport();
  // Set at once, so a very fast double click cannot start a second download.
  const inFlight = useRef(false);
  return (
    <Button
      type="button"
      size="sm"
      variant="outline"
      className="!px-3 !py-2.5"
      disabled={disabled || download.isPending}
      onClick={() => {
        if (inFlight.current) return;
        inFlight.current = true;
        download.mutate({ report, range, groupBy }, { onSettled: () => { inFlight.current = false; } });
      }}
    >
      {download.isPending ? "Downloading…" : "Download CSV"}
    </Button>
  );
}
