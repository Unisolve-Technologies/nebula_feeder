import { useMemo } from "react";
import { useNavigate } from "react-router";
import { useHostDirectory } from "@/api/hostDirectory/hooks";
import type { DirectoryFilters, DirectoryHost, Presence } from "@/api/hostDirectory/types";
import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import PageMeta from "@/components/common/PageMeta";
import { ToneBadge } from "@/components/directory/DirectoryBits";
import { SearchBox, SelectFilter, ToggleFilter } from "@/components/filters/FilterBits";
import { LoadMore } from "@/components/payouts/PayoutBits";
import QueryStatus from "@/components/reference/QueryStatus";
import { RefreshBar, cardShell, td, th } from "@/components/revenue/RevenueBits";
import Badge from "@/components/ui/badge/Badge";
import { useInfiniteSentinel } from "@/hooks/useInfiniteSentinel";
import { useNow } from "@/hooks/useNow";
import { useUrlFilters } from "@/hooks/useUrlFilters";
import { agoText, hostQuery, oneOf, presenceBadge, truncateId } from "@/lib/directory";
import { cn } from "@/utils";

const PRESENCES = ["online", "offline", "busy"] as const;
const GENDERS = ["male", "female", "other"] as const;

function Avatar({ host }: { host: DirectoryHost }) {
  const label = host.nickName ?? host.name ?? "?";
  if (host.avatarUrl) {
    return <img src={host.avatarUrl} alt="" className="size-10 shrink-0 rounded-full object-cover" loading="lazy" />;
  }
  return (
    <span
      aria-hidden
      className="flex size-10 shrink-0 items-center justify-center rounded-full bg-brand-50 text-sm font-semibold text-brand-600 dark:bg-brand-500/15 dark:text-brand-400"
    >
      {label.trim().charAt(0).toUpperCase()}
    </span>
  );
}

