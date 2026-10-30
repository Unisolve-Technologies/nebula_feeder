import { useState } from "react";
import { IconCalendar } from "@tabler/icons-react";
import { Field, filterHeight } from "@/components/filters/FilterBits";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { dateToDay, dayToDate } from "@/lib/dateFilter";
import { formatDate } from "@/lib/format";
import { cn } from "@/utils";

interface DatePickerProps {
  id: string;
  label: string;
  /** The day shown, as YYYY-MM-DD. */
  value: string | undefined;
  onChange: (day: string | undefined) => void;
  /** The last day that can be picked, as YYYY-MM-DD. */
  max?: string;
  placeholder?: string;
}

/** One calendar day: a button showing the day that opens a calendar popup. */
export default function DatePicker({ id, label, value, onChange, max, placeholder = "Pick a date" }: DatePickerProps) {
  const [open, setOpen] = useState(false);
  return (
    <Field label={label} htmlFor={id}>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger
          id={id}
          className={cn(
            filterHeight,
            "flex w-44 items-center justify-between gap-2 rounded-lg border border-input bg-transparent px-4 text-sm shadow-theme-xs outline-none focus-visible:border-brand-300 focus-visible:ring-3 focus-visible:ring-brand-500/10 dark:bg-gray-900",
            value ? "text-gray-800 dark:text-white/90" : "text-gray-400",
          )}
        >
          {value ? formatDate(value) : placeholder}
          <IconCalendar size={16} className="text-gray-500 dark:text-gray-400" aria-hidden />
        </PopoverTrigger>
        <PopoverContent align="start" className="w-auto">
          <Calendar
            mode="single"
            selected={value ? dayToDate(value) : undefined}
            defaultMonth={value ? dayToDate(value) : max ? dayToDate(max) : undefined}
            disabled={max ? { after: dayToDate(max) } : undefined}
            onSelect={(date) => {
              onChange(date ? dateToDay(date) : undefined);
              setOpen(false);
            }}
          />
        </PopoverContent>
      </Popover>
    </Field>
  );
}
