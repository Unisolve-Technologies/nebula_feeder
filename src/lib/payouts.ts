// Pure helpers for the payout screens. No React and no "@/" imports, so they run
// under plain Vitest. Money is rupees; sums go through whole paise so floats never drift.
import { formatRupees } from "./format";
import { ApiError } from "./http";
import { istDate, shiftDate } from "./ist";

// ---------- money ----------

const toPaise = (rupees: number) => Math.round(rupees * 100);

/** Adds rupee amounts exactly (whole paise), e.g. 0.1 + 0.2 gives 0.3. */
export const sumRupees = (values: number[]): number =>
  values.reduce((total, v) => total + toPaise(v), 0) / 100;

export const MAX_ADJUSTMENT = 10_000_000;

/** A typed rupee amount: positive, at most 2 decimals, at most 10,000,000. */
export function parseAdjustmentAmount(text: string): { value: number | null; error: string | null } {
  const t = text.trim();
  if (t === "") return { value: null, error: "Enter an amount." };
  if (!/^\d+(\.\d{1,2})?$/.test(t)) return { value: null, error: "Use rupees with at most 2 decimals, e.g. 250.50." };
  const value = Number(t);
  if (value <= 0) return { value: null, error: "The amount must be above 0." };
  if (value > MAX_ADJUSTMENT) return { value: null, error: "The amount cannot be more than ₹1,00,00,000." };
  return { value, error: null };
}

/** True when a debit of `amount` would take the host below zero. Compared in whole paise. */
export const exceedsBalance = (amount: number, balance: number): boolean =>
  toPaise(amount) > toPaise(balance);

export function validateReason(text: string): string | null {
  const len = text.trim().length;
  return len >= 3 && len <= 200 ? null : "Give a reason of 3 to 200 characters.";
}

export const MAX_NOTE = 200;

// ---------- dates (Indian calendar days) ----------

/** The latest day a payout may count up to: yesterday in India. Today is never payable. */
export const yesterdayIst = (nowMs: number = Date.now()): string => shiftDate(istDate(nowMs), -1);

/** "to" must not be later than yesterday. */
export function validatePayoutTo(to: string | undefined, nowMs: number = Date.now()): string | null {
  if (!to) return null;
  return to > yesterdayIst(nowMs) ? "Choose yesterday or an earlier day." : null;
}

/** The last completed Monday-to-Sunday week, in India. */
export function lastWeekMonToSun(nowMs: number = Date.now()): { from: string; to: string } {
  const today = istDate(nowMs);
  const [y, m, d] = today.split("-").map(Number);
  const weekday = new Date(Date.UTC(y, m - 1, d)).getUTCDay(); // 0 = Sunday
  const thisMonday = shiftDate(today, -((weekday + 6) % 7));
  const from = shiftDate(thisMonday, -7);
  return { from, to: shiftDate(from, 6) };
}

/** "from > to" check for the performance filters (both are plain dates). */
export const validateDayRange = (from?: string, to?: string): string | null =>
  from && to && to < from ? "“To” cannot be before “From”." : null;

// ---------- preview ----------

export type BlockedReason = "HOST_SUSPENDED" | "NOTHING_TO_PAY" | "NOT_POSITIVE";

const BLOCKED_TEXT: Record<BlockedReason, string> = {
  HOST_SUSPENDED: "This host is suspended and cannot be paid.",
  NOTHING_TO_PAY: "No unpaid days in this range.",
  NOT_POSITIVE: "Debits cover the earnings in this range. Choose a wider range.",
};

export const blockedMessage = (reason: BlockedReason | null | undefined): string | null =>
  reason ? (BLOCKED_TEXT[reason] ?? null) : null;

/** First and last date of the previewed days. A payout settles exactly this range. */
export function previewRange(days: { date: string }[]): { from: string; to: string } | null {
  if (days.length === 0) return null;
  const dates = days.map((d) => d.date).sort();
  return { from: dates[0], to: dates[dates.length - 1] };
}

interface Bucket {
  minutes: number;
  amount: number;
  calls: number;
}

/** The four call buckets of a day, without the ones that are all zero. */
export function nonZeroBuckets(day: {
  dayAudio: Bucket;
  dayVideo: Bucket;
  nightAudio: Bucket;
  nightVideo: Bucket;
}): { key: string; label: string; minutes: number; amount: number; calls: number }[] {
  const all = [
    { key: "dayAudio", label: "Day audio", ...day.dayAudio },
    { key: "dayVideo", label: "Day video", ...day.dayVideo },
    { key: "nightAudio", label: "Night audio", ...day.nightAudio },
    { key: "nightVideo", label: "Night video", ...day.nightVideo },
  ];
  return all.filter((b) => b.minutes !== 0 || b.amount !== 0 || b.calls !== 0);
}

// ---------- errors ----------

const GENERIC = "Something went wrong. Please try again.";

