// Pure helpers for the Host blocks screens. No React and no "@/" imports, so they run under plain
// Vitest. The list shows phone numbers: nothing here puts one in a URL.
import { NOTE_MAX, NOTE_MIN, SEARCH_MIN, noteProblem } from "./complaints";
import { ApiError } from "./http";
import { formatIstDateTime } from "./ist";
import { firstDetailMessage } from "./revenue";

export { NOTE_MAX, NOTE_MIN, SEARCH_MIN, noteProblem };

// ---------- the list ----------

export type Tab = "active" | "removed" | "all";

export const TABS: { id: Tab; label: string }[] = [
  { id: "active", label: "Active" },
  { id: "removed", label: "Lifted" },
  { id: "all", label: "All" },
];

/** Active is the default; the URL names the other two. */
export function parseTab(v: string | null): Tab {
  return v === "removed" || v === "all" ? v : "active";
}

/** What the `state` query parameter takes: active, removed or all. */
export const stateForTab = (tab: Tab): Tab => tab;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const parseUuid = (v: string | null): string | undefined => (v && UUID.test(v.trim()) ? v.trim() : undefined);

/** The list for one host and/or one user, on the All tab, so lifted blocks show too. */
export function blocksLink(ids: { hostId?: string; userId?: string }): string {
  const q = new URLSearchParams({ state: "all" });
  if (ids.hostId) q.set("hostId", ids.hostId);
  if (ids.userId) q.set("userId", ids.userId);
  return `/host-blocks?${q}`;
}

// ---------- labels ----------

export interface Removal {
  at: string | null;
  by: "host" | "admin" | null;
  adminId: string | null;
  note: string | null;
}

export function stateBadge(state: string): { label: string; tone: "success" | "light" } {
  return state === "active" ? { label: "Active", tone: "success" } : { label: "Lifted", tone: "light" };
}

/** Who lifted a block. No "by" means the block closed itself because an account was deleted. */
export function liftedBy(removal: Pick<Removal, "by">): string {
  if (removal.by === "host") return "by host";
  if (removal.by === "admin") return "by admin";
  return "Account deleted";
}

/** "by admin · 05 Nov 2026, 6:00 PM IST", or "Account deleted · …" when no one lifted it. */
export function liftedText(removal: Removal): string {
  const when = removal.at ? formatIstDateTime(removal.at) : "";
  return [liftedBy(removal), when].filter(Boolean).join(" · ");
}

/** The name callers see for a host: the nick name, else the real name. */
export const hostLabel = (host: { nickName: string | null; name: string }): string => host.nickName?.trim() || host.name;

// ---------- lifting ----------

export const NOBODY_NOTIFIED = "Neither of them will be notified.";

/** The dialog text. */
export function liftText(user: { name: string | null; customerCode: string }, host: { nickName: string | null; name: string }): string {
  return `${user.name ?? user.customerCode} will be able to see and call ${hostLabel(host)} again. ${NOBODY_NOTIFIED}`;
}

export const REASON_HINT = "The reason is for admins only. It is kept with the block and in the audit log, and the host and the user never see it.";

export type LiftFailure =
  /** Already lifted: refresh the row. */
  | { kind: "already"; message: string }
  /** The block does not exist: refresh the list. */
  | { kind: "notFound"; message: string }
  | { kind: "forbidden"; message: string }
  /** The reason is wrong: show it under the box. */
  | { kind: "note"; message: string }
  | { kind: "rate"; message: string }
  | { kind: "other"; message: string };

/** Sorts a failed lift into what the screen should do about it. */
export function describeLiftError(error: unknown): LiftFailure {
  if (!(error instanceof ApiError)) return { kind: "other", message: "Couldn’t lift the block. Please try again." };
  if (error.status === 409 && error.code === "ALREADY_REMOVED") return { kind: "already", message: "This block was already lifted." };
  if (error.status === 404) return { kind: "notFound", message: "Block not found." };
  if (error.status === 403) return { kind: "forbidden", message: "You don’t have permission to do this." };
  if (error.status === 422) return { kind: "note", message: firstDetailMessage(error.details) ?? `Write ${NOTE_MIN} to ${NOTE_MAX} characters.` };
  if (error.status === 429) return { kind: "rate", message: "Too many requests. Try again in a minute." };
  return { kind: "other", message: error.message || "Couldn’t lift the block. Please try again." };
}

export const NO_BLOCKS_ACCESS = "You don’t have access to host blocks";
