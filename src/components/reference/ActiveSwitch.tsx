import { cn } from "@/utils";

interface ActiveSwitchProps {
  checked: boolean;
  /** Accessible name, e.g. "Hindi active". */
  label: string;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
  title?: string;
}

/** Controlled on/off switch (the template Switch keeps its own state). */
export default function ActiveSwitch({
  checked,
  label,
  onChange,
  disabled = false,
  title,
}: ActiveSwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      title={title}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn(
        "relative h-6 w-11 shrink-0 rounded-full transition-colors disabled:cursor-not-allowed disabled:opacity-50",
        checked ? "bg-brand-500" : "bg-gray-200 dark:bg-white/10",
      )}
    >
      <span
        className={cn(
          "absolute top-0.5 size-5 rounded-full bg-white shadow-theme-sm transition-all",
          checked ? "start-5.5" : "start-0.5",
        )}
      />
    </button>
  );
}
