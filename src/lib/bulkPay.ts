// Pure helpers for paying many hosts at once and for the Excel export. No React and no "@/" imports,
// so they run under plain Vitest. Money is rupees; sums go through whole paise so floats never drift.
import { formatDate, formatRupees } from "./format";
import { ApiError } from "./http";
import { firstDetailMessage } from "./revenue";
import { MAX_NOTE, sumRupees } from "./payouts";

export const MAX_BULK = 100;
export const CAP_TEXT = "100 hosts is the most for one run";

// ---------- selecting hosts ----------

export interface OverviewRowLike {
  hostId: string;
  hostName: string | null;
  isSuspended: boolean;
  canPay: boolean;
  firstUnpaidDate: string;
  payable: number;
}

/** Why a row can never be selected, or null when it can. */
export function unselectableReason(row: Pick<OverviewRowLike, "canPay" | "isSuspended">): string | null {
  if (row.canPay) return null;
  return row.isSuspended ? "Suspended host" : "Nothing to pay";
}

/** Adds or removes one host. Adding is ignored once the cap is reached. */
export function toggleHost(ids: string[], hostId: string, on: boolean, cap: number = MAX_BULK): string[] {
  const without = ids.filter((id) => id !== hostId);
  if (!on) return without;
  return ids.includes(hostId) || ids.length < cap ? [...without, hostId] : ids;
}

/** Selects every host on the loaded rows that can be paid, up to the cap; hosts already selected stay. */
export function selectAllLoaded(ids: string[], rows: OverviewRowLike[], cap: number = MAX_BULK): string[] {
  const next = [...ids];
  for (const r of rows) {
    if (next.length >= cap) break;
    if (r.canPay && !next.includes(r.hostId)) next.push(r.hostId);
  }
  return next;
}

/** Takes the loaded rows' selectable hosts off the selection. */
export function clearLoaded(ids: string[], rows: OverviewRowLike[]): string[] {
  const loaded = new Set(rows.map((r) => r.hostId));
  return ids.filter((id) => !loaded.has(id));
}

/**
 * The selected rows, in the order they were chosen. A host that is no longer on the list or can no
 * longer be paid (the overview reloaded) drops out of the selection.
 */
export function selectedRows<T extends OverviewRowLike>(ids: string[], rows: T[]): T[] {
  const byId = new Map(rows.map((r) => [r.hostId, r]));
  return ids.map((id) => byId.get(id)).filter((r): r is T => Boolean(r?.canPay));
}

/** What the selected hosts are owed in all, added in whole paise. */
export const totalPayable = (rows: Pick<OverviewRowLike, "payable">[]): number => sumRupees(rows.map((r) => r.payable));

export const hostsText = (n: number): string => `${n} ${n === 1 ? "host" : "hosts"}`;

/** "from 03 Nov 2026 to 07 Nov 2026" for one host in the dialog. */
export const rangeText = (row: Pick<OverviewRowLike, "firstUnpaidDate">, to: string): string => `${formatDate(row.firstUnpaidDate)} to ${formatDate(to)}`;

// ---------- the request ----------

export interface BulkBody {
  to: string;
  note?: string;
  items: { hostId: string; from: string }[];
}

/** The body for POST /payouts/bulk-pay. Each host's own first unpaid day is its `from`. */
export function buildBulkBody(to: string, note: string, rows: Pick<OverviewRowLike, "hostId" | "firstUnpaidDate">[]): BulkBody {
  const trimmed = note.trim();
  return {
    to,
    ...(trimmed ? { note: trimmed } : {}),
    items: rows.map((r) => ({ hostId: r.hostId, from: r.firstUnpaidDate })),
  };
}

/** A message when the note is too long, or null. */
export const noteTooLong = (note: string): string | null => (note.trim().length > MAX_NOTE ? `Use at most ${MAX_NOTE} characters.` : null);

// ---------- the answer ----------

export interface BulkItem {
  hostId: string;
  status: "paid" | "failed";
  payout: { amount: number } | null;
  error: { code: string; message: string } | null;
}

export interface BulkResultLike {
  requested: number;
  paid: number;
  failed: number;
  totalAmount: number;
  items: BulkItem[];
}

export type ResultTone = "success" | "warning" | "error";

/** "Paid 18 of 20 hosts, ₹54,320.00": green when none failed, red when none were paid, amber between. */
export function summarize(result: Pick<BulkResultLike, "requested" | "paid" | "failed" | "totalAmount">): { text: string; tone: ResultTone } {
  const tone: ResultTone = result.failed === 0 ? "success" : result.paid === 0 ? "error" : "warning";
  return { text: `Paid ${result.paid} of ${hostsText(result.requested)}, ${formatRupees(result.totalAmount)}`, tone };
}

