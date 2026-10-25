import { useEffect, useRef } from "react";
import Button from "@/components/ui/button/Button";
import {
  CALL_STATUSES,
  END_REASONS,
  MIN_SEARCH_LENGTH,
  datePresets,
  validateRange,
  type CallFilters,
} from "@/lib/calls";
import { formatIstDateTime } from "@/lib/ist";
import { cn } from "@/utils";

type Patch = Partial<Record<keyof CallFilters, string | undefined>>;

interface CallFiltersBarProps {
  filters: CallFilters;
  onChange: (patch: Patch) => void;
  onClear: () => void;
  hasFilters: boolean;
}

const field =
  "h-10 rounded-lg border border-gray-300 bg-transparent px-3 text-sm text-gray-800 focus:border-brand-300 focus:ring-3 focus:ring-brand-500/10 focus:outline-hidden dark:border-gray-700 dark:bg-gray-900 dark:text-white/90";

const PRESETS = [
  { id: "today", label: "Today" },
  { id: "yesterday", label: "Yesterday" },
  { id: "last7", label: "Last 7 days" },
  { id: "month", label: "This month" },
] as const;

function Labeled({ label, htmlFor, children }: { label: string; htmlFor: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={htmlFor} className="text-xs font-medium text-gray-500 dark:text-gray-400">
        {label}
      </label>
      {children}
    </div>
  );
}

/** A plain date shows a date input; a date-time from a shared link shows as a removable chip. */
function RangeInput({ id, value, onChange }: { id: string; value?: string; onChange: (v?: string) => void }) {
  if (value && value.length > 10) {
    return (
      <span className="inline-flex h-10 items-center gap-2 rounded-lg border border-gray-300 px-3 text-sm dark:border-gray-700 dark:text-white/90">
        {formatIstDateTime(value)}
        <button type="button" aria-label="Remove" className="text-gray-400 hover:text-gray-700" onClick={() => onChange(undefined)}>
          ×
        </button>
      </span>
    );
  }
  return <input id={id} type="date" className={field} value={value ?? ""} onChange={(e) => onChange(e.target.value || undefined)} />;
}

/** Search with a 400 ms debounce. The input is uncontrolled so typing never fights the URL. */
function SearchBox({ value, onCommit }: { value?: string; onCommit: (v?: string) => void }) {
  const ref = useRef<HTMLInputElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  // The URL changed from outside (e.g. "Clear filters"): mirror it into the box, unless the admin is typing.
  useEffect(() => {
    const el = ref.current;
    if (el && document.activeElement !== el && el.value !== (value ?? "")) el.value = value ?? "";
  }, [value]);
  useEffect(() => () => clearTimeout(timer.current), []);

  return (
    <div className="flex flex-col gap-1">
      <label htmlFor="calls-search" className="text-xs font-medium text-gray-500 dark:text-gray-400">
        Search
      </label>
      <input
        id="calls-search"
        ref={ref}
        type="search"
        defaultValue={value ?? ""}
        placeholder="Customer code, phone or host nick name"
        className={cn(field, "w-72 max-w-full")}
        onChange={(e) => {
          const text = e.target.value.trim();
          clearTimeout(timer.current);
          timer.current = setTimeout(() => {
            if (text === "") onCommit(undefined);
            else if (text.length >= MIN_SEARCH_LENGTH) onCommit(text);
          }, 400);
        }}
      />
      <span className="text-xs text-gray-500 dark:text-gray-400">At least {MIN_SEARCH_LENGTH} characters.</span>
    </div>
  );
}

export default function CallFiltersBar({ filters, onChange, onClear, hasFilters }: CallFiltersBarProps) {
  const presets = datePresets();
  const rangeError = validateRange(filters);

  return (
    <div className="space-y-3 px-5 pb-4">
      <div className="flex flex-wrap items-end gap-3">
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Date presets (Indian time)">
          {PRESETS.map((p) => {
            const range = presets[p.id];
            const active = filters.from === range.from && filters.to === range.to;
            return (
              <button
                key={p.id}
                type="button"
                aria-pressed={active}
                onClick={() => onChange({ from: range.from, to: range.to })}
                className={cn(
                  "h-10 rounded-lg border px-3 text-sm transition",
                  active
                    ? "border-brand-500 bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-400"
                    : "border-gray-300 text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-white/5",
                )}
              >
                {p.label}
              </button>
            );
          })}
        </div>
        <Labeled label="From (IST)" htmlFor="calls-from">
          <RangeInput id="calls-from" value={filters.from} onChange={(v) => onChange({ from: v })} />
        </Labeled>
        <Labeled label="To (IST)" htmlFor="calls-to">
          <RangeInput id="calls-to" value={filters.to} onChange={(v) => onChange({ to: v })} />
        </Labeled>
      </div>

      <div className="flex flex-wrap items-end gap-3">
        <Labeled label="Status" htmlFor="calls-status">
          <select id="calls-status" className={field} value={filters.status ?? ""} onChange={(e) => onChange({ status: e.target.value || undefined })}>
            <option value="">Any status</option>
            {CALL_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s[0].toUpperCase() + s.slice(1)}
              </option>
            ))}
          </select>
        </Labeled>
        <Labeled label="Call type" htmlFor="calls-type">
          <select id="calls-type" className={field} value={filters.callType ?? ""} onChange={(e) => onChange({ callType: e.target.value || undefined })}>
            <option value="">Audio and video</option>
            <option value="audio">Audio</option>
            <option value="video">Video</option>
          </select>
        </Labeled>
        <Labeled label="How it ended" htmlFor="calls-reason">
          <select id="calls-reason" className={field} value={filters.endReason ?? ""} onChange={(e) => onChange({ endReason: e.target.value || undefined })}>
            <option value="">Any reason</option>
            {END_REASONS.map((r) => (
              <option key={r.code} value={r.code}>
                {r.label}
              </option>
            ))}
          </select>
        </Labeled>
        <SearchBox value={filters.q} onCommit={(q) => onChange({ q })} />
        {hasFilters && (
          <Button type="button" size="sm" variant="outline" className="!px-3 !py-2.5" onClick={onClear}>
            Clear filters
          </Button>
        )}
      </div>

      {(filters.callerId || filters.hostId) && (
        <div className="flex flex-wrap gap-2">
          {filters.callerId && (
            <Chip label={`Caller ${filters.callerId.slice(0, 8)}…`} onRemove={() => onChange({ callerId: undefined })} />
          )}
          {filters.hostId && (
            <Chip label={`Host ${filters.hostId.slice(0, 8)}…`} onRemove={() => onChange({ hostId: undefined })} />
          )}
        </div>
      )}

      {rangeError && (
        <p role="alert" className="text-sm text-error-600 dark:text-error-500">
          {rangeError}
        </p>
      )}
    </div>
  );
}

function Chip({ label, onRemove }: { label: string; onRemove: () => void }) {
  return (
    <span className="inline-flex items-center gap-2 rounded-full bg-gray-100 px-3 py-1 text-xs text-gray-700 dark:bg-white/5 dark:text-gray-300">
      {label}
      <button type="button" aria-label={`Remove filter ${label}`} className="text-gray-400 hover:text-gray-700 dark:hover:text-white" onClick={onRemove}>
        ×
      </button>
    </span>
  );
}
