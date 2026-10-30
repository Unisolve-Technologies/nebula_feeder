import { Link } from "react-router";
import type { Bucket, PayoutStatus, PerformanceDay } from "@/api/payouts/types";
import Badge from "@/components/ui/badge/Badge";
import Button from "@/components/ui/button/Button";
import { InfoIcon } from "@/icons";
import { formatRupees } from "@/lib/format";
import { nonZeroBuckets } from "@/lib/payouts";
import { cn } from "@/utils";

/** Server money, shown as ₹1,234.50 and never recomputed. */
export function Money({ value, strong = false }: { value: number; strong?: boolean }) {
  return <span className={cn("tabular-nums", strong && "font-semibold text-gray-900 dark:text-white")}>{formatRupees(value)}</span>;
}

export function PayoutStatusBadge({ status }: { status: PayoutStatus }) {
  return status === "reversed" ? (
    <Badge size="sm" color="error">Reversed</Badge>
  ) : (
    <Badge size="sm" color="success">Paid</Badge>
  );
}

export function InfoTip({ text }: { text: string }) {
  return (
    <span tabIndex={0} title={text} aria-label={text} className="inline-flex cursor-help align-middle">
      <InfoIcon className="size-3.5 fill-current" aria-hidden />
    </span>
  );
}

/** A host name that opens that host's payout page. */
export function HostLink({ hostId, name, phone }: { hostId: string; name: string | null; phone: string | null }) {
  return (
    <div className="min-w-40">
      <Link
        to={`/payouts/hosts/${hostId}`}
        onClick={(e) => e.stopPropagation()}
        className="font-medium text-brand-500 hover:text-brand-600 dark:text-brand-400"
      >
        {name ?? "Unnamed host"}
      </Link>
      <div className="text-xs text-gray-500 dark:text-gray-400">{phone}</div>
    </div>
  );
}

/** Compact breakdown of one day's call buckets; buckets with nothing in them are left out. */
export function DayBuckets({ day }: { day: PerformanceDay }) {
  const buckets = nonZeroBuckets(day);
  if (buckets.length === 0) return <span className="text-gray-400">-</span>;
  return (
    <ul className="space-y-0.5 text-xs">
      {buckets.map((b) => (
        <li key={b.key} className="whitespace-nowrap">
          <span className="font-medium text-gray-700 dark:text-gray-300">{b.label}:</span>{" "}
          {b.minutes} min · {formatRupees(b.amount)} · {b.calls} {b.calls === 1 ? "call" : "calls"}
        </li>
      ))}
    </ul>
  );
}

/** One bucket as "12 min / ₹60.00 / 3 calls" (performance table cells). */
export function BucketCell({ bucket }: { bucket: Bucket }) {
  if (bucket.minutes === 0 && bucket.amount === 0 && bucket.calls === 0) return <span className="text-gray-400">-</span>;
  return (
    <span className="whitespace-nowrap text-xs">
      {bucket.minutes} min / {formatRupees(bucket.amount)} / {bucket.calls}
    </span>
  );
}

export function StatCard({ label, value, hint, loading, tone }: { label: string; value: string; hint?: string; loading?: boolean; tone?: "owed" }) {
  return (
    <div className="rounded-xl border border-gray-200 bg-white p-4 dark:border-gray-800 dark:bg-white/3">
      <div className="flex items-center gap-1.5 text-xs text-gray-500 dark:text-gray-400">
        {label}
        {hint && <InfoTip text={hint} />}
      </div>
      {loading ? (
        <div className="mt-2 h-7 w-24 animate-pulse rounded bg-gray-100 dark:bg-white/5" aria-hidden />
      ) : (
        <div className={cn("mt-1 text-xl font-semibold text-gray-800 dark:text-white/90", tone === "owed" && "text-brand-600 dark:text-brand-400")}>
          {value}
        </div>
      )}
    </div>
  );
}

/** Loads more rows by hand, as a fallback to the scroll sentinel. */
export function LoadMore({ hasNextPage, isFetchingNextPage, onClick }: { hasNextPage: boolean; isFetchingNextPage: boolean; onClick: () => void }) {
  if (!hasNextPage) return null;
  return (
    <Button type="button" size="sm" variant="outline" disabled={isFetchingNextPage} onClick={onClick}>
      {isFetchingNextPage ? "Loading…" : "Load more"}
    </Button>
  );
}
