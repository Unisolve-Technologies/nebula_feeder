import { useMemo } from "react";
import { Link, useNavigate } from "react-router";
import { useUsers } from "@/api/users/hooks";
import type { UserFilters } from "@/api/users/types";
import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import PageMeta from "@/components/common/PageMeta";
import { DeviceCell, ToneBadge } from "@/components/directory/DirectoryBits";
import DateFilter from "@/components/filters/DateFilter";
import { CheckboxFilter, SearchBox, SelectFilter, ToggleFilter } from "@/components/filters/FilterBits";
import { LoadMore } from "@/components/payouts/PayoutBits";
import QueryStatus from "@/components/reference/QueryStatus";
import { cardShell, td, th } from "@/components/revenue/RevenueBits";
import Badge from "@/components/ui/badge/Badge";
import { useCan } from "@/hooks/useCan";
import { useInfiniteSentinel } from "@/hooks/useInfiniteSentinel";
import { useUrlFilters } from "@/hooks/useUrlFilters";
import { filterErrorMessage, oneOf, parseBool, userQuery, userStatusBadge, validateDays } from "@/lib/directory";
import { formatRupees } from "@/lib/format";
import { blocksLink } from "@/lib/hostBlocks";
import { formatIstDateTime } from "@/lib/ist";
import { cn } from "@/utils";

const STATUSES = ["active", "blocked", "suspended"] as const;

export default function UsersPage() {
  const navigate = useNavigate();
  const canSeeBlocks = useCan()("blocks.view");
  const { params, set, setMany } = useUrlFilters();

  const q = params.get("q") ?? undefined;
  const status = oneOf(params.get("status"), STATUSES);
  const isHost = parseBool(params.get("isHost"));
  const includeDeleted = params.get("includeDeleted") === "true";
  const from = params.get("from") ?? undefined;
  const to = params.get("to") ?? undefined;

  const filters = useMemo<UserFilters>(
    () => ({ q, status, isHost, includeDeleted, from, to }),
    [q, status, isHost, includeDeleted, from, to],
  );
  const dayError = validateDays(from, to);
  const users = useUsers(filters);
  const sentinel = useInfiniteSentinel(users);
  const rows = users.data?.pages.flatMap((p) => p.items) ?? [];
  const serverFilterError = filterErrorMessage(users.error);
  const filterError = dayError ?? serverFilterError;

  return (
    <>
      <PageMeta title="Users | Nebula Admin" description="Every user account." />
      <PageBreadcrumb pageTitle="Users" />
      <div className={cn(cardShell, "pb-4")}>
        <div className="flex flex-wrap items-end gap-3 p-5">
          <SearchBox
            id="users-q"
            label="Search"
            placeholder="Customer code, phone or name"
            applied={q}
            toQuery={userQuery}
            onApply={(v) => set("q", v)}
            tooShort="Type at least 2 characters"
          />
          <SelectFilter
            id="users-status"
            label="Status"
            value={status}
            options={STATUSES.map((s) => ({ value: s, label: userStatusBadge(s).label }))}
            onChange={(v) => set("status", v)}
          />
          <ToggleFilter
            label="Account"
            value={isHost === undefined ? undefined : String(isHost)}
            options={[
              { value: "true", label: "Host" },
              { value: "false", label: "Not a host" },
            ]}
            onChange={(v) => set("isHost", v)}
          />
          <DateFilter id="users-date" label="Joined" from={from} to={to} onChange={(r) => setMany({ from: r.from, to: r.to })} />
          <CheckboxFilter label="Include deleted accounts" checked={includeDeleted} onChange={(c) => set("includeDeleted", c ? "true" : undefined)} />
        </div>
        {filterError && (
          <p role="alert" className="px-5 pb-3 text-sm text-error-600 dark:text-error-500">
            {filterError}
          </p>
        )}

        {filterError ? null : (
          <QueryStatus
            isPending={users.isPending}
            isError={users.isError && !users.data}
            error={users.error}
            isEmpty={rows.length === 0}
            emptyMessage="No users match"
            forbiddenMessage="You don’t have access to users"
            onRetry={() => users.refetch()}
          >
            <div className={cn("max-w-full overflow-x-auto transition", users.isPlaceholderData && "opacity-60")} aria-busy={users.isFetching}>
              <table className="w-full min-w-[1150px]">
                <caption className="sr-only">Users, newest account first</caption>
                <thead className="border-b border-gray-100 dark:border-white/5">
                  <tr>
                    <th scope="col" className={th}>Customer code</th>
                    <th scope="col" className={th}>Name</th>
                    <th scope="col" className={th}>Phone</th>
                    <th scope="col" className={th}>Status</th>
                    <th scope="col" className={th}>Host</th>
                    <th scope="col" className={th}>Device</th>
                    <th scope="col" className={th}>Last login (IST)</th>
                    <th scope="col" className={th}>Joined (IST)</th>
                    <th scope="col" className={th}>Wallet</th>
                    {canSeeBlocks && <th scope="col" className={th}><span className="sr-only">Host blocks</span></th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 dark:divide-white/5">
                  {rows.map((u) => {
                    // A host has a page; an ordinary user does not (yet), so those rows do not navigate.
                    const goTo = u.isHost && !u.isDeleted ? `/hosts/${u.id}` : null;
                    return (
                      <tr
                        key={u.id}
                        onClick={goTo ? () => navigate(goTo) : undefined}
                        className={cn(goTo && "cursor-pointer hover:bg-gray-50 dark:hover:bg-white/3", u.isDeleted && "bg-gray-50 opacity-60 dark:bg-white/3")}
                      >
                        <td className={cn(td, "whitespace-nowrap font-mono text-xs")}>{u.customerCode}</td>
                        <td className={td}>
                          {u.name ?? "—"}
                          {u.isDeleted && (
                            <span className="ms-2 inline-flex">
                              <Badge size="sm" color="dark">Deleted</Badge>
                            </span>
                          )}
                        </td>
                        <td className={cn(td, "whitespace-nowrap")}>{u.phone}</td>
                        <td className={td}><ToneBadge spec={userStatusBadge(u.status)} /></td>
                        <td className={td}>{u.isHost ? <Badge size="sm" color="purple">Host</Badge> : <span className="text-gray-400">—</span>}</td>
                        <td className={td}><DeviceCell deviceId={u.deviceId} deviceType={u.deviceType} /></td>
                        <td className={cn(td, "whitespace-nowrap")}>{u.lastLoginAt ? formatIstDateTime(u.lastLoginAt) : "Never"}</td>
                        <td className={cn(td, "whitespace-nowrap")}>{formatIstDateTime(u.joinedAt)}</td>
                        <td className={cn(td, "tabular-nums")}>{formatRupees(u.walletBalance)}</td>
                        {canSeeBlocks && (
                          <td className={cn(td, "whitespace-nowrap")}>
                            <Link to={blocksLink({ userId: u.id })} onClick={(e) => e.stopPropagation()} className="text-xs text-brand-500 hover:text-brand-600 dark:text-brand-400">
                              Blocked by hosts
                            </Link>
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <div ref={sentinel} className="flex justify-center px-5 pt-4">
              <LoadMore hasNextPage={users.hasNextPage} isFetchingNextPage={users.isFetchingNextPage} onClick={() => users.fetchNextPage()} />
            </div>
          </QueryStatus>
        )}
      </div>
    </>
  );
}
