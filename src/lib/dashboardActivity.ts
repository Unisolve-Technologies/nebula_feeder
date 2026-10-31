// Pure helpers for the dashboard's charts and recent-activity feed. No React and no "@/" imports,
// so they run under plain Vitest. Every number is shown as the server sent it.
import { formatRupees } from "./format";
import { parseIst, shiftDate } from "./ist";

export type ActivityKind = "call" | "signup" | "payout" | "maintenance";

export interface ActivityItem {
  /** Unique across kinds. */
  id: string;
  kind: ActivityKind;
  /** Epoch ms. */
  at: number;
  title: string;
  detail: string;
  /** Where clicking the row leads. */
  to: string;
}

const MAX_ITEMS = 10;
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const pick = (...values: (string | null | undefined)[]) => values.find((v) => v && v.trim() !== "") ?? "";

// ---------- days for the charts ----------

export const CHART_DAYS = 14;

/** The last `days` Indian days ending on `today` (the server's own idea of today). */
export function chartRange(today: string, days: number = CHART_DAYS): { from: string; to: string } {
  return { from: shiftDate(today, -(days - 1)), to: today };
}

// ---------- feed items ----------

export interface CallRow {
  id: string;
  requestedAt: string;
  status: string;
  caller: { name: string | null; customerCode: string };
  host: { name: string | null; customerCode: string; nickName: string | null };
}

export function callActivity(c: CallRow): ActivityItem {
  return {
    id: `call-${c.id}`,
    kind: "call",
    at: parseIst(c.requestedAt),
    title: `Call ${c.status}`,
    detail: `${pick(c.caller.name, c.caller.customerCode)} → ${pick(c.host.nickName, c.host.name, c.host.customerCode)}`,
    to: `/calls?call=${c.id}`,
  };
}

export interface UserRow {
  id: string;
  customerCode: string;
  name: string | null;
  phone: string;
  joinedAt: string;
}

export function signupActivity(u: UserRow): ActivityItem {
  return {
    id: `signup-${u.id}`,
    kind: "signup",
    at: parseIst(u.joinedAt),
    title: "New user",
    detail: `${pick(u.name, u.customerCode)} · ${u.phone}`,
    to: `/users?q=${encodeURIComponent(u.customerCode)}`,
  };
}

export interface PayoutRow {
  id: string;
  hostName: string | null;
  hostPhone: string | null;
  amount: number;
  paidAt: string;
  status: string;
  reversedAt: string | null;
}

export function payoutActivity(p: PayoutRow): ActivityItem {
  const reversed = p.status === "reversed";
  return {
    id: `payout-${p.id}`,
    kind: "payout",
    // A reversal is the latest thing that happened to a reversed payout.
    at: parseIst(reversed && p.reversedAt ? p.reversedAt : p.paidAt),
    title: reversed ? "Payout reversed" : "Payout paid",
    detail: `${pick(p.hostName, p.hostPhone, "A host")} · ${formatRupees(p.amount)}`,
    to: `/payouts/${p.id}`,
  };
}

export interface MaintenanceRow {
  id: string;
  scope: string;
  action: string;
  at: string;
  title: string | null;
}

const MAINTENANCE_ACTION: Record<string, string> = { enabled: "switched on", disabled: "switched off", updated: "updated" };

export function maintenanceActivity(m: MaintenanceRow): ActivityItem {
  return {
    id: `maintenance-${m.id}`,
    kind: "maintenance",
    at: parseIst(m.at),
    title: `${cap(m.scope)} maintenance ${MAINTENANCE_ACTION[m.action] ?? m.action}`,
    detail: pick(m.title),
    to: `/maintenance?tab=history&scope=${m.scope}`,
  };
}

/** The newest items across every source, newest first. Items without a readable time are left out. */
export function mergeActivity(lists: ActivityItem[][], limit: number = MAX_ITEMS): ActivityItem[] {
  return lists
    .flat()
    .filter((i) => !Number.isNaN(i.at))
    .sort((a, b) => b.at - a.at)
    .slice(0, limit);
}

/** Plain names for the icons' hover text. */
export const KIND_LABEL: Record<ActivityKind, string> = {
  call: "Call",
  signup: "Sign-up",
  payout: "Payout",
  maintenance: "Maintenance",
};
