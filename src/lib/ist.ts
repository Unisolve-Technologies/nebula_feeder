// Indian Standard Time helpers. The API speaks IST ("2026-11-01T18:00:00+05:30")
// and the admin panel must too, whatever time zone the browser is in. Everything
// here works from UTC arithmetic plus a fixed +05:30 offset, never the browser's
// zone, and has no dependencies so it can be unit-tested with plain Node.

const IST_OFFSET_MIN = 330;
const IST_OFFSET_MS = IST_OFFSET_MIN * 60_000;
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** What a date-time picker produces: "YYYY-MM-DDTHH:mm", meaning IST. */
const INPUT_RE = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/;
/** A date-time with no zone designator at all (seconds optional). */
const NO_ZONE_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?$/;

const pad = (n: number) => String(n).padStart(2, "0");

/** Milliseconds since the epoch. A value with no zone is read as IST; one with an offset or Z is honoured. */
export function parseIst(value: string): number {
  return Date.parse(NO_ZONE_RE.test(value) ? `${value}${value.length === 16 ? ":00" : ""}+05:30` : value);
}

function istParts(ms: number) {
  const d = new Date(ms + IST_OFFSET_MS);
  return {
    year: d.getUTCFullYear(),
    month: d.getUTCMonth(),
    day: d.getUTCDate(),
    hour: d.getUTCHours(),
    minute: d.getUTCMinutes(),
  };
}

/** "2026-11-01T18:00:00+05:30" -> "01 Nov 2026, 6:00 PM IST", in any browser zone. */
export function formatIstDateTime(value: string | null | undefined): string {
  if (!value) return "—";
  const ms = parseIst(value);
  if (Number.isNaN(ms)) return "—";
  const p = istParts(ms);
  const hour12 = p.hour % 12 === 0 ? 12 : p.hour % 12;
  return `${pad(p.day)} ${MONTHS[p.month]} ${p.year}, ${hour12}:${pad(p.minute)} ${p.hour < 12 ? "AM" : "PM"} IST`;
}

/** An API value -> the "YYYY-MM-DDTHH:mm" an IST date-time picker shows. */
export function toInputValue(value: string | null | undefined): string {
  if (!value) return "";
  const ms = parseIst(value);
  if (Number.isNaN(ms)) return "";
  const p = istParts(ms);
  return `${p.year}-${pad(p.month + 1)}-${pad(p.day)}T${pad(p.hour)}:${pad(p.minute)}`;
}

/** True for a real calendar date-time in picker format. */
export function isValidInputValue(value: string): boolean {
  const m = INPUT_RE.exec(value);
  if (!m) return false;
  const [y, mo, d, h, mi] = m.slice(1).map(Number);
  if (h > 23 || mi > 59) return false;
  const date = new Date(Date.UTC(y, mo - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === mo - 1 && date.getUTCDate() === d;
}

/**
 * Picker value -> request value. It is sent unchanged: "2026-11-01T00:00" already
 * means IST to the API. Empty means "not set" (null).
 */
export function toApiValue(value: string): string | null {
  const v = value.trim();
  return v === "" ? null : v;
}

/** The current IST wall-clock time, in picker format (for min attributes and defaults). */
export function nowInputValue(nowMs: number = Date.now()): string {
  return toInputValue(new Date(nowMs).toISOString());
}

/** True when `end` is strictly after `start`. Either may be empty (then there is nothing to compare). */
export function isEndAfterStart(start: string, end: string): boolean {
  if (!start || !end) return true;
  return parseIst(end) > parseIst(start);
}

/** The IST calendar date as "YYYY-MM-DD", independent of the machine's time zone. */
export function istDate(nowMs: number = Date.now()): string {
  return toInputValue(new Date(nowMs).toISOString()).slice(0, 10);
}

/** Calendar arithmetic on a "YYYY-MM-DD" date: shiftDate("2026-11-01", -1) is "2026-10-31". */
export function shiftDate(date: string, days: number): string {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

/** The first day of the month that contains the given date. */
export const startOfMonth = (date: string): string => `${date.slice(0, 7)}-01`;

/** Like formatIstDateTime, with seconds: "05 Nov 2026, 6:30:15 PM IST". */
export function formatIstDateTimeSeconds(value: string | null | undefined): string {
  if (!value) return "—";
  const ms = parseIst(value);
  if (Number.isNaN(ms)) return "—";
  const seconds = pad(new Date(ms + IST_OFFSET_MS).getUTCSeconds());
  return formatIstDateTime(value).replace(/(\d{1,2}:\d{2}) /, `$1:${seconds} `);
}
