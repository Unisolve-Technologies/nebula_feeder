import RangeSelect from "@/components/filters/RangeSelect";
import { DATE_PRESETS, presetOf, presetRange } from "@/lib/dateFilter";

interface DateFilterProps {
  id: string;
  label: string;
  from: string | undefined;
  to: string | undefined;
  onChange: (range: { from?: string; to?: string }) => void;
}

/**
 * One dropdown: All, Today, Yesterday, Last 7 days, or Custom date. Custom opens a popup with a
 * date range calendar. The dates live in the URL; the dropdown shows whichever preset they match.
 */
export default function DateFilter({ id, label, from, to, onChange }: DateFilterProps) {
  return (
    <RangeSelect
      id={id}
      label={label}
      options={DATE_PRESETS}
      value={presetOf(from, to)}
      from={from}
      to={to}
      onPreset={(v) => onChange(presetRange(v as (typeof DATE_PRESETS)[number]["value"]))}
      onCustom={onChange}
    />
  );
}
