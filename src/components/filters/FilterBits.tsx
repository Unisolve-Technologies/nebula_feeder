import { useEffect, useEffectEvent, useId, useState, type ReactNode } from "react";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/utils";

/** Filter controls are a little shorter than form fields. */
export const filterHeight = "h-10";

export function Field({ label, htmlFor, children }: { label: string; htmlFor?: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={htmlFor} className="text-xs font-medium text-gray-500 dark:text-gray-400">
        {label}
      </label>
      {children}
    </div>
  );
}

interface SearchBoxProps {
  id: string;
  label: string;
  placeholder: string;
  /** The value already applied (from the URL). */
  applied: string | undefined;
  /** Turns what was typed into the value to apply, or undefined while it is too short. */
  toQuery: (typed: string) => string | undefined;
  /** Cleans the text as it is typed (e.g. digits only). */
  clean?: (typed: string) => string;
  onApply: (value: string | undefined) => void;
  /** Shown while something is typed but is not enough yet. */
  tooShort?: string;
  delayMs?: number;
}

/** A search box that waits for a pause in typing (400 ms) and only applies a long-enough value. */
export function SearchBox({ id, label, placeholder, applied, toQuery, clean, onApply, tooShort, delayMs = 400 }: SearchBoxProps) {
  const [text, setText] = useState(applied ?? "");
  // The applied value changed from outside (e.g. "Clear filters"): show it, unless it is just
  // what the admin typed. Adjusting state while rendering is React's way to follow a prop.
  const [seen, setSeen] = useState(applied);
  if (applied !== seen) {
    setSeen(applied);
    if (toQuery(text) !== applied) setText(applied ?? "");
  }
  const apply = useEffectEvent((typed: string) => {
    const next = toQuery(typed);
    if (next !== applied) onApply(next);
  });

  useEffect(() => {
    const timer = setTimeout(() => apply(text), delayMs);
    return () => clearTimeout(timer);
  }, [text, delayMs]);

  const pending = text.trim() !== "" && toQuery(text) === undefined;
  return (
    <Field label={label} htmlFor={id}>
      <Input
        id={id}
        type="search"
        autoComplete="off"
        className={cn(filterHeight, "w-64 max-w-full")}
        placeholder={placeholder}
        value={text}
        onChange={(e) => setText(clean ? clean(e.target.value) : e.target.value)}
      />
      {pending && tooShort && <span className="text-xs text-gray-500 dark:text-gray-400">{tooShort}</span>}
    </Field>
  );
}

// The select needs a real value for "no filter", so this stands in for it.
const ALL = "__all__";

export interface SelectOption {
  value: string;
  label: string;
}

interface SelectFilterProps {
  id: string;
  label: string;
  value: string | undefined;
  options: SelectOption[];
  /** The "no filter" choice. Pass null for a select that always has a value. */
  allLabel?: string | null;
  onChange: (value: string | undefined) => void;
  className?: string;
}

export function SelectFilter({ id, label, value, options, allLabel = "All", onChange, className }: SelectFilterProps) {
  const items = allLabel === null ? options : [{ value: ALL, label: allLabel }, ...options];
  return (
    <Field label={label} htmlFor={id}>
      <Select items={items} value={value ?? (allLabel === null ? options[0]?.value : ALL)} onValueChange={(v) => onChange(!v || v === ALL ? undefined : v)}>
        <SelectTrigger id={id} className={cn(filterHeight, "w-44", className)}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent alignItemWithTrigger={false}>
          {items.map((o) => (
            <SelectItem key={o.value} value={o.value}>
              {o.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </Field>
  );
}

/** Two or three buttons where one (or none) is selected, e.g. Used / Not used. */
export function ToggleFilter({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string | undefined;
  options: SelectOption[];
  onChange: (value: string | undefined) => void;
}) {
  return (
    <Field label={label}>
      <div role="group" aria-label={label} className={cn(filterHeight, "flex gap-1 rounded-lg bg-gray-100 p-0.5 dark:bg-gray-900")}>
        {options.map((o) => (
          <button
            key={o.value}
            type="button"
            aria-pressed={value === o.value}
            // Pressing the selected button again clears the filter.
            onClick={() => onChange(value === o.value ? undefined : o.value)}
            className={cn(
              "rounded-md px-3 text-sm font-medium",
              value === o.value
                ? "bg-white text-gray-900 shadow-theme-xs dark:bg-gray-800 dark:text-white"
                : "text-gray-500 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white",
            )}
          >
            {o.label}
          </button>
        ))}
      </div>
    </Field>
  );
}

/** A labelled checkbox that sits level with the other filters. */
export function CheckboxFilter({ label, checked, onChange }: { label: string; checked: boolean; onChange: (checked: boolean) => void }) {
  const id = useId();
  return (
    <div className={cn(filterHeight, "flex items-center gap-2")}>
      <Checkbox id={id} checked={checked} onCheckedChange={(c) => onChange(c === true)} />
      <label htmlFor={id} className="text-sm text-gray-700 dark:text-gray-300">
        {label}
      </label>
    </div>
  );
}
