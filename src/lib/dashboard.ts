// Pure helpers for the admin dashboard. No React and no "@/" imports, so they run under plain Vitest.
// The dashboard shows every number as the server sent it. Nothing is added together here; the one
// exception, by design, is the "answered" percentage of calls.
import { ApiError } from "./http";

const nf = new Intl.NumberFormat("en-IN");

/** A count with Indian grouping: 1,23,456. */
export const countText = (n: number): string => nf.format(n);

export const SECTION_ORDER = ["users", "hosts", "calls", "revenue", "payouts"] as const;
export type SectionKey = (typeof SECTION_ORDER)[number];

/**
 * The sections to draw: the ones the server listed, in the order it listed them, that it also sent
 * data for. The server decides what an account may see, so a section it left out is never drawn.
 */
export function visibleSections(sections: readonly string[] | undefined, has: (key: SectionKey) => boolean): SectionKey[] {
  const known = new Set<string>(SECTION_ORDER);
  return (sections ?? []).filter((s): s is SectionKey => known.has(s) && has(s as SectionKey));
}

/** "75% answered", or "—" when there were no calls. */
export function answeredText(answered: number, calls: number): string {
  if (calls <= 0) return "—";
  return `${Math.round((answered / calls) * 100)}% answered`;
}

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/** "Today, 15 Nov" from the Indian date the server sent. */
export function todayLabel(today: string): string {
  const [, m, d] = today.split("-").map(Number);
  if (!m || !d) return "Today";
  return `Today, ${d} ${MONTHS[m - 1].slice(0, 3)}`;
}

/** "November 2026" from the first day of the Indian month. */
export function monthLabel(monthStart: string): string {
  const [y, m] = monthStart.split("-").map(Number);
  if (!y || !m) return "This month";
  return `${MONTHS[m - 1]} ${y}`;
}

/** Where a tile leads. The host directory is filtered by the live state. */
export const LINKS = {
  applications: "/hosts",
  directory: (presence: "online" | "busy" | "offline") => `/host-directory?presence=${presence}`,
  liveCalls: "/calls?tab=live",
  payouts: "/payouts",
} as const;

export const EMPTY_TEXT = "Nothing to show yet. Your account doesn’t have access to any dashboard sections.";
export const RATE_LIMITED_TEXT = "Too many refreshes. Try again in a minute.";
export const RECONCILE_TEXT = "Wallet totals don’t match the ledger. Money may have moved outside the recorded flows. Tell the developers.";
export const UNUSED_RECHARGE_TIP =
  "Money users paid for and haven’t spent yet. Once spent it becomes host share and platform earnings, so don’t add it to them.";

/** What to say when loading fails. A 401 is handled before this (the session flow signs the admin out). */
export function describeDashboardError(error: unknown): string {
  if (error instanceof ApiError && error.status === 429) return RATE_LIMITED_TEXT;
  return "Couldn’t load the dashboard.";
}

/**
 * Changes whenever the account's access does, so the dashboard reloads and sections appear or go.
 * Order does not matter.
 */
export function accessKey(role: string | undefined, modules: readonly string[], permissions: readonly string[]): string {
  return `${role ?? ""}|${[...modules].sort().join(",")}|${[...permissions].sort().join(",")}`;
}
