import type { CallRow } from "@/api/calls/types";
import { billedLabel, formatDuration, isLiveStatus } from "@/lib/calls";
import { formatRupees } from "@/lib/format";
import { formatIstDateTime } from "@/lib/ist";
import { cn } from "@/utils";
import { CallTypeLabel, EndedByChip, LiveDot, NetworkIssueBadge, StatusChip } from "./CallChips";

const th =
  "px-4 py-3 text-start text-theme-xs font-medium whitespace-nowrap text-gray-500 dark:text-gray-400";
const td = "px-4 py-3 align-top text-theme-sm text-gray-700 dark:text-gray-300";
const dash = <span className="text-gray-400">-</span>;
const money = (v: number | null) => (v === null ? dash : formatRupees(v));

/** A person: primary line, then smaller code and phone. */
function Person({ primary, secondary, code, phone }: { primary: string; secondary?: string | null; code: string; phone: string }) {
  return (
    <div className="min-w-40">
      <div className="font-medium text-gray-800 dark:text-white/90">{primary}</div>
      {secondary && <div className="text-xs text-gray-600 dark:text-gray-400">{secondary}</div>}
      <div className="text-xs text-gray-500 dark:text-gray-400">
        {code} · {phone}
      </div>
    </div>
  );
}

interface CallsTableProps {
  calls: CallRow[];
  onOpen: (id: string) => void;
}

export default function CallsTable({ calls, onOpen }: CallsTableProps) {
  return (
    <div className="custom-scrollbar max-w-full overflow-x-auto">
      <table className="w-full min-w-[1400px]">
        <caption className="sr-only">Call history</caption>
        <thead className="border-b border-gray-100 dark:border-white/5">
          <tr>
            <th scope="col" className={cn(th, "min-w-44")}>Date &amp; time</th>
            <th scope="col" className={cn(th, "min-w-44")}>From (caller)</th>
            <th scope="col" className={cn(th, "min-w-44")}>To (host)</th>
            <th scope="col" className={th}>Type</th>
            <th scope="col" className={th}>Start time</th>
            <th scope="col" className={th}>End time</th>
            <th scope="col" className={th}>Duration</th>
            <th scope="col" className={th}>User paid</th>
            <th scope="col" className={th}>Host earned</th>
            <th scope="col" className={th}>Admin profit</th>
            <th scope="col" className={cn(th, "min-w-56")}>How it ended</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100 dark:divide-white/5">
          {calls.map((c) => {
            const live = isLiveStatus(c.status);
            return (
              <tr
                key={c.id}
                onClick={() => onOpen(c.id)}
                className="cursor-pointer hover:bg-gray-50 dark:hover:bg-white/3"
              >
                <td className={cn(td, "whitespace-nowrap")}>
                  <button
                    type="button"
                    className="text-start font-medium text-brand-500 hover:text-brand-600 dark:text-brand-400"
                    aria-label={`Open call from ${formatIstDateTime(c.requestedAt)}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      onOpen(c.id);
                    }}
                  >
                    {formatIstDateTime(c.requestedAt)}
                  </button>
                </td>
                <td className={td}>
                  <Person primary={c.caller.name ?? "—"} code={c.caller.customerCode} phone={c.caller.phone} />
                </td>
                <td className={td}>
                  <Person
                    primary={c.host.nickName ?? c.host.name ?? "—"}
                    secondary={c.host.nickName ? c.host.name : null}
                    code={c.host.customerCode}
                    phone={c.host.phone}
                  />
                </td>
                <td className={cn(td, "whitespace-nowrap")}>
                  <CallTypeLabel type={c.callType} period={c.pricingPeriod} />
                </td>
                <td className={cn(td, "whitespace-nowrap")}>{c.startedAt ? formatIstDateTime(c.startedAt) : dash}</td>
                <td className={cn(td, "whitespace-nowrap")}>
                  {live ? <LiveDot label="In progress" /> : c.endedAt ? formatIstDateTime(c.endedAt) : dash}
                </td>
                <td className={cn(td, "whitespace-nowrap")}>
                  {c.durationSeconds === null ? (
                    dash
                  ) : (
                    <>
                      <span className="tabular-nums">{formatDuration(c.durationSeconds)}</span>{" "}
                      <span className="text-xs text-gray-500 dark:text-gray-400">{billedLabel(c.billedMinutes)}</span>
                    </>
                  )}
                </td>
                <td className={cn(td, "whitespace-nowrap font-medium tabular-nums text-gray-800 dark:text-white/90")}>{money(c.userPaid)}</td>
                <td className={cn(td, "whitespace-nowrap font-medium tabular-nums text-gray-800 dark:text-white/90")}>{money(c.hostEarned)}</td>
                <td className={cn(td, "whitespace-nowrap font-medium tabular-nums text-gray-800 dark:text-white/90")}>{money(c.adminProfit)}</td>
                <td className={td}>
                  <div className="flex min-w-56 flex-col items-start gap-1.5">
                    <div className="flex flex-wrap gap-1.5">
                      <StatusChip status={c.status} />
                      <EndedByChip endedBy={c.endedBy} />
                      {c.networkIssue && <NetworkIssueBadge />}
                    </div>
                    <span className="text-xs text-gray-600 dark:text-gray-400">{c.endReasonLabel ?? (live ? "" : "-")}</span>
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
