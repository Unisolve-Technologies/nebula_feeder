import { Link, useSearchParams } from "react-router";
import { useHostList } from "@/api/hosts/hooks";
import type { HostStatus } from "@/api/hosts/types";
import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import PageMeta from "@/components/common/PageMeta";
import { HostStatusBadge, KycBadges, SuspendedBadge } from "@/components/hosts/HostBadges";
import QueryStatus from "@/components/reference/QueryStatus";
import ReferenceTable, { cellClass } from "@/components/reference/ReferenceTable";
import Button from "@/components/ui/button/Button";
import { TableCell, TableRow } from "@/components/ui/table";
import { describeError } from "@/lib/errors";
import { formatIST } from "@/lib/format";
import { cn } from "@/utils";

const TABS: { id: HostStatus; label: string }[] = [
  { id: "pending", label: "Pending" },
  { id: "approved", label: "Approved" },
  { id: "rejected", label: "Rejected" },
];

export default function HostList() {
  const [params, setParams] = useSearchParams();
  const requested = params.get("status");
  const status: HostStatus = TABS.some((t) => t.id === requested)
    ? (requested as HostStatus)
    : "pending";

  const list = useHostList(status);
  const hosts = list.data?.pages.flatMap((page) => page.items) ?? [];
  const showKyc = status === "approved";
  const headers = ["Nick name", "Name", "Phone", "Applied", ...(showKyc ? ["KYC", "Status"] : [])];

  return (
    <>
      <PageMeta title="Hosts | Nebula Admin" description="Review and manage hosts." />
      <PageBreadcrumb pageTitle="Hosts" />
      <div className="rounded-2xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-white/3">
        <div
          role="tablist"
          aria-label="Host status"
          className="flex gap-1 border-b border-gray-200 px-5 pt-3 dark:border-gray-800"
        >
          {TABS.map((t) => (
            <button
              key={t.id}
              role="tab"
              type="button"
              aria-selected={status === t.id}
              onClick={() => setParams(t.id === "pending" ? {} : { status: t.id }, { replace: true })}
              className={cn(
                "-mb-px border-b-2 px-4 py-2.5 text-sm font-medium transition-colors",
                status === t.id
                  ? "border-brand-500 text-brand-500 dark:border-brand-400 dark:text-brand-400"
                  : "border-transparent text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-300",
              )}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="py-3" role="tabpanel">
          <QueryStatus
            isPending={list.isPending}
            isError={list.isError}
            error={list.error}
            isEmpty={hosts.length === 0}
            emptyMessage={
              status === "pending" ? "No applications are waiting for review." : `No ${status} hosts.`
            }
            onRetry={() => list.refetch()}
          >
            <ReferenceTable headers={headers}>
              {hosts.map((host) => (
                <TableRow key={host.userId}>
                  <TableCell className={`${cellClass} font-medium`}>
                    <Link
                      to={`/hosts/${host.userId}`}
                      className="text-brand-500 hover:text-brand-600 dark:text-brand-400"
                    >
                      {host.nickName}
                    </Link>
                  </TableCell>
                  <TableCell className={cellClass}>
                    {host.firstName} {host.lastName}
                  </TableCell>
                  <TableCell className={cellClass}>{host.phone}</TableCell>
                  <TableCell className={cellClass}>{formatIST(host.appliedAt)}</TableCell>
                  {showKyc && (
                    <>
                      <TableCell className={cellClass}>
                        <KycBadges
                          isAadharApproved={host.isAadharApproved}
                          isPancardApproved={host.isPancardApproved}
                          isBankApproved={host.isBankApproved}
                        />
                      </TableCell>
                      <TableCell className={cellClass}>
                        {host.isSuspended ? <SuspendedBadge /> : <HostStatusBadge status={host.status} />}
                      </TableCell>
                    </>
                  )}
                </TableRow>
              ))}
            </ReferenceTable>

            <div className="flex flex-col items-center gap-2 px-5 pt-4">
              {list.isFetchNextPageError && (
                <p role="alert" className="text-sm text-error-600 dark:text-error-500">
                  {describeError(list.error, "Couldn't load more.").message}
                </p>
              )}
              {list.hasNextPage && (
                <Button
                  size="sm"
                  variant="outline"
                  disabled={list.isFetchingNextPage}
                  onClick={() => list.fetchNextPage()}
                >
                  {list.isFetchingNextPage ? "Loading…" : "Load more"}
                </Button>
              )}
            </div>
          </QueryStatus>
        </div>
      </div>
    </>
  );
}
