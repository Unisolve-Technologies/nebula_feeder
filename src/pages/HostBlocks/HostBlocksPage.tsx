import { useMemo, useState } from "react";
import { useNavigate } from "react-router";
import { useHostBlocks } from "@/api/hostBlocks/hooks";
import type { BlockFilters } from "@/api/hostBlocks/api";
import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import PageMeta from "@/components/common/PageMeta";
import { ToneBadge } from "@/components/directory/DirectoryBits";
import DateFilter from "@/components/filters/DateFilter";
import { SearchBox } from "@/components/filters/FilterBits";
import { LoadMore } from "@/components/payouts/PayoutBits";
import QueryStatus from "@/components/reference/QueryStatus";
import { cardShell, td, th } from "@/components/revenue/RevenueBits";
import Button from "@/components/ui/button/Button";
import { useInfiniteSentinel } from "@/hooks/useInfiniteSentinel";
import { useUrlFilters } from "@/hooks/useUrlFilters";
import { looksLikePhone, urlSafeQuery } from "@/lib/complaints";
import { filterErrorMessage, validateDays } from "@/lib/directory";
import { NO_BLOCKS_ACCESS, SEARCH_MIN, TABS, hostLabel, liftedText, parseTab, parseUuid, stateBadge, stateForTab } from "@/lib/hostBlocks";
import { formatIstDateTime } from "@/lib/ist";
import { cn } from "@/utils";

const searchQuery = (typed: string): string | undefined => (typed.trim().length >= SEARCH_MIN ? typed.trim() : undefined);

export default function HostBlocksPage() {
  const navigate = useNavigate();
  const { params, set, setMany } = useUrlFilters();
  const tab = parseTab(params.get("state"));
  const from = params.get("from") ?? undefined;
  const to = params.get("to") ?? undefined;
  const hostId = parseUuid(params.get("hostId"));
  const userId = parseUuid(params.get("userId"));

  // A search with digits might be a phone number, so it is never put in the address bar; it lives here instead.
  const [privateQ, setPrivateQ] = useState<string | undefined>();
  const q = privateQ ?? params.get("q") ?? undefined;

  const filters = useMemo<BlockFilters>(() => ({ state: stateForTab(tab), hostId, userId, q, from, to }), [tab, hostId, userId, q, from, to]);
  const blocks = useHostBlocks(filters);
  const sentinel = useInfiniteSentinel(blocks);
  const rows = blocks.data?.pages.flatMap((p) => p.items) ?? [];
  const dayError = validateDays(from, to);
  const filterError = dayError ?? filterErrorMessage(blocks.error);
  const filtered = Boolean(from || to || q || hostId || userId);

  // The chips name the host or user from the rows that came back, so nobody has to read a UUID.
  const hostName = rows.find((r) => r.host.id === hostId)?.host;
  const userName = rows.find((r) => r.user.id === userId)?.user;

  function applySearch(value: string | undefined) {
    if (value && looksLikePhone(value)) {
      setPrivateQ(value);
      set("q", undefined);
    } else {
      setPrivateQ(undefined);
      set("q", urlSafeQuery(value));
    }
  }

  const emptyMessage = tab === "active" && !filtered ? "No active blocks." : "Nothing matches these filters.";

  return (
    <>
      <PageMeta title="Host blocks | Nebula Admin" description="Users that hosts have blocked." />
      <PageBreadcrumb pageTitle="Host blocks" />
      <div className={cn(cardShell, "pb-4")}>
        <div role="tablist" aria-label="Block state" className="flex gap-1 border-b border-gray-200 px-5 pt-3 dark:border-gray-800">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={tab === t.id}
              onClick={() => set("state", t.id === "active" ? undefined : t.id)}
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
          <SearchBox
            id="blk-q"
            label="Search"
            placeholder="Host, blocked user or phone"
            applied={q}
            toQuery={searchQuery}
            onApply={applySearch}
            tooShort={`Type at least ${SEARCH_MIN} characters`}
          />
          <DateFilter id="blk-date" label="Blocked on" from={from} to={to} onChange={(r) => setMany({ from: r.from, to: r.to })} />
          {hostId && (
            <Button type="button" size="sm" variant="outline" className="!px-3 !py-2.5" onClick={() => set("hostId", undefined)}>
              Host: {hostName ? hostLabel(hostName) : "one host"} ×
            </Button>
          )}
          {userId && (
            <Button type="button" size="sm" variant="outline" className="!px-3 !py-2.5" onClick={() => set("userId", undefined)}>
              User: {userName ? (userName.name ?? userName.customerCode) : "one user"} ×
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
            isPending={blocks.isPending}
            isError={blocks.isError && !blocks.data}
            error={blocks.error}
            isEmpty={rows.length === 0}
            emptyMessage={emptyMessage}
            forbiddenMessage={NO_BLOCKS_ACCESS}
            onRetry={() => blocks.refetch()}
          >
            <div className={cn("max-w-full overflow-x-auto transition", blocks.isPlaceholderData && "opacity-60")} aria-busy={blocks.isFetching}>
              <table className="w-full min-w-[980px]">
                <caption className="sr-only">Host blocks, newest first</caption>
                <thead className="border-b border-gray-100 dark:border-white/5">
                  <tr>
                    <th scope="col" className={th}>Blocked on (IST)</th>
                    <th scope="col" className={th}>Host</th>
                    <th scope="col" className={th}>Blocked user</th>
                    <th scope="col" className={th}>State</th>
                    <th scope="col" className={th}>Lifted</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 dark:divide-white/5">
                  {rows.map((b) => (
                    <tr key={b.id} onClick={() => navigate(`/host-blocks/${b.id}`)} className="cursor-pointer hover:bg-gray-50 dark:hover:bg-white/3">
                      <td className={cn(td, "whitespace-nowrap")}>
                        <a
                          href={`/host-blocks/${b.id}`}
                          onClick={(e) => {
                            if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
                            e.preventDefault();
                            e.stopPropagation();
                            navigate(`/host-blocks/${b.id}`);
                          }}
                          className="font-medium text-brand-500 hover:text-brand-600 dark:text-brand-400"
                        >
                          {formatIstDateTime(b.createdAt)}
                        </a>
                      </td>
                      <td className={td}>
                        <div className="font-medium text-gray-800 dark:text-white/90">{hostLabel(b.host)}</div>
                        <div className="text-xs text-gray-500 dark:text-gray-400">{b.host.customerCode} · {b.host.phone}</div>
                      </td>
                      <td className={td}>
                        <div className="font-medium text-gray-800 dark:text-white/90">{b.user.name ?? "No name"}</div>
                        <div className="text-xs text-gray-500 dark:text-gray-400">{b.user.customerCode} · {b.user.phone}</div>
                      </td>
                      <td className={td}><ToneBadge spec={stateBadge(b.state)} /></td>
                      <td className={cn(td, "whitespace-nowrap")}>{b.removal ? liftedText(b.removal) : <span className="text-gray-400">—</span>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div ref={sentinel} className="flex justify-center px-5 pt-4">
              <LoadMore hasNextPage={blocks.hasNextPage} isFetchingNextPage={blocks.isFetchingNextPage} onClick={() => blocks.fetchNextPage()} />
            </div>
          </QueryStatus>
        )}
      </div>
    </>
  );
}