export default function HostDirectoryPage() {
  const navigate = useNavigate();
  const now = useNow(1000);
  const { params, set } = useUrlFilters();

  const presence = oneOf(params.get("presence"), PRESENCES);
  const q = params.get("q") ?? undefined;
  const gender = oneOf(params.get("gender"), GENDERS);
  const language = params.get("language") ?? undefined;
  const suspended = params.get("suspended") === "true";

  const filters = useMemo<DirectoryFilters>(
    () => ({ presence, q, gender, language, suspended }),
    [presence, q, gender, language, suspended],
  );
  const directory = useHostDirectory(filters);
  const sentinel = useInfiniteSentinel(directory);
  const pages = directory.data?.pages ?? [];
  const rows = pages.flatMap((p) => p.items);
  // The counts ignore every filter but are returned with each page; the first page is the freshest.
  const counts = pages[0]?.counts;
  const autoRefreshPaused = pages.length > 1;

  const chips: { id: Presence | undefined; label: string; count: number | undefined }[] = [
    { id: undefined, label: "All", count: counts?.total },
    { id: "online", label: "Online", count: counts?.online },
    { id: "busy", label: "Busy", count: counts?.busy },
    { id: "offline", label: "Offline", count: counts?.offline },
  ];

  return (
    <>
      <PageMeta title="Host directory | Nebula Admin" description="Every approved host and whether they are online." />
      <PageBreadcrumb pageTitle="Host directory" />
      <div className={cn(cardShell, "pb-4")}>
        <div className="flex flex-wrap items-center gap-2 p-5 pb-0" role="group" aria-label="Filter by status">
          {chips.map((c) => (
            <button
              key={c.label}
              type="button"
              aria-pressed={presence === c.id}
              onClick={() => set("presence", c.id)}
              className={cn(
                "rounded-full border px-4 py-1.5 text-sm font-medium",
                presence === c.id
                  ? "border-brand-500 bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-400"
                  : "border-gray-300 text-gray-600 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-white/5",
              )}
            >
              {c.label}{" "}
              <span className="tabular-nums">{c.count === undefined ? "" : new Intl.NumberFormat("en-IN").format(c.count)}</span>
            </button>
          ))}
          <div className="ms-auto flex items-center gap-3">
            {autoRefreshPaused && (
              <span className="text-xs text-gray-500 dark:text-gray-400">Auto-refresh is paused while more rows are loaded</span>
            )}
            <RefreshBar updatedAt={directory.dataUpdatedAt} fetching={directory.isFetching && !directory.isFetchingNextPage} onRefresh={() => directory.refetch()} />
          </div>
        </div>

        <div className="flex flex-wrap items-end gap-3 p-5">
          <SearchBox
            id="dir-q"
            label="Search"
            placeholder="Nick name, name, code or phone"
            applied={q}
            toQuery={hostQuery}
            onApply={(v) => set("q", v)}
          />
          <SelectFilter
            id="dir-gender"
            label="Gender"
            value={gender}
            options={GENDERS.map((g) => ({ value: g, label: g[0].toUpperCase() + g.slice(1) }))}
            onChange={(v) => set("gender", v)}
          />
          <SearchBox
            id="dir-language"
            label="Language code"
            placeholder="e.g. hi"
            applied={language}
            toQuery={(t) => t.trim().toLowerCase() || undefined}
            onApply={(v) => set("language", v)}
          />
          <ToggleFilter
            label="Suspension"
            value={suspended ? "true" : undefined}
            options={[{ value: "true", label: "Suspended only" }]}
            onChange={(v) => set("suspended", v)}
          />
        </div>

        <QueryStatus
          isPending={directory.isPending}
          isError={directory.isError && !directory.data}
          error={directory.error}
          isEmpty={rows.length === 0}
          emptyMessage="No hosts match"
          forbiddenMessage="You don’t have access to the host directory"
          onRetry={() => directory.refetch()}
        >
          <div className={cn("max-w-full overflow-x-auto transition", directory.isPlaceholderData && "opacity-60")} aria-busy={directory.isFetching}>
            <table className="w-full min-w-[1000px]">
              <caption className="sr-only">Approved hosts, newest first</caption>
              <thead className="border-b border-gray-100 dark:border-white/5">
                <tr>
                  <th scope="col" className={th}>Host</th>
                  <th scope="col" className={th}>Phone</th>
                  <th scope="col" className={th}>Languages</th>
                  <th scope="col" className={th}>Status</th>
                  <th scope="col" className={th}>Last seen</th>
                  <th scope="col" className={th}>Account</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-white/5">
                {rows.map((h) => (
                  <tr key={h.userId} onClick={() => navigate(`/hosts/${h.userId}`)} className="cursor-pointer hover:bg-gray-50 dark:hover:bg-white/3">
                    <td className={td}>
                      <div className="flex items-center gap-3">
                        <Avatar host={h} />
                        <div>
                          <div className="font-medium text-gray-800 dark:text-white/90">{h.nickName ?? h.name ?? "Unnamed host"}</div>
                          {h.nickName && h.name && <div className="text-xs text-gray-500 dark:text-gray-400">{h.name}</div>}
                        </div>
                      </div>
                    </td>
                    <td className={cn(td, "whitespace-nowrap")}>{h.phone}</td>
                    <td className={td}>{h.languages.length ? h.languages.join(", ") : "—"}</td>
                    <td className={td}>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <ToneBadge spec={presenceBadge(h.presence)} title={h.presence === "busy" && h.currentCallId ? `In call ${truncateId(h.currentCallId, 8)}` : undefined} />
                        {h.isSuspended && <Badge size="sm" color="error">Suspended</Badge>}
                      </div>
                    </td>
                    <td className={cn(td, "whitespace-nowrap tabular-nums")}>{h.presence === "online" ? agoText(h.lastSeenAt, now) : ""}</td>
                    <td className={cn(td, "capitalize")}>{h.accountStatus}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div ref={sentinel} className="flex justify-center px-5 pt-4">
            <LoadMore hasNextPage={directory.hasNextPage} isFetchingNextPage={directory.isFetchingNextPage} onClick={() => directory.fetchNextPage()} />
          </div>
        </QueryStatus>
      </div>
    </>
  );
}
