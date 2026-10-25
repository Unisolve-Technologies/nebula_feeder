import { useEffect, useRef, useState } from "react";
import { usePlanClaims } from "@/api/plans/hooks";
import Input from "@/components/form/input/InputField";
import QueryStatus from "@/components/reference/QueryStatus";
import ReferenceTable, { cellClass } from "@/components/reference/ReferenceTable";
import Button from "@/components/ui/button/Button";
import { TableCell, TableRow } from "@/components/ui/table";
import { describeError } from "@/lib/errors";
import { formatPlanRupees } from "@/lib/format";
import { formatIstDateTime } from "@/lib/ist";

/** Copy to the clipboard. Falls back quietly when the browser refuses. */
async function copy(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

/**
 * Who paid for this plan. The search box and the copied ids stay in the page's
 * memory only: nothing about buyers goes into the URL, storage or logs.
 */
export default function ClaimsTab({ planId }: { planId: string }) {
  const claims = usePlanClaims(planId);
  const [search, setSearch] = useState("");
  const [notice, setNotice] = useState<string | null>(null);

  // Infinite scroll: fetch the next page when the sentinel at the end becomes visible.
  const sentinel = useRef<HTMLDivElement>(null);
  const { hasNextPage, isFetchingNextPage, fetchNextPage } = claims;
  useEffect(() => {
    const el = sentinel.current;
    if (!el || !hasNextPage) return;
    const observer = new IntersectionObserver((entries) => {
      if (entries[0].isIntersecting && !isFetchingNextPage) void fetchNextPage();
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [hasNextPage, isFetchingNextPage, fetchNextPage]);

  const rows = claims.data?.pages.flatMap((p) => p.items) ?? [];
  const q = search.trim().toLowerCase();
  const shown = q
    ? rows.filter((c) =>
        [c.userName ?? "", c.customerCode, c.phone, c.userId].some((v) => v.toLowerCase().includes(q)),
      )
    : rows;

  const say = (message: string) => {
    setNotice(message);
    setTimeout(() => setNotice(null), 2500);
  };

  return (
    <div>
      <div className="flex flex-wrap items-center gap-3 px-5 pb-3">
        <div className="min-w-48 flex-1">
          <Input
            type="search"
            aria-label="Search the loaded buyers"
            placeholder="Search name, code, phone or user id"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <Button
          size="sm"
          variant="outline"
          disabled={shown.length === 0}
          onClick={async () =>
            say(
              (await copy([...new Set(shown.map((c) => c.userId))].join("\n")))
                ? `Copied ${new Set(shown.map((c) => c.userId)).size} user ids`
                : "Could not copy",
            )
          }
        >
          Copy user ids
        </Button>
        <span role="status" className="min-w-28 text-xs text-gray-500 dark:text-gray-400">
          {notice}
        </span>
      </div>

      <QueryStatus
        isPending={claims.isPending}
        isError={claims.isError}
        error={claims.error}
        isEmpty={rows.length === 0}
        emptyMessage="Nobody has bought this plan yet"
        onRetry={() => claims.refetch()}
      >
        {shown.length === 0 ? (
          <p className="py-8 text-center text-sm text-gray-500 dark:text-gray-400">
            No loaded buyer matches your search.{claims.hasNextPage ? " Load more to search further." : ""}
          </p>
        ) : (
          <ReferenceTable headers={["User", "Customer code", "Phone", "User id", "Paid", "Credit", "Date (IST)"]}>
            {shown.map((c) => (
              <TableRow key={c.claimId}>
                <TableCell className={`${cellClass} font-medium`}>{c.userName ?? "—"}</TableCell>
                <TableCell className={cellClass}>{c.customerCode}</TableCell>
                <TableCell className={cellClass}>{c.phone}</TableCell>
                <TableCell className={cellClass}>
                  <span className="inline-flex items-center gap-2">
                    <code className="text-xs">{c.userId.slice(0, 8)}…</code>
                    <button
                      type="button"
                      className="text-xs text-brand-500 hover:text-brand-600 dark:text-brand-400"
                      aria-label={`Copy user id of ${c.userName ?? c.customerCode}`}
                      onClick={async () => say((await copy(c.userId)) ? "Copied user id" : "Could not copy")}
                    >
                      Copy
                    </button>
                  </span>
                </TableCell>
                <TableCell className={cellClass}>{formatPlanRupees(c.amountPaid)}</TableCell>
                <TableCell className={cellClass}>{formatPlanRupees(c.creditAmount)}</TableCell>
                <TableCell className={cellClass}>{formatIstDateTime(c.claimedAt)}</TableCell>
              </TableRow>
            ))}
          </ReferenceTable>
        )}
        <div ref={sentinel} className="flex flex-col items-center gap-2 px-5 pt-4">
          {claims.isFetchNextPageError && (
            <p role="alert" className="text-sm text-error-600 dark:text-error-500">
              {describeError(claims.error, "Couldn't load more.").message}
            </p>
          )}
          {claims.hasNextPage && (
            <Button size="sm" variant="outline" disabled={claims.isFetchingNextPage} onClick={() => claims.fetchNextPage()}>
              {claims.isFetchingNextPage ? "Loading…" : "Load more"}
            </Button>
          )}
        </div>
      </QueryStatus>
    </div>
  );
}
