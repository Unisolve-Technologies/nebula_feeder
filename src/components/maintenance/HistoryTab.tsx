import { useMaintenanceHistory } from "@/api/maintenance/hooks";
import { SelectFilter } from "@/components/filters/FilterBits";
import { LoadMore } from "@/components/payouts/PayoutBits";
import QueryStatus from "@/components/reference/QueryStatus";
import { RefreshBar } from "@/components/revenue/RevenueBits";
import { useInfiniteSentinel } from "@/hooks/useInfiniteSentinel";
import { truncateId } from "@/lib/directory";
import { formatIstDateTime } from "@/lib/ist";
import { NO_MAINTENANCE_ACCESS, SCOPES, SCOPE_INFO, parseScope, windowText } from "@/lib/maintenance";
import { cn } from "@/utils";

const ACTION_TEXT = { enabled: "Switched on", disabled: "Switched off", updated: "Updated" } as const;
const ACTION_DOT = { enabled: "bg-error-500", disabled: "bg-success-500", updated: "bg-brand-500" } as const;

interface HistoryTabProps {
  scopeParam: string | null;
  onScope: (scope: string | undefined) => void;
}

/** A timeline of every change, newest first. */
export default function HistoryTab({ scopeParam, onScope }: HistoryTabProps) {
  const scope = parseScope(scopeParam);
  const history = useMaintenanceHistory(scope);
  const sentinel = useInfiniteSentinel(history);
  const rows = history.data?.pages.flatMap((p) => p.items) ?? [];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <SelectFilter
          id="mt-history-scope"
          label="Scope"
          allLabel="All scopes"
          value={scope}
          options={SCOPES.map((s) => ({ value: s, label: SCOPE_INFO[s].name }))}
          onChange={onScope}
        />
        <RefreshBar updatedAt={history.dataUpdatedAt} fetching={history.isFetching && !history.isFetchingNextPage} onRefresh={() => history.refetch()} />
      </div>

      <div className="rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/3">
        <QueryStatus
          isPending={history.isPending}
          isError={history.isError && !history.data}
          error={history.error}
          isEmpty={rows.length === 0}
          emptyMessage="No changes yet"
          forbiddenMessage={NO_MAINTENANCE_ACCESS}
          onRetry={() => history.refetch()}
        >
          <ol className={cn("space-y-5 transition", history.isPlaceholderData && "opacity-60")} aria-busy={history.isFetching}>
            {rows.map((h) => {
              const window = windowText(h.startsAt, h.endsAt);
              return (
                <li key={h.id} className="relative ps-6">
                  <span aria-hidden className={cn("absolute start-0 top-1.5 size-2.5 rounded-full", ACTION_DOT[h.action])} />
                  <p className="text-sm font-medium text-gray-800 dark:text-white/90">
                    {formatIstDateTime(h.at)} · {SCOPE_INFO[h.scope].name} · {ACTION_TEXT[h.action]}
                  </p>
                  {h.title && <p className="text-sm text-gray-700 dark:text-gray-300">{h.title}</p>}
                  {h.message && <p className="text-sm whitespace-pre-line text-gray-600 dark:text-gray-400">{h.message}</p>}
                  {window && <p className="text-xs text-gray-500 dark:text-gray-400">{window}</p>}
                  <p className="text-xs text-gray-400 dark:text-gray-500" title={h.adminId}>
                    By admin {truncateId(h.adminId, 8)}
                  </p>
                </li>
              );
            })}
          </ol>
          <div ref={sentinel} className="flex justify-center pt-4">
            <LoadMore hasNextPage={history.hasNextPage} isFetchingNextPage={history.isFetchingNextPage} onClick={() => history.fetchNextPage()} />
          </div>
        </QueryStatus>
      </div>
    </div>
  );
}