/** What to tell the admin for a failed payout. `refetch` means the screen must reload its data. */
export function describePayError(code: string | undefined, message: string, details?: unknown): string {
  switch (code) {
    case "HOST_SUSPENDED":
      return BLOCKED_TEXT.HOST_SUSPENDED;
    case "NOTHING_TO_PAY":
      return "These days were already paid. Refreshing.";
    case "NOT_POSITIVE":
      return "Debits cover the earnings in this range.";
    case "BALANCE_MISMATCH": {
      // Can also happen after a reversal, if the host was debited in the meantime.
      const d = (details ?? {}) as { balance?: unknown; payable?: unknown };
      const figures =
        typeof d.balance === "number" && typeof d.payable === "number"
          ? ` (balance ${formatRupees(d.balance)}, payable ${formatRupees(d.payable)})`
          : "";
      return `The host's balance is lower than these days add up to${figures}. Nothing was paid. Contact a developer.`;
    }
    case "IDEMPOTENCY_KEY_REUSED":
      // A bug in key handling, not something the admin can fix.
      return GENERIC;
    case "BAD_REQUEST":
      return message || GENERIC;
    default:
      return message || GENERIC;
  }
}

export function describeAdjustmentError(code: string | undefined, message: string, details: unknown): string {
  if (code === "INSUFFICIENT_HOST_BALANCE") {
    const balance = (details as { balance?: unknown } | undefined)?.balance;
    return typeof balance === "number"
      ? `The host only has ${formatRupees(balance)}. A debit can never take the balance below zero.`
      : "A debit can never take the host's balance below zero.";
  }
  return code === "IDEMPOTENCY_KEY_REUSED" ? GENERIC : message || GENERIC;
}

export const REVERSE_REASON_MIN = 3;
export const REVERSE_REASON_MAX = 200;

/** The reason box: required, trimmed, 3 to 200 characters. */
export const isValidReverseReason = (text: string): boolean => {
  const len = text.trim().length;
  return len >= REVERSE_REASON_MIN && len <= REVERSE_REASON_MAX;
};

export interface ReverseErrorView {
  /** Shown under the reason box (a 422 about the reason). */
  field: string | null;
  /** Shown above the buttons. */
  general: string | null;
}

/** What to tell the admin when reversing fails. */
export function describeReverseError(status: number | undefined, code: string | undefined, message: string): ReverseErrorView {
  if (status === 422) return { field: message || "Give a reason of 3 to 200 characters.", general: null };
  if (code === "PAYOUT_ALREADY_REVERSED") return { field: null, general: "This payout was already reversed." };
  if (code === "IDEMPOTENCY_KEY_REUSED") return { field: null, general: "That request clashed with an earlier one. Please try again." };
  if (status === 404 || code === "NOT_FOUND") return { field: null, general: "Payout not found." };
  return { field: null, general: message || GENERIC };
}

export interface DayStanding {
  kind: "paid" | "unpaid" | "paid-again";
  /** For "paid-again": the newer payout that settled the day. */
  payoutId: string | null;
}

/** Where a day of this payout stands now. A reversed payout's days are unpaid or paid again. */
export function dayStanding(day: { isPaid: boolean; payoutId: string | null }, thisPayoutId: string): DayStanding {
  if (!day.isPaid) return { kind: "unpaid", payoutId: null };
  if (day.payoutId && day.payoutId !== thisPayoutId) return { kind: "paid-again", payoutId: day.payoutId };
  return { kind: "paid", payoutId: day.payoutId };
}

interface SummableBucket {
  minutes: number;
  amount: number;
  calls: number;
}

interface SummableDay {
  dayAudio: SummableBucket;
  dayVideo: SummableBucket;
  nightAudio: SummableBucket;
  nightVideo: SummableBucket;
  totalMinutes: number;
  totalCalls: number;
  totalAmount: number;
  manualCredit: number;
  manualDebit: number;
  payable: number;
}

const sumBucket = (days: SummableBucket[]): SummableBucket => ({
  minutes: days.reduce((t, b) => t + b.minutes, 0),
  amount: sumRupees(days.map((b) => b.amount)),
  calls: days.reduce((t, b) => t + b.calls, 0),
});

/** The footer row of the day table. Rupees are added in whole paise. */
export function sumDayRows(days: SummableDay[]): SummableDay {
  return {
    dayAudio: sumBucket(days.map((d) => d.dayAudio)),
    dayVideo: sumBucket(days.map((d) => d.dayVideo)),
    nightAudio: sumBucket(days.map((d) => d.nightAudio)),
    nightVideo: sumBucket(days.map((d) => d.nightVideo)),
    totalMinutes: days.reduce((t, d) => t + d.totalMinutes, 0),
    totalCalls: days.reduce((t, d) => t + d.totalCalls, 0),
    totalAmount: sumRupees(days.map((d) => d.totalAmount)),
    manualCredit: sumRupees(days.map((d) => d.manualCredit)),
    manualDebit: sumRupees(days.map((d) => d.manualDebit)),
    payable: sumRupees(days.map((d) => d.payable)),
  };
}

/** One key per dialog opening, reused for every retry of that same action. */
export const newIdempotencyKey = (): string => crypto.randomUUID();

/**
 * True when the server definitely rejected the request (a 4xx), so nothing was
 * recorded and the admin may fix the input and retry under a fresh key. A network
 * error or 5xx leaves the outcome unknown: the SAME key must be reused so a retry
 * can never pay or adjust twice.
 */
export const isDefinitiveFailure = (error: unknown): boolean =>
  error instanceof ApiError && error.status >= 400 && error.status < 500;

/** Shown in place of a page when the server answers 403. */
export const NO_PAYOUT_ACCESS = "You do not have access to payouts";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isUuid = (v: string): boolean => UUID.test(v.trim());
