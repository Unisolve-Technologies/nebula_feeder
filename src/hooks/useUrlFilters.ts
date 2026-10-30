import { useSearchParams } from "react-router";

/**
 * Filters live in the URL query, so a reload or a shared link keeps them.
 * `set` changes one key (empty removes it) without adding a history entry.
 */
export function useUrlFilters() {
  const [params, setParams] = useSearchParams();

  const set = (key: string, value: string | undefined | null) =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (value) next.set(key, value);
        else next.delete(key);
        return next;
      },
      { replace: true },
    );

  /** Changes several keys in one navigation (for a date range). */
  const setMany = (entries: Record<string, string | undefined | null>) =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        for (const [key, value] of Object.entries(entries)) {
          if (value) next.set(key, value);
          else next.delete(key);
        }
        return next;
      },
      { replace: true },
    );

  return { params, set, setMany };
}
