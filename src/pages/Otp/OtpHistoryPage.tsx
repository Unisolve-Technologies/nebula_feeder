import { Fragment, useMemo, useState } from "react";
import { Link } from "react-router";
import { useQueryClient } from "@tanstack/react-query";
import { otpKeys, useOtpLogs } from "@/api/otp/hooks";
import type { OtpFilters, OtpLog } from "@/api/otp/types";
import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import PageMeta from "@/components/common/PageMeta";
import { DeviceCell, ToneBadge } from "@/components/directory/DirectoryBits";
import DateFilter from "@/components/filters/DateFilter";
import { SearchBox, SelectFilter, ToggleFilter } from "@/components/filters/FilterBits";
import RevealCode from "@/components/directory/RevealCode";
import { LoadMore } from "@/components/payouts/PayoutBits";
import QueryStatus from "@/components/reference/QueryStatus";
import { cardShell, td, th } from "@/components/revenue/RevenueBits";
import { useCan } from "@/hooks/useCan";
import { useInfiniteSentinel } from "@/hooks/useInfiniteSentinel";
import { useUrlFilters } from "@/hooks/useUrlFilters";
import {
  DEVICE_TYPES,
  SMS_STATUSES,
  filterErrorMessage,
  oneOf,
  otpStateBadge,
  parseBool,
  phoneQuery,
  sanitizePhoneInput,
  smsStatusBadge,
  validateDays,
} from "@/lib/directory";
import { formatIstDateTime } from "@/lib/ist";
import { cn } from "@/utils";

function Detail({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-xs text-gray-500 dark:text-gray-400">{label}</dt>
      <dd className="break-all text-sm text-gray-800 dark:text-white/90">{children}</dd>
    </div>
  );
}

function Details({ log }: { log: OtpLog }) {
  return (
    <>
      <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Detail label="Sent at">{formatIstDateTime(log.sentAt)}</Detail>
        <Detail label="Requested at">{formatIstDateTime(log.createdAt)}</Detail>
        <Detail label="Expires at">{formatIstDateTime(log.expiresAt)}</Detail>
        <Detail label="Used at">{formatIstDateTime(log.verifiedAt)}</Detail>
        <Detail label="IP address">{log.ip ?? "—"}</Detail>
        <Detail label="Device id">{log.deviceId ?? "—"}</Detail>
        <Detail label="Device type">{log.deviceType ?? "—"}</Detail>
        <Detail label="SMS status">{smsStatusBadge(log.smsStatus).label}</Detail>
        <Detail label="SMS error">{log.smsError ?? "—"}</Detail>
        <Detail label="OTP id">{log.id}</Detail>
        <Detail label="Account">{log.customerCode ?? "No live account"}</Detail>
      </dl>
      <p className="mt-3 text-xs text-gray-500 dark:text-gray-400">
        The device id, device type and IP are exactly what the app sent. They are not verified.
      </p>
    </>
  );
}

