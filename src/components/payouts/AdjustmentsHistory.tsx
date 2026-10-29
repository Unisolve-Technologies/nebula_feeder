import { useAdjustments } from "@/api/payouts/hooks";
import QueryStatus from "@/components/reference/QueryStatus";
import ReferenceTable, { cellClass } from "@/components/reference/ReferenceTable";
import Badge from "@/components/ui/badge/Badge";
import { TableCell, TableRow } from "@/components/ui/table";
import { useInfiniteSentinel } from "@/hooks/useInfiniteSentinel";
import { formatIstDateTime } from "@/lib/ist";
import { NO_PAYOUT_ACCESS } from "@/lib/payouts";
import { LoadMore, Money } from "./PayoutBits";

/** Manual credits and debits for one host, newest first. */
export default function AdjustmentsHistory({ hostId }: { hostId: string }) {
  const list = useAdjustments(hostId);
  const sentinel = useInfiniteSentinel(list);
  const rows = list.data?.pages.flatMap((p) => p.items) ?? [];

  return (
    <QueryStatus
      isPending={list.isPending}
      isError={list.isError && !list.data}
      error={list.error}
      isEmpty={rows.length === 0}
      emptyMessage="No manual credits or debits yet"
      forbiddenMessage={NO_PAYOUT_ACCESS}
      onRetry={() => list.refetch()}
    >
      <ReferenceTable headers={["When (IST)", "Type", "Amount", "Reason", "Balance after"]}>
        {rows.map((a) => (
          <TableRow key={a.id}>
            <TableCell className={cellClass}>
              <span title={a.adminId ? `Admin ${a.adminId}` : undefined}>{formatIstDateTime(a.createdAt)}</span>
            </TableCell>
            <TableCell className={cellClass}>
              <Badge size="sm" color={a.kind === "credit" ? "success" : "error"}>
                {a.kind === "credit" ? "Credit" : "Debit"}
              </Badge>
            </TableCell>
            <TableCell className={cellClass}><Money value={a.amount} strong /></TableCell>
            <TableCell className={cellClass}>{a.reason}</TableCell>
            <TableCell className={cellClass}><Money value={a.balanceAfter} /></TableCell>
          </TableRow>
        ))}
      </ReferenceTable>
      <div ref={sentinel} className="flex justify-center px-5 pt-4">
        <LoadMore hasNextPage={list.hasNextPage} isFetchingNextPage={list.isFetchingNextPage} onClick={() => list.fetchNextPage()} />
      </div>
    </QueryStatus>
  );
}