const REASONS: Record<string, string> = {
  HOST_SUSPENDED: "Host is suspended.",
  NOTHING_TO_PAY: "Nothing unpaid in this range. Already paid?",
  NOT_POSITIVE: "Debits cover the earnings. Pick a wider range.",
  BALANCE_MISMATCH: "Host balance is lower than the days add up to. Contact the developer.",
  NOT_FOUND: "Host not found.",
  IDEMPOTENCY_KEY_REUSED: "This run was already used with different details. Start a new run.",
};

/** A short reason for a host that failed. An unknown code shows the server's own message. */
export function failureReason(error: { code: string; message: string } | null): string {
  if (!error) return "Failed.";
  return REASONS[error.code] ?? (error.message || "Failed.");
}

/** The ids of the hosts that failed, so the admin can see them again after the list reloads. */
export const failedIds = (items: BulkItem[]): string[] => items.filter((i) => i.status === "failed").map((i) => i.hostId);

// ---------- whole-request errors ----------

export type BulkFailure =
  /** A 400: the date is later than yesterday. Fix it and start again. */
  | { kind: "date"; message: string }
  /** A 422: shown as the server wrote it (a duplicate host, more than 100 hosts). */
  | { kind: "validation"; message: string }
  | { kind: "forbidden"; message: string }
  | { kind: "rate"; message: string }
  /** No answer, a timeout or a server error: the run may or may not have happened. Check again with the SAME key. */
  | { kind: "unknown"; message: string }
  | { kind: "other"; message: string };

export const UNKNOWN_TEXT = "We couldn’t confirm the result. Do NOT start a new run: press Check again.";

/** Sorts a failed bulk request into what the dialog should do about it. */
export function describeBulkError(error: unknown): BulkFailure {
  if (!(error instanceof ApiError) || error.status === 0 || error.status === 408 || error.status >= 500) return { kind: "unknown", message: UNKNOWN_TEXT };
  if (error.status === 400) return { kind: "date", message: "A payout covers days up to yesterday." };
  if (error.status === 422) return { kind: "validation", message: firstDetailMessage(error.details) ?? (error.message || "The run is not valid.") };
  if (error.status === 403) return { kind: "forbidden", message: "You don’t have permission to pay hosts." };
  if (error.status === 429) return { kind: "rate", message: "Too many bulk runs. Try again in a minute." };
  return { kind: "other", message: error.message || "Couldn’t run the payment. Nothing was paid." };
}

/** Whether the server definitely refused, so nothing was paid and a corrected run may use a new key. */
export const isRefusal = (failure: BulkFailure): boolean => failure.kind !== "unknown";

// ---------- the result as a file ----------

/** A cell that would run as a formula in a spreadsheet is made plain text, then quoted if needed. */
export function csvCell(value: string | number): string {
  let s = String(value);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export interface ResultRow {
  hostName: string | null;
  hostId: string;
  status: string;
  amount: number | null;
  reason: string;
}

/** The result table as CSV: names and amounts only, no phone numbers. */
export function resultCsv(rows: ResultRow[]): string {
  const lines = [["Host", "Host id", "Status", "Amount (INR)", "Reason"].map(csvCell).join(",")];
  for (const r of rows) {
    lines.push([r.hostName ?? "Unnamed host", r.hostId, r.status === "paid" ? "Paid" : "Failed", r.amount === null ? "" : r.amount.toFixed(2), r.reason].map(csvCell).join(","));
  }
  return `${lines.join("\r\n")}\r\n`;
}

export const resultFilename = (to: string): string => `bulk-payout-result-${to}.csv`;

// ---------- the Excel export ----------

export const EXPORT_TIP = "Names, phones and amounts only. No bank details.";
export const EXPORT_AUDIT_NOTE = "Every download is recorded in the audit log.";
export const EXPORT_SCOPE_NOTE = "The file lists every host owed money up to this date, not only the loaded or selected ones. Exporting only selected hosts is not available yet.";

export const exportFallbackName = (to: string): string => `host-payouts-owed-${to}.xlsx`;

/** What to say when the download fails. The error arrives as JSON; the shared helper has already read it. */
export function describeExportError(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.status === 400) return "Too many hosts for one file. Pick an earlier date.";
    if (error.status === 403) return "You don’t have permission to download this.";
    if (error.status === 429) return "Too many downloads. Try again in a minute.";
    if (error.status === 422) return "The date was not valid.";
  }
  return "The download failed. Please try again.";
}
