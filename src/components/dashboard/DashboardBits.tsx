import type { ReactNode } from "react";
import { Link } from "react-router";
import { cn } from "@/utils";

export function SectionCard({ title, aside, children }: { title: string; aside?: ReactNode; children: ReactNode }) {
  return (
    <section aria-label={title} className="rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/3">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-semibold text-gray-800 dark:text-white/90">{title}</h2>
        {aside}
      </div>
      {children}
    </section>
  );
}

/** The headline number of a section. */
export function BigNumber({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-sm text-gray-500 dark:text-gray-400">{label}</p>
      <p className="text-title-md font-semibold text-gray-800 tabular-nums dark:text-white/90">{value}</p>
    </div>
  );
}

const TONE = {
  green: "bg-success-50 text-success-700 dark:bg-success-500/10 dark:text-success-400",
  amber: "bg-warning-50 text-warning-700 dark:bg-warning-500/10 dark:text-orange-300",
  grey: "bg-gray-100 text-gray-700 dark:bg-white/5 dark:text-gray-300",
  plain: "bg-gray-50 text-gray-800 dark:bg-white/5 dark:text-white/90",
} as const;

interface TileProps {
  label: string;
  value: string;
  tone?: keyof typeof TONE;
  /** Makes the whole tile a link. */
  to?: string;
  hint?: string;
}

/** A small figure. With `to` it is a link, so a count leads to the list behind it. */
export function Tile({ label, value, tone = "plain", to, hint }: TileProps) {
  const body = (
    <>
      <span className="block text-xs opacity-80">{label}</span>
      <span className="block text-xl font-semibold tabular-nums">{value}</span>
      {hint && <span className="block text-xs opacity-70">{hint}</span>}
    </>
  );
  const shape = cn("rounded-xl p-3", TONE[tone]);
  return to ? (
    <Link to={to} className={cn(shape, "block transition hover:ring-2 hover:ring-brand-300 focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:outline-none")}>
      {body}
    </Link>
  ) : (
    <div className={shape}>{body}</div>
  );
}

/** A labelled row of tiles. */
export function TileGrid({ children, cols = 3 }: { children: ReactNode; cols?: 2 | 3 | 5 }) {
  return <div className={cn("grid gap-3", cols === 2 && "sm:grid-cols-2", cols === 3 && "grid-cols-2 sm:grid-cols-3", cols === 5 && "grid-cols-2 sm:grid-cols-3 xl:grid-cols-5")}>{children}</div>;
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("animate-pulse rounded-2xl bg-gray-100 dark:bg-white/5", className)} aria-hidden />;
}
