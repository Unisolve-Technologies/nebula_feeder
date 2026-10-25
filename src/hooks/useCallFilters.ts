import { useCallback, useMemo } from "react";
import { useSearchParams } from "react-router";
import { filtersFromParams, type CallFilters } from "@/lib/calls";

const FILTER_KEYS = ["from", "to", "status", "callType", "endReason", "q", "callerId", "hostId"] as const;

/**
 * Call filters live in the URL query string so a filtered view can be shared.
 * Other params (the open call, the active tab) are left alone.
 */
export function useCallFilters() {
  const [params, setParams] = useSearchParams();

  const key = params.toString();
  // eslint-disable-next-line react-hooks/exhaustive-deps -- `key` is the stable form of `params`
  const filters = useMemo(() => filtersFromParams(params), [key]);

  /** Merge a patch; `undefined` or "" removes a filter. */
  const setFilters = useCallback(
    (patch: Partial<Record<keyof CallFilters, string | undefined>>) =>
      setParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          for (const [k, v] of Object.entries(patch)) {
            if (v) next.set(k, v);
            else next.delete(k);
          }
          return next;
        },
        { replace: true },
      ),
    [setParams],
  );

  const clearFilters = useCallback(
    () =>
      setParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          FILTER_KEYS.forEach((k) => next.delete(k));
          return next;
        },
        { replace: true },
      ),
    [setParams],
  );

  const hasFilters = FILTER_KEYS.some((k) => params.has(k));
  return { filters, setFilters, clearFilters, hasFilters, params, setParams };
}
