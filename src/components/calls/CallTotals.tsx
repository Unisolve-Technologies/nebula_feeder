import { useCallsSummary } from "@/api/calls/hooks";
import { InfoIcon } from "@/icons";
import type { CallFilters } from "@/lib/calls";
import { describeError } from "@/lib/errors";
import { formatRupees } from "@/lib/format";

const number = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 });

function Card({ label, value, hint, loading }: { label: string; value: string; hint?: string; loading: boolean }) {
  return (
    <div className="rounded-xl border border-gray-200 bg-white p-4 dark:border-gray-800 dark:bg-white/3">
      <div className="flex items-center gap-1.5 text-xs text-gray-500 dark:text-gray-400">
        {label}
        {hint && (
          <span tabIndex={0} title={hint} aria-label={hint} className="inline-flex cursor-help">
            <InfoIcon className="size-3.5 fill-current" aria-hidden />
          </span>
        )}
      </div>
      {loading ? (
        <div className="mt-2 h-7 w-24 animate-pulse rounded bg-gray-100 dark:bg-white/5" aria-hidden />
      ) : (
        <div className="mt-1 text-xl font-semibold text-gray-800 dark:text-white/90">{value}</div>
      )}
    </div>
  );
}

/** Totals for the same filters as the table, covering every match, not just the loaded page. */
export default function CallTotals({ filters }: { filters: CallFilters }) {
  const summary = useCallsSummary(filters);
  const s = summary.data;
  const loading = summary.isPending;

  if (summary.isError && !s) {
    return (
      <p role="alert" className="px-5 pb-4 text-sm text-error-600 dark:text-error-500">
        {describeError(summary.error, "Couldn't load the totals.").message}{" "}
        <button type="button" className="underline" onClick={() => summary.refetch()}>
          Try again
        </button>
      </p>
    );
  }

  return (
    <div
      className="grid gap-3 px-5 pb-4 sm:grid-cols-2 xl:grid-cols-6"
      aria-busy={summary.isFetching}
      aria-label="Totals for the current filters"
    >
      <Card loading={loading} label="Total calls" value={s ? number.format(s.totalCalls) : ""} />
      <Card loading={loading} label="Answered calls" value={s ? number.format(s.answeredCalls) : ""} />
      <Card loading={loading} label="Talk minutes" value={s ? number.format(s.talkMinutes) : ""} />
      <Card loading={loading} label="Users paid" value={s ? formatRupees(s.userPaid) : ""} />
      <Card loading={loading} label="Hosts earned" value={s ? formatRupees(s.hostEarned) : ""} />
      <Card
        loading={loading}
        label="Admin profit"
        hint="What users paid minus what hosts earned"
        value={s ? formatRupees(s.adminProfit) : ""}
      />
    </div>
  );
}
