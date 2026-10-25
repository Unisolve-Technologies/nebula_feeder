import { useState } from "react";
import { useCall } from "@/api/calls/hooks";
import type { CallDetail } from "@/api/calls/types";
import Drawer from "@/components/common/Drawer";
import QueryStatus from "@/components/reference/QueryStatus";
import Button from "@/components/ui/button/Button";
import { useCan } from "@/hooks/useCan";
import {

  formatDuration,
  isErrorEvent,
  isLiveStatus,
  isTerminalStatus,
  leaveCodeLabel,
  sortTimeline,
  timelineSourceTone,
  timelineTitle,
} from "@/lib/calls";
import { formatRupees } from "@/lib/format";
import { formatIstDateTime, formatIstDateTimeSeconds } from "@/lib/ist";
import { ApiError } from "@/lib/http";
import { cn } from "@/utils";
import { CallTypeLabel, EndedByChip, LiveDot, NetworkIssueBadge, StatusChip, ToneBadge } from "./CallChips";
import ForceEndDialog from "./ForceEndDialog";

const dash = "-";
const money = (v: number | null) => (v === null ? dash : formatRupees(v));
const time = (v: string | null) => (v ? formatIstDateTime(v) : dash);

function Box({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-xl border border-gray-200 p-4 dark:border-gray-800">
      <h3 className="mb-2 text-sm font-semibold text-gray-800 dark:text-white/90">{title}</h3>
      <dl className="grid gap-x-6 gap-y-2 sm:grid-cols-2">{children}</dl>
    </section>
  );
}

function Item({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-xs text-gray-500 dark:text-gray-400">{label}</dt>
      <dd className="text-sm text-gray-800 dark:text-white/90">{children}</dd>
    </div>
  );
}

function Timeline({ events }: { events: CallDetail["timeline"] }) {
  if (events.length === 0) return <p className="text-sm text-gray-500">Nothing was recorded for this call.</p>;
  return (
    <ol className="space-y-3">
      {sortTimeline(events).map((event, i) => {
        const error = isErrorEvent(event.type);
        const hasPayload = event.payload !== null && event.payload !== undefined;
        return (
          <li
            key={`${event.at}-${i}`}
            className={cn(
              "rounded-lg border p-3",
              error
                ? "border-error-300 bg-error-50 dark:border-error-500/40 dark:bg-error-500/10"
                : "border-gray-200 dark:border-gray-800",
            )}
          >
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs text-gray-500 dark:text-gray-400">{formatIstDateTimeSeconds(event.at)}</span>
              <ToneBadge tone={timelineSourceTone(event.source)}>{event.source}</ToneBadge>
              <span className={cn("text-sm font-medium", error ? "text-error-600 dark:text-error-500" : "text-gray-800 dark:text-white/90")}>
                {timelineTitle(event.type)}
              </span>
              <code className="text-xs text-gray-400">{event.type}</code>
            </div>
            {hasPayload && (
              <details className="mt-2">
                <summary className="cursor-pointer text-xs text-brand-500 dark:text-brand-400">Details</summary>
                <pre className="mt-1 max-h-60 overflow-auto rounded bg-gray-50 p-2 text-xs text-gray-700 dark:bg-white/5 dark:text-gray-300">
                  {JSON.stringify(event.payload, null, 2)}
                </pre>
              </details>
            )}
          </li>
        );
      })}
    </ol>
  );
}

