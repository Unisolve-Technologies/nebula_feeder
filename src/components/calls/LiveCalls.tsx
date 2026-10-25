import { useEffect, useState } from "react";
import { useCalls } from "@/api/calls/hooks";
import QueryStatus from "@/components/reference/QueryStatus";
import ReferenceTable, { cellClass } from "@/components/reference/ReferenceTable";
import Button from "@/components/ui/button/Button";
import { TableCell, TableRow } from "@/components/ui/table";
import { useCan } from "@/hooks/useCan";
import { formatDuration } from "@/lib/calls";
import { formatIstDateTime, parseIst } from "@/lib/ist";
import { CallTypeLabel, LiveDot } from "./CallChips";
import ForceEndDialog from "./ForceEndDialog";

const LIVE_FILTERS = { status: "ongoing" } as const;

/** Re-renders every second so elapsed-time counters tick. */
function useNow(intervalMs = 1000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(timer);
  }, [intervalMs]);
  return now;
}

interface LiveCallsProps {
  onOpen: (id: string) => void;
}

/** Calls on right now, refreshed every 10 seconds, with a ticking elapsed time and a quick End. */
export default function LiveCalls({ onOpen }: LiveCallsProps) {
  const can = useCan();
  const now = useNow();
  const live = useCalls(LIVE_FILTERS, { refetchInterval: 10_000 });
  const [ending, setEnding] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const calls = live.data?.pages.flatMap((p) => p.items) ?? [];

  return (
    <div>
      <div className="flex items-center justify-between px-5 pb-3">
        <LiveDot label="Updates every 10 seconds" />
        {notice && (
          <span role="status" className="text-sm text-blue-light-600 dark:text-blue-light-500">
            {notice}
          </span>
        )}
      </div>
      <QueryStatus
        isPending={live.isPending}
        isError={live.isError}
        error={live.error}
        isEmpty={calls.length === 0}
        emptyMessage="No calls are live right now"
        onRetry={() => live.refetch()}
      >
        <ReferenceTable headers={["From (caller)", "To (host)", "Type", "Started (IST)", "Elapsed", "Actions"]}>
          {calls.map((c) => (
            <TableRow key={c.id}>
              <TableCell className={cellClass}>
                {c.caller.name ?? "—"}
                <div className="text-xs text-gray-500">{c.caller.customerCode}</div>
              </TableCell>
              <TableCell className={cellClass}>
                {c.host.nickName ?? c.host.name ?? "—"}
                <div className="text-xs text-gray-500">{c.host.customerCode}</div>
              </TableCell>
              <TableCell className={cellClass}>
                <CallTypeLabel type={c.callType} period={c.pricingPeriod} />
              </TableCell>
              <TableCell className={cellClass}>{c.startedAt ? formatIstDateTime(c.startedAt) : "-"}</TableCell>
              <TableCell className={`${cellClass} tabular-nums`}>
                {c.startedAt ? formatDuration(Math.max(0, (now - parseIst(c.startedAt)) / 1000)) : "-"}
              </TableCell>
              <TableCell className={cellClass}>
                <div className="flex gap-2">
                  <Button type="button" size="sm" variant="outline" className="!px-3 !py-1.5" onClick={() => onOpen(c.id)}>
                    Details
                  </Button>
                  {can("calls.manage") && (
                    <Button type="button" size="sm" className="!bg-error-500 !px-3 !py-1.5 hover:!bg-error-600" onClick={() => setEnding(c.id)}>
                      End call
                    </Button>
                  )}
                </div>
              </TableCell>
            </TableRow>
          ))}
        </ReferenceTable>
      </QueryStatus>
      {ending && (
        <ForceEndDialog
          callId={ending}
          onClose={() => setEnding(null)}
          onAlreadyOver={() => setNotice("That call just ended.")}
        />
      )}
    </div>
  );
}
