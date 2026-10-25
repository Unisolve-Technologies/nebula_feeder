// Pure helpers for the Calls screens: formatting, filters, chip colours, timeline
// titles. No React and no "@/" imports, so they run under plain Vitest.
import { istDate, parseIst, shiftDate, startOfMonth } from "./ist";

export type CallStatus =
  | "initiated" | "ringing" | "accepted" | "ongoing"
  | "ended" | "rejected" | "missed" | "cancelled" | "failed";
export type CallType = "audio" | "video";
export type EndedBy = "caller" | "host" | "system" | "admin";
export type Tone = "blue" | "amber" | "purple" | "gray" | "green" | "red" | "orange";

export const CALL_STATUSES: CallStatus[] = [
  "initiated", "ringing", "accepted", "ongoing", "ended", "rejected", "missed", "cancelled", "failed",
];

export const END_REASONS: { code: string; label: string }[] = [
  { code: "caller_ended", label: "Caller ended" },
  { code: "host_ended", label: "Host ended" },
  { code: "low_balance", label: "Low balance" },
  { code: "participant_left", label: "Participant left" },
  { code: "max_duration", label: "Maximum duration" },
  { code: "admin_ended", label: "Ended by an admin" },
  { code: "no_join", label: "Nobody joined" },
  { code: "ring_timeout", label: "Ring timeout" },
  { code: "host_rejected", label: "Host rejected" },
  { code: "caller_cancelled", label: "Caller cancelled" },
  { code: "caller_insufficient_balance", label: "Caller had too little balance" },
  { code: "agora_error", label: "Agora error" },
];

// ---------- durations ----------

/** Seconds as mm:ss ("05:07"). Minutes are not capped, so 2 hours reads "120:00". null gives "-". */
export function formatDuration(seconds: number | null | undefined): string {
  if (seconds === null || seconds === undefined || !Number.isFinite(seconds)) return "-";
  const total = Math.max(0, Math.floor(seconds));
  const mm = String(Math.floor(total / 60)).padStart(2, "0");
  const ss = String(total % 60).padStart(2, "0");
  return `${mm}:${ss}`;
}

/** "(3 min billed)", or "" when nothing was billed. */
export const billedLabel = (billedMinutes: number | null | undefined): string =>
  billedMinutes === null || billedMinutes === undefined ? "" : `(${billedMinutes} min billed)`;

// ---------- chips ----------

/** How it ended: caller and host = blue, system = amber, admin = purple. */
export function endedByTone(endedBy: EndedBy | null | undefined): Tone {
  switch (endedBy) {
    case "caller":
    case "host":
      return "blue";
    case "system":
      return "amber";
    case "admin":
      return "purple";
    default:
      return "gray";
  }
}

export function statusTone(status: CallStatus): Tone {
  switch (status) {
    case "ended":
      return "green";
    case "ongoing":
      return "blue";
    case "ringing":
    case "accepted":
    case "initiated":
      return "amber";
    case "failed":
      return "red";
    default:
      return "gray"; // missed, rejected, cancelled
  }
}

/** A call that is still happening: shows the live indicator and gets an End button. */
export const isLiveStatus = (s: CallStatus) => s === "ringing" || s === "accepted" || s === "ongoing";

/** Nothing more will happen to this call, so polling can stop. */
export const isTerminalStatus = (s: CallStatus) =>
  s === "ended" || s === "rejected" || s === "missed" || s === "cancelled" || s === "failed";

// ---------- detail: leave codes and timeline ----------

export function leaveCodeLabel(code: number | null | undefined): string {
  switch (code) {
    case 1:
      return "Left normally";
    case 2:
      return "Connection timed out (network)";
    case 3:
      return "Removed from the channel";
    case null:
    case undefined:
      return "-";
    default:
      return `Code ${code}`;
  }
}

const TIMELINE_TITLES: Record<string, string> = {
  "app.joined": "App reported joining",
  "call.live": "Call went live (billing started)",
  "agora.join": "Agora: joined",
  "agora.leave": "Agora: left",
  "deadline.extended": "End time extended (recharge)",
  "agora.kick": "Removed from the channel",
  "audit.missing": "A person was missing from the channel",
};

