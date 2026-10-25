import { formatIstDateTime, parseIst } from "./ist.ts";

export interface OfferRule {
  startsAt: string | null;
  endsAt: string | null;
  isActive: boolean;
}

export type OfferStatus =
  | { kind: "off" }
  | { kind: "none" }
  | { kind: "live" }
  | { kind: "scheduled"; startsAt: string }
  | { kind: "ended" };

/**
 * Whether a plan is on sale right now, from its rules. A plan is sold while ANY
 * active rule is open; with no active rule it is not sold at all.
 */
export function offerStatus(
  plan: { isActive: boolean; rules: OfferRule[] },
  nowMs: number = Date.now(),
): OfferStatus {
  if (!plan.isActive) return { kind: "off" };
  const active = plan.rules.filter((r) => r.isActive);
  if (active.length === 0) return { kind: "none" };

  const isOpen = (r: OfferRule) =>
    (r.startsAt === null || parseIst(r.startsAt) <= nowMs) &&
    (r.endsAt === null || parseIst(r.endsAt) > nowMs);
  if (active.some(isOpen)) return { kind: "live" };

  const upcoming = active
    .filter((r) => r.startsAt !== null && parseIst(r.startsAt) > nowMs)
    .sort((a, b) => parseIst(a.startsAt!) - parseIst(b.startsAt!));
  if (upcoming.length > 0) return { kind: "scheduled", startsAt: upcoming[0].startsAt! };

  return { kind: "ended" };
}

const AUDIENCE_LABEL = { all: "Everybody", new_users: "New users only" } as const;

/** A rule as one readable sentence, e.g. "New users only - one purchase each - 01 Nov 2026, 12:00 AM IST to 30 Nov 2026, 11:59 PM IST". */
export function describeRule(rule: {
  audience: "all" | "new_users";
  startsAt: string | null;
  endsAt: string | null;
  perUserLimit: number | null;
}): string {
  const parts: string[] = [AUDIENCE_LABEL[rule.audience]];
  if (rule.perUserLimit !== null) {
    parts.push(rule.perUserLimit === 1 ? "one purchase each" : `up to ${rule.perUserLimit} purchases each`);
  }
  if (rule.startsAt && rule.endsAt) {
    parts.push(`${formatIstDateTime(rule.startsAt)} to ${formatIstDateTime(rule.endsAt)}`);
  } else if (rule.startsAt) {
    parts.push(`from ${formatIstDateTime(rule.startsAt)}, no end date`);
  } else if (rule.endsAt) {
    parts.push(`until ${formatIstDateTime(rule.endsAt)}`);
  } else {
    parts.push("no end date");
  }
  return parts.join(" - ");
}
