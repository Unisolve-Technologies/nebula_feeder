import type { ReactNode } from "react";
import { NavLink, useLocation } from "react-router";
import RangeSelect from "@/components/filters/RangeSelect";
import { cardShell } from "@/components/revenue/RevenueBits";
import { PRESETS, type DateRange, type RangePreset } from "@/lib/revenue";
import { cn } from "@/utils";

const TABS = [
  { to: "/revenue", label: "Overview", end: true },
  { to: "/revenue/trends", label: "Trends", end: false },
  { to: "/revenue/plans-hosts", label: "Plans and hosts", end: false },
  { to: "/revenue/bonuses", label: "Bonuses given", end: false },
];

const RANGE_OPTIONS = [...PRESETS.map((p) => ({ value: p.id, label: p.label })), { value: "custom", label: "Custom date" }];

/** Switches between the revenue screens and keeps the chosen range in the URL. */
function RevenueNav() {
  const { search } = useLocation();
  return (
    <nav aria-label="Revenue screens" className="flex flex-wrap gap-1 border-b border-gray-200 dark:border-gray-800">
      {TABS.map((t) => (
        <NavLink
          key={t.to}
          to={{ pathname: t.to, search }}
          end={t.end}
          className={({ isActive }) =>
            cn(
              "-mb-px border-b-2 px-4 py-2.5 text-sm font-medium",
              isActive
                ? "border-brand-500 text-brand-600 dark:text-brand-400"
                : "border-transparent text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200",
            )
          }
        >
          {t.label}
        </NavLink>
      ))}
    </nav>
  );
}

interface RangeControlProps {
  preset: RangePreset;
  range: DateRange;
  /** Our own check of the dates. */
  rangeError: string | null;
  /** What the backend said about the dates (a 400 or 422). */
  serverError: string | null;
  includesToday?: boolean;
  onPreset: (id: Exclude<RangePreset, "custom">) => void;
  onCustom: (from: string, to: string) => void;
}

function RangeControl({ preset, range, rangeError, serverError, includesToday, onPreset, onCustom }: RangeControlProps) {
  const message = rangeError ?? serverError;
  return (
    <div className={cn(cardShell, "p-4")}>
      <div className="flex flex-wrap items-end gap-3">
        <RangeSelect
          id="rev-range"
          options={RANGE_OPTIONS}
          value={preset}
          from={range.from}
          to={range.to}
          onPreset={(v) => onPreset(v as Exclude<RangePreset, "custom">)}
          onCustom={(r) => onCustom(r.from, r.to)}
        />

        {includesToday && (
          <span className="rounded-full bg-warning-50 px-3 py-1 text-xs font-medium text-warning-700 dark:bg-warning-500/15 dark:text-orange-400">
            Includes today (still in progress)
          </span>
        )}
      </div>
      <p className="mt-2 text-xs text-gray-500 dark:text-gray-400">
        {range.from} to {range.to}, Indian days, both ends included.
      </p>
      {message && (
        <p role="alert" className="mt-2 text-sm text-error-600 dark:text-error-500">
          {message}
        </p>
      )}
    </div>
  );
}

/** The tab strip, the shared date range, and an actions slot (refresh, download). */
export default function RevenueHeader({ actions, ...range }: RangeControlProps & { actions?: ReactNode }) {
  return (
    <div className="mb-6 space-y-4">
      <RevenueNav />
      <RangeControl {...range} />
      {actions && <div className="flex flex-wrap items-center justify-end gap-3">{actions}</div>}
    </div>
  );
}