export function timelineTitle(type: string): string {
  if (TIMELINE_TITLES[type]) return TIMELINE_TITLES[type];
  if (type.startsWith("client.")) return `App reported: ${type.slice("client.".length)}`;
  if (type.startsWith("error.")) return `Agora problem: ${type.slice("error.".length)}`;
  return type;
}

export const isErrorEvent = (type: string) => type.startsWith("error.");

/** api = grey, app = blue, agora = green, agora_rest = orange. */
export function timelineSourceTone(source: string): Tone {
  switch (source) {
    case "app":
      return "blue";
    case "agora":
      return "green";
    case "agora_rest":
      return "orange";
    default:
      return "gray"; // api
  }
}

/** Oldest first, without touching the original array. */
export const sortTimeline = <T extends { at: string }>(events: T[]): T[] =>
  [...events].sort((a, b) => parseIst(a.at) - parseIst(b.at));

// ---------- filters ----------

export interface CallFilters {
  from?: string;
  to?: string;
  status?: CallStatus;
  callType?: CallType;
  endReason?: string;
  q?: string;
  callerId?: string;
  hostId?: string;
}

/** "2026-11-05" (the whole day) or "2026-11-05T18:30" (that minute). Both are Indian time. */
const DATE_OR_DATETIME = /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2})?$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const MIN_SEARCH_LENGTH = 2;

/** Quick ranges, all computed in IST. */
export function datePresets(nowMs: number = Date.now()) {
  const today = istDate(nowMs);
  return {
    today: { from: today, to: today },
    yesterday: { from: shiftDate(today, -1), to: shiftDate(today, -1) },
    last7: { from: shiftDate(today, -6), to: today },
    month: { from: startOfMonth(today), to: today },
  };
}
export type DatePresetName = keyof ReturnType<typeof datePresets>;

/** Read filters from a URL query string, dropping anything that is not valid. */
export function filtersFromParams(params: URLSearchParams): CallFilters {
  const f: CallFilters = {};
  const from = params.get("from");
  const to = params.get("to");
  if (from && DATE_OR_DATETIME.test(from)) f.from = from;
  if (to && DATE_OR_DATETIME.test(to)) f.to = to;
  const status = params.get("status");
  if (status && (CALL_STATUSES as string[]).includes(status)) f.status = status as CallStatus;
  const callType = params.get("callType");
  if (callType === "audio" || callType === "video") f.callType = callType;
  const endReason = params.get("endReason");
  if (endReason && END_REASONS.some((r) => r.code === endReason)) f.endReason = endReason;
  const q = params.get("q");
  if (q && q.trim()) f.q = q;
  const callerId = params.get("callerId");
  if (callerId && UUID.test(callerId)) f.callerId = callerId;
  const hostId = params.get("hostId");
  if (hostId && UUID.test(hostId)) f.hostId = hostId;
  return f;
}

/**
 * The query string for the API. Dates are sent as typed, never converted to UTC.
 * A search shorter than 2 characters is not sent at all.
 */
export function filtersToQuery(f: CallFilters): URLSearchParams {
  const query = new URLSearchParams();
  const put = (key: string, value: string | undefined) => {
    if (value) query.set(key, value);
  };
  put("from", f.from);
  put("to", f.to);
  put("status", f.status);
  put("callType", f.callType);
  put("endReason", f.endReason);
  put("callerId", f.callerId);
  put("hostId", f.hostId);
  if (f.q && f.q.trim().length >= MIN_SEARCH_LENGTH) query.set("q", f.q.trim());
  return query;
}

/** "To" must not be before "from". A plain date covers its whole day. */
export function validateRange(f: Pick<CallFilters, "from" | "to">): string | null {
  if (!f.from || !f.to) return null;
  const start = parseIst(f.from.length === 10 ? `${f.from}T00:00` : f.from);
  const end = parseIst(f.to.length === 10 ? `${f.to}T23:59` : f.to);
  return end < start ? "“To” cannot be before “From”." : null;
}
