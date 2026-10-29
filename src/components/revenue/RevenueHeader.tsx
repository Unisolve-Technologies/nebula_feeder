import type { ReactNode } from "react";
import { NavLink, useLocation } from "react-router";
import { cardShell } from "@/components/revenue/RevenueBits";
import { PRESETS, type DateRange, type RangePreset } from "@/lib/revenue";
import { cn } from "@/utils";

const TABS = [
  { to: "/revenue", label: "Overview", end: true },
  { to: "/revenue/trends", label: "Trends", end: false },
  { to: "/revenue/plans-hosts", label: "Plans and hosts", end: false },
  { to: "/revenue/bonuses", label: "Bonuses given", end: false },
];

const dateField =
  "h-10 rounded-lg border border-gray-300 bg-transparent px-3 text-sm text-gray-800 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90";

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
  onStartCustom: () => void;
}

function RangeControl({ preset, range, rangeError, serverError, includesToday, onPreset, onCustom, onStartCustom }: RangeControlProps) {
  const message = rangeError ?? serverError;
  return (
    <div className={cn(cardShell, "p-4")}>
      <div className="flex flex-wrap items-end gap-3">
        <div role="group" aria-label="Date range" className="flex flex-wrap gap-1 rounded-lg bg-gray-100 p-0.5 dark:bg-gray-900">
          {PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              aria-pressed={preset === p.id}
              onClick={() => onPreset(p.id)}
              className={cn(
                "rounded-md px-3 py-2 text-sm font-medium",
                preset === p.id
                  ? "bg-white text-gray-900 shadow-theme-xs dark:bg-gray-800 dark:text-white"
                  : "text-gray-500 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white",
              )}
            >
              {p.label}
            </button>
          ))}
          <button
            type="button"
            aria-pressed={preset === "custom"}
            onClick={onStartCustom}
            className={cn(
              "rounded-md px-3 py-2 text-sm font-medium",
              preset === "custom"
                ? "bg-white text-gray-900 shadow-theme-xs dark:bg-gray-800 dark:text-white"
                : "text-gray-500 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white",
            )}
          >
            Custom
          </button>
        </div>

        {preset === "custom" && (
          <>
            <div className="flex flex-col gap-1">
              <label htmlFor="rev-from" className="text-xs font-medium text-gray-500 dark:text-gray-400">From</label>
              <input id="rev-from" type="date" className={dateField} value={range.from} onChange={(e) => onCustom(e.target.value, range.to)} />
            </div>
            <div className="flex flex-col gap-1">
              <label htmlFor="rev-to" className="text-xs font-medium text-gray-500 dark:text-gray-400">To</label>
              <input id="rev-to" type="date" className={dateField} value={range.to} onChange={(e) => onCustom(range.from, e.target.value)} />
            </div>
          </>
        )}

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
