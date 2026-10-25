import type { Plan } from "@/api/plans/types";
import Badge from "@/components/ui/badge/Badge";
import { formatCoins, formatPlanRupees } from "@/lib/format";
import { formatIstDateTime } from "@/lib/ist";
import { offerStatus } from "@/lib/planOffer";

/** "User pays ₹499 and receives ₹549 worth of coins (+₹50 extra)". */
export function PlanMoneyPreview({ pay, get }: { pay: number; get: number }) {
  const diff = Math.round((get - pay) * 100) / 100;
  const note =
    diff > 0
      ? `+${formatPlanRupees(diff)} extra`
      : diff < 0
        ? `${formatPlanRupees(-diff)} less than paid`
        : "same value";
  return (
    <p
      aria-live="polite"
      className="rounded-lg bg-blue-light-50 px-4 py-3 text-sm text-blue-light-600 dark:bg-blue-light-500/15 dark:text-blue-light-500"
    >
      User pays <strong>{formatPlanRupees(pay)}</strong> and receives{" "}
      <strong>{formatPlanRupees(get)}</strong> worth of coins ({note}) · {formatCoins(get)}
    </p>
  );
}

/** Live / Scheduled / Ended / No active rule / Off, computed from the rules and the IST clock. */
export function OfferStatusBadge({ plan }: { plan: Pick<Plan, "isActive" | "rules"> }) {
  const status = offerStatus(plan);
  switch (status.kind) {
    case "live":
      return <Badge size="sm" color="success">Live</Badge>;
    case "scheduled":
      return (
        <span className="inline-flex flex-wrap items-center gap-1.5">
          <Badge size="sm" color="info">Scheduled</Badge>
          <span className="text-xs text-gray-500 dark:text-gray-400">
            starts {formatIstDateTime(status.startsAt)}
          </span>
        </span>
      );
    case "ended":
      return <Badge size="sm" color="light">Ended</Badge>;
    case "none":
      return <Badge size="sm" color="warning">No active rule</Badge>;
    case "off":
      return <Badge size="sm" color="dark">Off</Badge>;
  }
}

/** Sold + being-paid progress for limited plans; just "N sold" for unlimited ones. */
export function PlanProgress({ plan }: { plan: Plan }) {
  if (plan.claimLimit === null) {
    return <p className="text-sm text-gray-600 dark:text-gray-400">{plan.claimedCount} sold</p>;
  }
  const pct = (n: number) => Math.min(100, (n / plan.claimLimit!) * 100);
  return (
    <div>
      <div
        role="progressbar"
        aria-label="Places taken"
        aria-valuemin={0}
        aria-valuemax={plan.claimLimit}
        aria-valuenow={plan.claimedCount + plan.reservedCount}
        className="flex h-2 overflow-hidden rounded-full bg-gray-100 dark:bg-white/10"
      >
        <div className="bg-brand-500" style={{ width: `${pct(plan.claimedCount)}%` }} />
        <div className="bg-warning-400" style={{ width: `${pct(plan.reservedCount)}%` }} />
      </div>
      <p className="mt-1 text-xs text-gray-600 dark:text-gray-400">
        {plan.claimedCount} sold · {plan.reservedCount} being paid · {plan.placesLeft ?? 0} left of{" "}
        {plan.claimLimit}
      </p>
    </div>
  );
}
