import type { HostStatus } from "@/api/hosts/types";
import Badge from "@/components/ui/badge/Badge";

const statusColor = { pending: "warning", approved: "success", rejected: "error" } as const;

export function HostStatusBadge({ status }: { status: HostStatus }) {
  return (
    <Badge size="sm" color={statusColor[status]}>
      {status[0].toUpperCase() + status.slice(1)}
    </Badge>
  );
}

export function SuspendedBadge() {
  return (
    <Badge size="sm" color="dark">
      Suspended
    </Badge>
  );
}

interface KycBadgesProps {
  isAadharApproved: boolean;
  isPancardApproved: boolean;
  isBankApproved: boolean;
}

/** Aadhaar / PAN / Bank verification at a glance. */
export function KycBadges({ isAadharApproved, isPancardApproved, isBankApproved }: KycBadgesProps) {
  const items = [
    ["Aadhaar", isAadharApproved],
    ["PAN", isPancardApproved],
    ["Bank", isBankApproved],
  ] as const;
  return (
    <div className="flex flex-wrap gap-1.5">
      {items.map(([label, ok]) => (
        <Badge key={label} size="sm" color={ok ? "success" : "light"}>
          {label}
          <span className="sr-only">{ok ? " verified" : " not verified"}</span>
          <span aria-hidden>{ok ? " ✓" : ""}</span>
        </Badge>
      ))}
    </div>
  );
}
