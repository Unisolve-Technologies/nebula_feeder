import { useRef, useState } from "react";
import { IconCalendar } from "@tabler/icons-react";
import type { DateRange } from "react-day-picker";
import { Field, filterHeight, type SelectOption } from "@/components/filters/FilterBits";
import Button from "@/components/ui/button/Button";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent } from "@/components/ui/popover";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { completeRange, dayToDate, rangeText } from "@/lib/dateFilter";
import { cn } from "@/utils";

interface RangeSelectProps {
  id: string;
  /** Shown above the dropdown. Leave out when the screen already says what it is for. */
  label?: string;
  /** The ready-made ranges, plus one option with the value "custom". */
  options: SelectOption[];
  value: string;
  /** The days showing now: they start the calendar and are the text of a custom range. */
  from: string | undefined;
  to: string | undefined;
  onPreset: (value: string) => void;
  onCustom: (range: { from: string; to: string }) => void;
}

/**
 * A dropdown of ready-made date ranges. "Custom" opens a popup with a date range calendar, and
 * the range only changes once Apply is pressed.
 */
export default function RangeSelect({ id, label, options, value, from, to, onPreset, onCustom }: RangeSelectProps) {
  const anchor = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<DateRange | undefined>();

  function openCalendar() {
    setDraft(from ? { from: dayToDate(from), to: dayToDate(to ?? from) } : undefined);
    setOpen(true);
  }

  function choose(next: string) {
    if (next === "custom") {
      openCalendar();
      return;
    }
    setOpen(false);
    onPreset(next);
  }

  const picked = completeRange(draft);
  const custom = value === "custom";

  const control = (
    <>
      <div ref={anchor} className="flex items-center gap-2">
        <Select items={options} value={value} onValueChange={(v) => choose(v ?? options[0].value)}>
          <SelectTrigger id={id} className={cn(filterHeight, custom ? "w-64" : "w-44")}>
            <SelectValue>{custom ? rangeText(from, to) : options.find((o) => o.value === value)?.label}</SelectValue>
          </SelectTrigger>
          <SelectContent alignItemWithTrigger={false}>
            {options.map((o) => (
              <SelectItem key={o.value} value={o.value}>
                {o.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {custom && (
          <button
            type="button"
            aria-label="Change the custom dates"
            title="Change the custom dates"
            onClick={openCalendar}
            className={cn(filterHeight, "flex w-10 items-center justify-center rounded-lg border border-input text-gray-500 hover:bg-gray-50 dark:text-gray-400 dark:hover:bg-white/5")}
          >
            <IconCalendar size={18} />
          </button>
        )}
      </div>

      <Popover open={open} onOpenChange={setOpen}>
        <PopoverContent anchor={anchor} align="start" className="w-auto">
          <Calendar mode="range" numberOfMonths={2} selected={draft} onSelect={setDraft} defaultMonth={draft?.from} />
          <div className="flex items-center justify-between gap-3 border-t border-border pt-3">
            <span className="text-sm text-gray-600 dark:text-gray-300" aria-live="polite">
              {picked ? rangeText(picked.from, picked.to) : "Pick the first day, then the last day"}
            </span>
            <div className="flex gap-2">
              <Button type="button" size="sm" variant="outline" className="!px-3 !py-2" onClick={() => setOpen(false)}>
                Cancel
              </Button>
              <Button
                type="button"
                size="sm"
                className="!px-3 !py-2"
                disabled={!picked}
                onClick={() => {
                  if (picked) onCustom(picked);
                  setOpen(false);
                }}
              >
                Apply
              </Button>
            </div>
          </div>
        </PopoverContent>
      </Popover>
    </>
  );

  return label ? (
    <Field label={label} htmlFor={id}>
      {control}
    </Field>
  ) : (
    control
  );
}
