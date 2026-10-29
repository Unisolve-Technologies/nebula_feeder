// Pure helpers for the Revenue screens. No React and no "@/" imports, so they run under
// plain Vitest. Money is rupees and is added in whole paise so floats never drift.
// Nothing here adds cash in, platform earnings, host share, payouts or bonuses together:
// the backend keeps those figures apart on purpose.
import { ApiError } from "./http";
import { istDate, shiftDate, startOfMonth } from "./ist";

// ---------- date range ----------

export type RangePreset = "today" | "yesterday" | "last7" | "last30" | "thisMonth" | "lastMonth" | "custom";

export const PRESETS: { id: Exclude<RangePreset, "custom">; label: string }[] = [
  { id: "today", label: "Today" },
  { id: "yesterday", label: "Yesterday" },
  { id: "last7", label: "Last 7 days" },
  { id: "last30", label: "Last 30 days" },
  { id: "thisMonth", label: "This month" },
  { id: "lastMonth", label: "Last month" },
];

export const DEFAULT_PRESET: RangePreset = "last30";
export const MAX_RANGE_DAYS = 1830;
export const MAX_DAILY_DAYS = 366;

export interface DateRange {
  from: string;
  to: string;
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/** True for a real calendar date written YYYY-MM-DD. */
export function isIsoDate(value: string | null | undefined): value is string {
  if (!value || !DATE_RE.test(value)) return false;
  return shiftDate(value, 0) === value;
}

/** The days a preset covers, ending today (or earlier), all in Indian time. */
export function rangeForPreset(preset: Exclude<RangePreset, "custom">, today: string = istDate()): DateRange {
  switch (preset) {
    case "today":
      return { from: today, to: today };
    case "yesterday": {
      const y = shiftDate(today, -1);
      return { from: y, to: y };
    }
    case "last7":
      return { from: shiftDate(today, -6), to: today };
    case "last30":
      return { from: shiftDate(today, -29), to: today };
    case "thisMonth":
      return { from: startOfMonth(today), to: today };
    case "lastMonth": {
      const lastOfPrevious = shiftDate(startOfMonth(today), -1);
      return { from: startOfMonth(lastOfPrevious), to: lastOfPrevious };
    }
  }
}

/** Days from `from` to `to`, counting both ends. */
export function daysInclusive(from: string, to: string): number {
  const ms = Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`);
  return Math.round(ms / 86_400_000) + 1;
}

/** A message for a range the backend would refuse, or null when it is fine. */
export function validateRange(from: string, to: string): string | null {
  if (!isIsoDate(from) || !isIsoDate(to)) return "Choose both dates.";
  if (to < from) return "“To” cannot be before “From”.";
  if (daysInclusive(from, to) > MAX_RANGE_DAYS) return `Choose at most ${MAX_RANGE_DAYS} days.`;
  return null;
}

/** Resolves URL parameters to a range. Anything unreadable falls back to the default preset. */
export function resolveRange(
  presetParam: string | null,
  fromParam: string | null,
  toParam: string | null,
  today: string = istDate(),
): { preset: RangePreset; from: string; to: string } {
  if (presetParam === "custom" && isIsoDate(fromParam) && isIsoDate(toParam)) {
    return { preset: "custom", from: fromParam, to: toParam };
  }
  const known = PRESETS.find((p) => p.id === presetParam);
  const preset = known ? known.id : (DEFAULT_PRESET as Exclude<RangePreset, "custom">);
  return { preset, ...rangeForPreset(preset, today) };
}

// ---------- grouping ----------

export type GroupBy = "day" | "week" | "month";

export const parseGroupBy = (v: string | null): GroupBy => (v === "week" || v === "month" ? v : "day");

/** A by-day series is limited to 366 days, so a longer range falls back to weeks. */
export function effectiveGroupBy(requested: GroupBy, from: string, to: string): { groupBy: GroupBy; switched: boolean } {
  if (requested === "day" && isIsoDate(from) && isIsoDate(to) && daysInclusive(from, to) > MAX_DAILY_DAYS) {
    return { groupBy: "week", switched: true };
  }
  return { groupBy: requested, switched: false };
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

const monthDay = (date: string) => `${MONTHS[Number(date.slice(5, 7)) - 1]} ${Number(date.slice(8, 10))}`;

/** "Nov 2" for a day; "Nov 2–8" for a week or month; "Oct 28–Nov 3" across a month end. */
export function periodLabel(from: string, to: string): string {
  if (from === to) return monthDay(from);
  const sameMonth = from.slice(0, 7) === to.slice(0, 7);
  return `${monthDay(from)}–${sameMonth ? Number(to.slice(8, 10)) : monthDay(to)}`;
}

// ---------- money ----------

const toPaise = (rupees: number) => Math.round(rupees * 100);

export const sumRupees = (values: number[]): number => values.reduce((t, v) => t + toPaise(v), 0) / 100;
const sumCount = (values: number[]): number => values.reduce((t, v) => t + v, 0);

// ---------- trend items ----------

export interface CallBucket {
  calls: number;
  minutes: number;
  charged: number;
  hostShare: number;
  platformEarnings: number;
}

export interface TrendItemLike {
  from: string;
  to: string;
  includesToday: boolean;
  cashIn: { amount: number };
  bonusesGiven: { total: number };
  calls: CallBucket;
  hostPayouts: { net: number };
}

export type MetricKey = "cashIn" | "platformEarnings" | "hostShare" | "bonuses" | "payouts" | "calls";

export interface Metric {
  key: MetricKey;
  label: string;
  /** Calls is a count; everything else is rupees. */
  money: boolean;
  pick: (item: TrendItemLike) => number;
}

export const METRICS: Metric[] = [
  { key: "cashIn", label: "Cash in", money: true, pick: (i) => i.cashIn.amount },
  { key: "platformEarnings", label: "Platform earnings", money: true, pick: (i) => i.calls.platformEarnings },
  { key: "hostShare", label: "Host share", money: true, pick: (i) => i.calls.hostShare },
  { key: "bonuses", label: "Bonuses given", money: true, pick: (i) => i.bonusesGiven.total },
  { key: "payouts", label: "Host payouts (net)", money: true, pick: (i) => i.hostPayouts.net },
  { key: "calls", label: "Calls", money: false, pick: (i) => i.calls.calls },
];

export const parseMetric = (v: string | null): MetricKey => METRICS.find((m) => m.key === v)?.key ?? "cashIn";

/** The footer row of the trend table: each column summed by itself, never combined. */
export function sumTrendItems(items: TrendItemLike[]) {
  return {
    cashIn: sumRupees(items.map((i) => i.cashIn.amount)),
    platformEarnings: sumRupees(items.map((i) => i.calls.platformEarnings)),
    hostShare: sumRupees(items.map((i) => i.calls.hostShare)),
    bonuses: sumRupees(items.map((i) => i.bonusesGiven.total)),
    payoutsNet: sumRupees(items.map((i) => i.hostPayouts.net)),
    calls: sumCount(items.map((i) => i.calls.calls)),
  };
}

// ---------- plans ----------

/** Each plan's share of the listed cash in, as a percentage (0 when nothing was paid). */
export function planShares(items: { cashIn: number }[]): number[] {
  const total = toPaise(sumRupees(items.map((i) => i.cashIn)));
  return items.map((i) => (total === 0 ? 0 : (toPaise(i.cashIn) / total) * 100));
}

// ---------- bonuses ----------

export type BonusKind = "register_bonus" | "recharge_bonus";
export type BonusFilter = "all" | BonusKind;

export const parseBonusFilter = (v: string | null): BonusFilter =>
  v === "register_bonus" || v === "recharge_bonus" ? v : "all";

/** A short id for display: the first 8 characters. */
export const shortId = (id: string): string => id.slice(0, 8);

// ---------- exports ----------

export type ReportKind = "daily" | "plans" | "hosts" | "bonuses";

/** The file name from a Content-Disposition header, or a fallback when it is missing. */
export function filenameFromDisposition(header: string | null | undefined, fallback: string): string {
  if (!header) return fallback;
  const star = /filename\*\s*=\s*(?:UTF-8'')?([^;]+)/i.exec(header);
  if (star) {
    try {
      return decodeURIComponent(star[1].trim().replace(/^"|"$/g, ""));
    } catch {
      // Fall through to the plain form.
    }
  }
  const plain = /filename\s*=\s*"?([^";]+)"?/i.exec(header);
  const name = plain?.[1].trim();
  // Never trust a path from a header.
  return name ? name.replace(/^.*[\\/]/, "") : fallback;
}

// ---------- errors ----------

/** The first readable message of a 422's per-field details, if any. */
export function firstDetailMessage(details: unknown): string | null {
  if (!Array.isArray(details)) return null;
  for (const d of details) {
    const message = (d as { message?: unknown } | null)?.message;
    if (typeof message === "string" && message) return message;
  }
  return null;
}

/** Text for the line under the date control: a 400 carries its own message, a 422 means a bad date format. */
export function rangeServerMessage(status: number | undefined, message: string, details: unknown): string | null {
  if (status === 400) return message || "That date range is not allowed.";
  if (status === 422) return firstDetailMessage(details) ?? "Dates must be written YYYY-MM-DD.";
  return null;
}

/** The range message carried by a failed request, or null when the failure is about something else. */
export const rangeMessageFromError = (error: unknown): string | null =>
  error instanceof ApiError ? rangeServerMessage(error.status, error.message, error.details) : null;

export const isForbidden = (error: unknown): boolean => error instanceof ApiError && error.status === 403;

export const NO_REVENUE_ACCESS = "You don’t have access to revenue";