function CallBody({ call }: { call: CallDetail }) {
  const can = useCan();
  const [ending, setEnding] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const live = isLiveStatus(call.status);
  const hasAgoraError = call.timeline.some((e) => isErrorEvent(e.type));
  const adminShare = Math.round((call.ratePerMin - call.hostRatePerMin) * 100) / 100;

  const copyChannel = async () => {
    try {
      await navigator.clipboard.writeText(call.channel);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <>
      {hasAgoraError && (
        <p role="alert" className="rounded-lg bg-error-50 px-4 py-3 text-sm font-medium text-error-600 dark:bg-error-500/15 dark:text-error-500">
          Agora reported a problem during this call
        </p>
      )}
      {notice && (
        <p role="status" className="rounded-lg bg-blue-light-50 px-4 py-3 text-sm text-blue-light-600 dark:bg-blue-light-500/15 dark:text-blue-light-500">
          {notice}
        </p>
      )}

      <header className="space-y-2">
        <p className="text-base font-semibold text-gray-800 dark:text-white/90">
          {call.caller.name ?? call.caller.customerCode} → {call.host.nickName ?? call.host.name ?? call.host.customerCode}
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <CallTypeLabel type={call.callType} period={call.pricingPeriod} />
          <StatusChip status={call.status} />
          <EndedByChip endedBy={call.endedBy} />
          {call.networkIssue && <NetworkIssueBadge />}
          {live && <LiveDot label="Live, updating every 5 seconds" />}
        </div>
        <p className="text-sm text-gray-700 dark:text-gray-300">{call.endReasonLabel ?? (live ? "Still in progress" : dash)}</p>
        {live && can("calls.manage") && (
          <Button size="sm" className="!bg-error-500 hover:!bg-error-600" onClick={() => setEnding(true)}>
            End call
          </Button>
        )}
      </header>

      <Box title="Money (rupees)">
        <Item label="Rate per minute (caller pays)">{formatRupees(call.ratePerMin)}</Item>
        <Item label="Host rate per minute">{formatRupees(call.hostRatePerMin)}</Item>
        <Item label="Admin share per minute">{formatRupees(adminShare)}</Item>
        <Item label="Billed">
          {call.billedMinutes === null ? dash : `${call.billedMinutes} min`}
          {call.durationSeconds !== null && (
            <span className="ms-2 text-xs text-gray-500">talk time {formatDuration(call.durationSeconds)}</span>
          )}
        </Item>
        <Item label="User paid">{money(call.userPaid)}</Item>
        <Item label="Host earned">{money(call.hostEarned)}</Item>
        <Item label="Admin profit">{money(call.adminProfit)}</Item>
      </Box>

      <Box title="Times (Indian time)">
        <Item label="Requested">{time(call.requestedAt)}</Item>
        <Item label="Accepted">{time(call.acceptedAt)}</Item>
        <Item label="Started (billing)">{time(call.startedAt)}</Item>
        <Item label="Ended">{live ? <LiveDot label="In progress" /> : time(call.endedAt)}</Item>
        <Item label="Caller joined (Agora)">{time(call.callerJoinedAt)}</Item>
        <Item label="Host joined (Agora)">{time(call.hostJoinedAt)}</Item>
        <Item label="Caller left (Agora)">{time(call.callerLeftAt)}</Item>
        <Item label="Host left (Agora)">{time(call.hostLeftAt)}</Item>
        <Item label="Longest it could run on the caller's balance">{formatDuration(call.maxBillableSeconds)}</Item>
      </Box>

      <Box title="Why it ended">
        <Item label="Reason">{call.endReasonLabel ?? dash}</Item>
        <Item label="Ended by">{call.endedBy ?? dash}</Item>
        <Item label="Caller left (Agora code)">
          {call.callerLeaveCode ?? dash} <span className="text-xs text-gray-500">{leaveCodeLabel(call.callerLeaveCode)}</span>
        </Item>
        <Item label="Host left (Agora code)">
          {call.hostLeaveCode ?? dash} <span className="text-xs text-gray-500">{leaveCodeLabel(call.hostLeaveCode)}</span>
        </Item>
        <div className="sm:col-span-2">
          <dt className="text-xs text-gray-500 dark:text-gray-400">Agora channel</dt>
          <dd className="flex items-center gap-2 text-sm text-gray-800 dark:text-white/90">
            <code className="break-all">{call.channel}</code>
            <button type="button" onClick={copyChannel} className="shrink-0 text-xs text-brand-500 dark:text-brand-400">
              {copied ? "Copied" : "Copy"}
            </button>
          </dd>
        </div>
        <p className="text-xs text-gray-500 sm:col-span-2 dark:text-gray-400">
          Agora leave codes: 1 = left normally, 2 = connection timed out (network), 3 = removed from the channel.
        </p>
      </Box>

      <section>
        <h3 className="mb-2 text-sm font-semibold text-gray-800 dark:text-white/90">Timeline (oldest first)</h3>
        <Timeline events={call.timeline} />
      </section>

      {ending && (
        <ForceEndDialog
          callId={call.id}
          onClose={() => setEnding(false)}
          onAlreadyOver={() => setNotice("This call just ended.")}
        />
      )}
    </>
  );
}

/** The call investigation drawer. Live calls refresh every 5 seconds until they are over. */
export default function CallDrawer({ callId, onClose }: { callId: string; onClose: () => void }) {
  const call = useCall(callId);
  const gone = call.error instanceof ApiError && call.error.status === 404;
  const status = call.data?.status;

  return (
    <Drawer title="Call details" onClose={onClose}>
      <div aria-busy={call.isFetching && !(status && isTerminalStatus(status))}>
        <QueryStatus
          isPending={call.isPending}
          isError={call.isError && !gone}
          error={call.error}
          isEmpty={gone}
          emptyMessage="This call no longer exists."
          onRetry={() => call.refetch()}
        >
          {call.data && <div className="space-y-5"><CallBody call={call.data} /></div>}
        </QueryStatus>
      </div>
    </Drawer>
  );
}
