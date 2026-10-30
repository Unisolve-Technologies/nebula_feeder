import Button from "@/components/ui/button/Button";
import DateFilter from "@/components/filters/DateFilter";
import { Field, SearchBox, SelectFilter, filterHeight } from "@/components/filters/FilterBits";
import { CALL_STATUSES, END_REASONS, MIN_SEARCH_LENGTH, validateRange, type CallFilters } from "@/lib/calls";
import { formatIstDateTime } from "@/lib/ist";
import { cn } from "@/utils";

type Patch = Partial<Record<keyof CallFilters, string | undefined>>;

interface CallFiltersBarProps {
  filters: CallFilters;
  onChange: (patch: Patch) => void;
  onClear: () => void;
  hasFilters: boolean;
}

/** A date-time from a shared link is not a plain day, so it shows as a removable chip. */
function TimeChip({ label, value, onRemove }: { label: string; value: string; onRemove: () => void }) {
  return (
    <Field label={label}>
      <span className={cn(filterHeight, "inline-flex items-center gap-2 rounded-lg border border-input px-3 text-sm dark:text-white/90")}>
        {formatIstDateTime(value)}
        <button type="button" aria-label="Remove" className="text-gray-400 hover:text-gray-700" onClick={onRemove}>
          ×
        </button>
      </span>
    </Field>
  );
}

const isDateTime = (v?: string) => Boolean(v && v.length > 10);

export default function CallFiltersBar({ filters, onChange, onClear, hasFilters }: CallFiltersBarProps) {
  const rangeError = validateRange(filters);
  const timed = isDateTime(filters.from) || isDateTime(filters.to);

  return (
    <div className="space-y-3 px-5 pb-4">
      <div className="flex flex-wrap items-end gap-3">
        {timed ? (
          <>
            {filters.from && <TimeChip label="From (IST)" value={filters.from} onRemove={() => onChange({ from: undefined })} />}
            {filters.to && <TimeChip label="To (IST)" value={filters.to} onRemove={() => onChange({ to: undefined })} />}
          </>
        ) : (
          <DateFilter id="calls-date" label="Date (IST)" from={filters.from} to={filters.to} onChange={(r) => onChange({ from: r.from, to: r.to })} />
        )}
        <SelectFilter
          id="calls-status"
          label="Status"
          allLabel="Any status"
          value={filters.status}
          options={CALL_STATUSES.map((s) => ({ value: s, label: s[0].toUpperCase() + s.slice(1) }))}
          onChange={(v) => onChange({ status: v })}
        />
        <SelectFilter
          id="calls-type"
          label="Call type"
          allLabel="Audio and video"
          value={filters.callType}
          options={[
            { value: "audio", label: "Audio" },
            { value: "video", label: "Video" },
          ]}
          onChange={(v) => onChange({ callType: v })}
        />
        <SelectFilter
          id="calls-reason"
          label="How it ended"
          allLabel="Any reason"
          value={filters.endReason}
          options={END_REASONS.map((r) => ({ value: r.code, label: r.label }))}
          onChange={(v) => onChange({ endReason: v })}
          className="w-52"
        />
        <SearchBox
          id="calls-search"
          label="Search"
          placeholder="Customer code, phone or host nick name"
          applied={filters.q}
          toQuery={(t) => (t.trim().length >= MIN_SEARCH_LENGTH ? t.trim() : undefined)}
          onApply={(q) => onChange({ q })}
          tooShort={`At least ${MIN_SEARCH_LENGTH} characters.`}
        />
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