export default function OtpHistoryPage() {
  const can = useCan();
  const canReveal = can("otp.reveal");
  const qc = useQueryClient();
  const { params, set, setMany } = useUrlFilters();
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(new Set());
  const [revealing, setRevealing] = useState<OtpLog | null>(null);

  const q = params.get("q") ?? undefined;
  const deviceId = params.get("deviceId") ?? undefined;
  const deviceType = oneOf(params.get("deviceType"), DEVICE_TYPES);
  const status = oneOf(params.get("status"), SMS_STATUSES);
  const verified = parseBool(params.get("verified"));
  const from = params.get("from") ?? undefined;
  const to = params.get("to") ?? undefined;

  const filters = useMemo<OtpFilters>(
    () => ({ q, deviceId, deviceType, status, verified, from, to }),
    [q, deviceId, deviceType, status, verified, from, to],
  );
  const dayError = validateDays(from, to);
  const logs = useOtpLogs(filters);
  const sentinel = useInfiniteSentinel(logs);
  const rows = logs.data?.pages.flatMap((p) => p.items) ?? [];
  const filterError = dayError ?? filterErrorMessage(logs.error);

  const toggle = (id: string) =>
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  return (
    <>
      <PageMeta title="OTP history | Nebula Admin" description="Every OTP sent to a phone number." />
      <PageBreadcrumb pageTitle="OTP history" />
      <div className={cn(cardShell, "pb-4")}>
        <div className="flex flex-wrap items-end gap-3 p-5">
          <SearchBox
            id="otp-q"
            label="Phone number"
            placeholder="Digits, 3 or more"
            applied={q}
            clean={sanitizePhoneInput}
            toQuery={phoneQuery}
            onApply={(v) => set("q", v)}
            tooShort="Type at least 3 digits"
          />
          <SelectFilter
            id="otp-device-type"
            label="Device type"
            value={deviceType}
            options={DEVICE_TYPES.map((d) => ({ value: d, label: d === "ios" ? "iOS" : d[0].toUpperCase() + d.slice(1) }))}
            onChange={(v) => set("deviceType", v)}
          />
          <SelectFilter
            id="otp-status"
            label="SMS status"
            value={status}
            options={SMS_STATUSES.map((s) => ({ value: s, label: smsStatusBadge(s).label }))}
            onChange={(v) => set("status", v)}
          />
          <ToggleFilter
            label="OTP"
            value={verified === undefined ? undefined : String(verified)}
            options={[
              { value: "true", label: "Used" },
              { value: "false", label: "Not used" },
            ]}
            onChange={(v) => set("verified", v)}
          />
          <SearchBox
            id="otp-device-id"
            label="Device id"
            placeholder="Exact device id"
            applied={deviceId}
            toQuery={(t) => t.trim() || undefined}
            onApply={(v) => set("deviceId", v)}
          />
          <DateFilter id="otp-date" label="Sent" from={from} to={to} onChange={(r) => setMany({ from: r.from, to: r.to })} />
        </div>
        {filterError && (
          <p role="alert" className="px-5 pb-3 text-sm text-error-600 dark:text-error-500">
            {filterError}
          </p>
        )}

        {dayError || filterErrorMessage(logs.error) ? null : (
          <QueryStatus
            isPending={logs.isPending}
            isError={logs.isError && !logs.data}
            error={logs.error}
            isEmpty={rows.length === 0}
            emptyMessage="No OTPs sent in this period"
            forbiddenMessage="You don’t have access to OTP history"
            onRetry={() => logs.refetch()}
          >
            <div className={cn("max-w-full overflow-x-auto transition", logs.isPlaceholderData && "opacity-60")} aria-busy={logs.isFetching}>
              <table className="w-full min-w-[1200px]">
                <caption className="sr-only">OTPs sent, newest first</caption>
                <thead className="border-b border-gray-100 dark:border-white/5">
                  <tr>
                    <th scope="col" className={th}>Sent (IST)</th>
                    <th scope="col" className={th}>Phone</th>
                    <th scope="col" className={th}>Device</th>
                    <th scope="col" className={th}>IP</th>
                    <th scope="col" className={th}>SMS</th>
                    <th scope="col" className={th}>OTP</th>
                    <th scope="col" className={th}>Expires</th>
                    <th scope="col" className={th}>Used at</th>
                    {canReveal && <th scope="col" className={th}><span className="sr-only">Code</span></th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 dark:divide-white/5">
                  {rows.map((o) => {
                    const open = expanded.has(o.id);
                    const sms = smsStatusBadge(o.smsStatus);
                    return (
                      <Fragment key={o.id}>
                        <tr className="hover:bg-gray-50 dark:hover:bg-white/3">
                          <td className={cn(td, "whitespace-nowrap")}>
                            <button type="button" aria-expanded={open} onClick={() => toggle(o.id)} className="flex items-center gap-2 text-start">
                              <span aria-hidden className={cn("inline-block text-xs transition", open && "rotate-90")}>▶</span>
                              {formatIstDateTime(o.sentAt ?? o.createdAt)}
                            </button>
                          </td>
                          <td className={cn(td, "whitespace-nowrap")}>
                            {o.userId && o.customerCode ? (
                              <Link
                                to={`/users?q=${encodeURIComponent(o.customerCode)}`}
                                title={`Open ${o.customerCode} in Users`}
                                className="font-medium text-brand-500 hover:text-brand-600 dark:text-brand-400"
                              >
                                {o.phone}
                              </Link>
                            ) : (
                              o.phone
                            )}
                          </td>
                          <td className={td}><DeviceCell deviceId={o.deviceId} deviceType={o.deviceType} /></td>
                          <td className={cn(td, "whitespace-nowrap font-mono text-xs")}>{o.ip ?? "—"}</td>
                          <td className={td}><ToneBadge spec={sms} title={o.smsStatus === "failed" ? (o.smsError ?? undefined) : undefined} /></td>
                          <td className={td}><ToneBadge spec={otpStateBadge(o.state)} title={o.state === "failed" ? (o.smsError ?? undefined) : undefined} /></td>
                          <td className={cn(td, "whitespace-nowrap")}>{formatIstDateTime(o.expiresAt)}</td>
                          <td className={cn(td, "whitespace-nowrap")}>{formatIstDateTime(o.verifiedAt)}</td>
                          {canReveal && (
                            <td className={td}>
                              <span title={o.codeAvailable ? undefined : "Code no longer stored"} className="inline-flex">
                                <button
                                  type="button"
                                  disabled={!o.codeAvailable}
                                  onClick={() => setRevealing(o)}
                                  className={cn(
                                    "rounded-lg border border-gray-300 px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-white/5",
                                    !o.codeAvailable && "cursor-not-allowed opacity-50 hover:bg-transparent",
                                  )}
                                >
                                  Show code
                                </button>
                              </span>
                            </td>
                          )}
                        </tr>
                        {open && (
                          <tr className="bg-gray-50 dark:bg-white/3">
                            <td colSpan={canReveal ? 9 : 8} className="px-4 py-4"><Details log={o} /></td>
                          </tr>
                        )}
                      </Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <div ref={sentinel} className="flex justify-center px-5 pt-4">
              <LoadMore hasNextPage={logs.hasNextPage} isFetchingNextPage={logs.isFetchingNextPage} onClick={() => logs.fetchNextPage()} />
            </div>
          </QueryStatus>
        )}
      </div>

      {revealing && (
        <RevealCode
          log={revealing}
          onClose={() => setRevealing(null)}
          onPurged={() => void qc.invalidateQueries({ queryKey: otpKeys.all })}
        />
      )}
    </>
  );
}

