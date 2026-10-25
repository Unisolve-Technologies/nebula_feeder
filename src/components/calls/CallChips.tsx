import type { ComponentProps } from "react";
import Badge from "@/components/ui/badge/Badge";
import { AudioIcon, VideoIcon } from "@/icons";
import { endedByTone, statusTone, type CallStatus, type CallType, type EndedBy, type Tone } from "@/lib/calls";

type BadgeColor = NonNullable<ComponentProps<typeof Badge>["color"]>;

const TONE_TO_BADGE: Record<Tone, BadgeColor> = {
  blue: "info",
  amber: "warning",
  purple: "purple",
  gray: "light",
  green: "success",
  red: "error",
  orange: "orange",
};

const badgeColor = (tone: Tone): BadgeColor => TONE_TO_BADGE[tone];

/** A badge coloured by a tone name from lib/calls. */
export function ToneBadge({ tone, children }: { tone: Tone; children: React.ReactNode }) {
  return (
    <Badge size="sm" color={badgeColor(tone)}>
      {children}
    </Badge>
  );
}

const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

export function StatusChip({ status }: { status: CallStatus }) {
  return (
    <Badge size="sm" color={badgeColor(statusTone(status))}>
      {cap(status)}
    </Badge>
  );
}

const WHO: Record<EndedBy, string> = { caller: "Caller", host: "Host", system: "System", admin: "Admin" };

/** "Ended by" chip, coloured by who caused it. */
export function EndedByChip({ endedBy }: { endedBy: EndedBy | null }) {
  if (!endedBy) return null;
  return (
    <Badge size="sm" color={badgeColor(endedByTone(endedBy))}>
      {WHO[endedBy]}
    </Badge>
  );
}

export function NetworkIssueBadge() {
  return (
    <Badge size="sm" color="error">
      Network issue
    </Badge>
  );
}

export function CallTypeLabel({ type, period }: { type: CallType; period: "day" | "night" }) {
  const Icon = type === "video" ? VideoIcon : AudioIcon;
  return (
    <span className="inline-flex items-center gap-1.5">
      <Icon className="size-4 fill-current" aria-hidden />
      <span>{type === "video" ? "Video" : "Audio"}</span>
      <Badge size="sm" color={period === "night" ? "dark" : "light"}>
        {period === "night" ? "Night" : "Day"}
      </Badge>
    </span>
  );
}

/** A pulsing dot for calls that are still going. */
export function LiveDot({ label = "Live" }: { label?: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-success-600 dark:text-success-500">
      <span className="relative flex size-2.5">
        <span className="absolute inline-flex size-full animate-ping rounded-full bg-success-500 opacity-60" />
        <span className="relative inline-flex size-2.5 rounded-full bg-success-500" />
      </span>
      {label}
    </span>
  );
}
