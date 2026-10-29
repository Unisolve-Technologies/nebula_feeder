import { useMemo } from "react";
import { useSearchParams } from "react-router";
import {
  DEFAULT_PRESET,
  isIsoDate,
  resolveRange,
  validateRange,
  type DateRange,
  type RangePreset,
} from "@/lib/revenue";

/**
 * The date range of every revenue screen, kept in the URL (?preset=…&from=…&to=…) so it
 * survives a reload and carries from one screen to the next. Other query params are kept.
 */
export function useRevenueRange() {
  const [params, setParams] = useSearchParams();
  const { preset, from, to } = resolveRange(params.get("preset"), params.get("from"), params.get("to"));
  const range = useMemo<DateRange>(() => ({ from, to }), [from, to]);

  const update = (mutate: (next: URLSearchParams) => void) =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        mutate(next);
        return next;
      },
      { replace: true },
    );

  const setPreset = (id: Exclude<RangePreset, "custom">) =>
    update((next) => {
      if (id === DEFAULT_PRESET) next.delete("preset");
      else next.set("preset", id);
      next.delete("from");
      next.delete("to");
    });

  /** Switches to a custom range. Dates that are not both real days are ignored until they are. */
  const setCustom = (customFrom: string, customTo: string) => {
    if (!isIsoDate(customFrom) || !isIsoDate(customTo)) return;
    update((next) => {
      next.set("preset", "custom");
      next.set("from", customFrom);
      next.set("to", customTo);
    });
  };

  /** Opens the custom pickers on the range that is showing now. */
  const startCustom = () => setCustom(range.from, range.to);

  const rangeError = validateRange(from, to);

  return {
    preset,
    range,
    rangeError,
    /** Spread into <RevenueHeader />. */
    controlProps: { preset, range, rangeError, onPreset: setPreset, onCustom: setCustom, onStartCustom: startCustom },
  };
}
