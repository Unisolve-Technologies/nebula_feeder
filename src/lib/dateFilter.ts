// Pure helpers for the "All / Today / Yesterday / Last 7 days / Custom date" filter.
// Days are Indian calendar days written YYYY-MM-DD. The calendar widget works with local Date
// objects, but only ever as whole calendar days, so the conversions below never touch a time zone.
import { formatDate } from "./format";
import { istDate } from "./ist";
import { rangeForPreset } from "./revenue";

export type DatePreset = "all" | "today" | "yesterday" | "last7" | "custom";

export const DATE_PRESETS: { value: DatePreset; label: string }[] = [
  { value: "all", label: "All" },
  { value: "today", label: "Today" },
  { value: "yesterday", label: "Yesterday" },
  { value: "last7", label: "Last 7 days" },
  { value: "custom", label: "Custom date" },
];

export interface DayRange {
  from?: string;
  to?: string;
}

/** The days a preset stands for. "all" and "custom" have no fixed days. */
export function presetRange(preset: DatePreset, today: string = istDate()): DayRange {
  if (preset === "today" || preset === "yesterday" || preset === "last7") return rangeForPreset(preset, today);
  return {};
}

/** Which preset a from/to pair is: no dates is "all", a match is that preset, anything else is "custom". */
export function presetOf(from: string | undefined, to: string | undefined, today: string = istDate()): DatePreset {
  if (!from && !to) return "all";
  for (const p of ["today", "yesterday", "last7"] as const) {
    const r = presetRange(p, today);
    if (r.from === from && r.to === to) return p;
  }
  return "custom";
}

/** "YYYY-MM-DD" to a Date at local midnight of that same calendar day. */
export function dayToDate(day: string): Date {
  const [y, m, d] = day.split("-").map(Number);
  return new Date(y, m - 1, d);
}

/** A Date picked in the calendar back to "YYYY-MM-DD" (its local calendar day). */
export function dateToDay(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** "3 Nov 2026 – 9 Nov 2026"; one day shows once; a missing end shows as open. */
export function rangeText(from: string | undefined, to: string | undefined): string {
  if (from && to) return from === to ? formatDate(from) : `${formatDate(from)} – ${formatDate(to)}`;
  if (from) return `From ${formatDate(from)}`;
  if (to) return `Until ${formatDate(to)}`;
  return "";
}

/** What the calendar returns (a start and maybe no end yet) to a usable range; the end defaults to the start. */
export function completeRange(picked: { from?: Date; to?: Date } | undefined): { from: string; to: string } | null {
  if (!picked?.from) return null;
  const from = dateToDay(picked.from);
  const to = picked.to ? dateToDay(picked.to) : from;
  return from <= to ? { from, to } : { from: to, to: from };
}
