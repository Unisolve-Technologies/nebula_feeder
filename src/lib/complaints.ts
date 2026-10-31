// Pure helpers for the Complaints screens. No React and no "@/" imports, so they run under plain
// Vitest. Complaint text and phone numbers are sensitive: nothing here puts them in a URL.
import { END_REASONS, formatDuration } from "./calls";
import { ApiError } from "./http";
import { firstDetailMessage } from "./revenue";

// ---------- the queue ----------

export type Tab = "open" | "reviewed" | "all";

/** Open is the work queue, so it is the default; the URL names the other two. */
export function parseTab(v: string | null): Tab {
  return v === "reviewed" || v === "all" ? v : "open";
}

/** The `status` the server expects for a tab; "all" sends none. */
export const statusForTab = (tab: Tab): "open" | "reviewed" | undefined => (tab === "all" ? undefined : tab);

export const REASONS = [
  { value: "misbehavior", label: "Misbehavior" },
  { value: "personal_details", label: "Asked for personal details" },
  { value: "not_answering", label: "Not answering" },
  { value: "inappropriate_content", label: "Inappropriate content" },
  { value: "other", label: "Other" },
] as const;
export type Reason = (typeof REASONS)[number]["value"];

export const parseReason = (v: string | null): Reason | undefined => REASONS.find((r) => r.value === v)?.value;

/** The search needs 2 characters before it fires. */
export const SEARCH_MIN = 2;
export const searchQuery = (typed: string): string | undefined => (typed.trim().length >= SEARCH_MIN ? typed.trim() : undefined);

/**
 * Search text with three or more digits anywhere can be a phone number (people type spaces and dashes
 * between the digits) or a customer code, so it is kept out of the address bar and the browser history.
 * It still works; it just does not survive a reload.
 */
export const looksLikePhone = (q: string): boolean => (q.match(/\d/g)?.length ?? 0) >= 3;

/** What may go in the URL for a search: nothing that looks like a phone number. */
export const urlSafeQuery = (q: string | undefined): string | undefined => (q && !looksLikePhone(q) ? q : undefined);

// ---------- badges ----------

export type Tone = "error" | "warning" | "info" | "success" | "light" | "dark" | "purple";

export function reasonTone(reason: string): Tone {
  switch (reason) {
    case "misbehavior":
      return "error";
    case "personal_details":
      return "warning";
    case "not_answering":
      return "info";
    case "inappropriate_content":
      return "purple";
    default:
      return "light";
  }
}

/** Amber at 2 complaints, red at 3 or more. */
export function countTone(total: number): "warning" | "error" | null {
  if (total >= 3) return "error";
  if (total === 2) return "warning";
  return null;
}

export const COUNT_TIP = "Complaints about this host so far";

export function statusBadge(status: string, outcome: string | null): { label: string; tone: Tone } {
  if (status === "open") return { label: "Open", tone: "warning" };
  if (outcome === "host_suspended") return { label: "Host suspended", tone: "error" };
  if (outcome === "dismissed") return { label: "Dismissed", tone: "light" };
  return { label: "Reviewed", tone: "light" };
}

/** "Dismissed" or "Host suspended" for the decision box. */
export const outcomeLabel = (outcome: string | null): string => (outcome === "host_suspended" ? "Host suspended" : outcome === "dismissed" ? "Dismissed" : "Reviewed");

// ---------- the call, as evidence ----------

/** mm:ss from billed seconds, or an em dash when the call was never billed (never answered). */
export const durationText = (billedSeconds: number | null): string => (billedSeconds === null ? "—" : formatDuration(billedSeconds));

const sentence = (code: string) => {
  const words = code.replace(/_/g, " ").trim();
  return words ? words.charAt(0).toUpperCase() + words.slice(1) : "—";
};

/** How the call ended, in words. An unknown code is made readable instead of shown raw. */
export function endReasonText(code: string | null): string {
  if (!code) return "—";
  return END_REASONS.find((r) => r.code === code)?.label ?? sentence(code);
}

/** The first `max` characters, cut at a word and marked with an ellipsis. */
export function truncate(text: string, max = 80): string {
  const t = text.trim();
  if (t.length <= max) return t;
  const cut = t.slice(0, max);
  const space = cut.lastIndexOf(" ");
  return `${(space > max * 0.6 ? cut.slice(0, space) : cut).trimEnd()}…`;
}

// ---------- the decision ----------

export const NOTE_MIN = 3;
export const NOTE_MAX = 500;

/** A message when the note is unusable, or null. The note is trimmed first. */
export function noteProblem(note: string): string | null {
  const n = note.trim().length;
  return n >= NOTE_MIN && n <= NOTE_MAX ? null : `Write ${NOTE_MIN} to ${NOTE_MAX} characters.`;
}

export const NOTIFY_TEXT = "The person who complained will be notified that it was reviewed, but not what you decided.";
export const SUSPEND_NEEDS_HOSTS = "Suspending a host also needs the Hosts module";

/** The warning in the suspend dialog. A host who is already suspended just gets the complaint closed. */
export function suspendWarning(host: { nickName: string | null; name: string; isSuspended: boolean }): string {
  if (host.isSuspended) return "This host is already suspended. This will just close the complaint.";
  const who = host.nickName ?? host.name;
  return `${who} will go offline immediately and cannot take calls. They are told their account is suspended. You can undo this from the Hosts screen.`;
}

export type DecisionFailure =
  /** Someone else decided first: reload the detail. */
  | { kind: "reviewed"; message: string }
  /** The host is no longer an active host: suspending is impossible, dismissing still works. */
  | { kind: "unavailable"; message: string }
  | { kind: "forbidden"; message: string }
  | { kind: "notFound"; message: string }
  /** The note is wrong: show it under the box. */
  | { kind: "note"; message: string }
  | { kind: "rate"; message: string }
  /** No answer or a server error: do not assume anything, reload the detail. */
  | { kind: "unknown"; message: string }
  | { kind: "other"; message: string };

/** Sorts a failed decision into what the screen should do about it. */
export function describeDecisionError(error: unknown): DecisionFailure {
  if (!(error instanceof ApiError) || error.status === 0 || error.status >= 500) {
    return { kind: "unknown", message: "We couldn’t tell whether that worked. This is what the complaint says now." };
  }
  if (error.status === 409 && error.code === "ALREADY_REVIEWED") return { kind: "reviewed", message: "Someone already decided this complaint." };
  if (error.status === 409 && error.code === "HOST_UNAVAILABLE") {
    return { kind: "unavailable", message: "This person is not an active host any more, so they can’t be suspended. Dismiss the complaint instead." };
  }
  if (error.status === 403) return { kind: "forbidden", message: error.message || "You don’t have permission to do that." };
  if (error.status === 404) return { kind: "notFound", message: "Complaint not found." };
  if (error.status === 422) return { kind: "note", message: firstDetailMessage(error.details) ?? `Write ${NOTE_MIN} to ${NOTE_MAX} characters.` };
  if (error.status === 429) return { kind: "rate", message: "Too many actions, wait a minute." };
  return { kind: "other", message: error.message || "That didn’t work. Please try again." };
}

// ---------- the menu badge ----------

/** The number for the menu badge from a page of up to 100 open complaints. Null hides the badge. */
export function openBadge(count: number, hasMore: boolean): string | null {
  if (hasMore) return "99+";
  return count > 0 ? String(count) : null;
}

export const BADGE_LIMIT = 100;
export const NO_COMPLAINT_ACCESS = "You don’t have access to complaints";
