import { LuPhoneCall, LuVideo } from "react-icons/lu";
import Badge from "@/components/ui/badge/Badge";
import { COUNT_TIP, countTone, reasonTone, statusBadge } from "@/lib/complaints";
import { cn } from "@/utils";

export function ReasonBadge({ reason, label }: { reason: string; label: string }) {
  return (
    <Badge size="sm" color={reasonTone(reason)}>
      {label}
    </Badge>
  );
}

export function StatusBadge({ status, outcome }: { status: string; outcome: string | null }) {
  const b = statusBadge(status, outcome);
  return (
    <Badge size="sm" color={b.tone}>
      {b.label}
    </Badge>
  );
}

/** How many complaints a host has had: amber at 2, red at 3 or more. */
export function TotalComplaints({ total, large = false }: { total: number; large?: boolean }) {
  const tone = countTone(total);
  return (
    <span
      title={COUNT_TIP}
      className={cn(
        "inline-flex items-center justify-center rounded-full font-semibold tabular-nums",
        large ? "min-w-10 px-3 py-1 text-lg" : "min-w-7 px-2 py-0.5 text-sm",
        tone === "error" && "bg-error-50 text-error-700 dark:bg-error-500/15 dark:text-error-400",
        tone === "warning" && "bg-warning-50 text-warning-700 dark:bg-warning-500/15 dark:text-orange-300",
        tone === null && "bg-gray-100 text-gray-700 dark:bg-white/5 dark:text-gray-300",
      )}
    >
      {total}
    </span>
  );
}

export function CallTypeIcon({ type }: { type: string }) {
  const Icon = type === "video" ? LuVideo : LuPhoneCall;
  return <Icon size={16} aria-label={type} className="shrink-0 text-gray-500 dark:text-gray-400" />;
}
