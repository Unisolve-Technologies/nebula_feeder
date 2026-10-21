import { useCallback, useMemo } from "react";
import { useSearchParams } from "react-router";
import type { PaginationState, SortingState, Updater } from "@tanstack/react-table";

export const PAGE_SIZES = [10, 25, 50] as const;
const DEFAULT_PAGE_SIZE = PAGE_SIZES[0];

// URL shape: ?q=barn&sort=name:asc,levelPct:desc&page=2&size=25
// Defaults are omitted so the canonical URL stays clean. Only these three
// slices are URL-owned; selection and column visibility stay in the table.
interface UrlState {
  sorting: SortingState;
  globalFilter: string;
  pagination: PaginationState;
}

const resolve = <T>(updater: Updater<T>, prev: T): T =>
  typeof updater === "function" ? (updater as (old: T) => T)(prev) : updater;

function parse(params: URLSearchParams, sortableIds: string[]): UrlState {
  const sorting: SortingState = (params.get("sort") ?? "")
    .split(",")
    .map((part) => part.split(":"))
    .filter(([id, dir]) => sortableIds.includes(id) && (dir === "asc" || dir === "desc"))
    .map(([id, dir]) => ({ id, desc: dir === "desc" }));

  const size = Number(params.get("size"));
  const page = Number(params.get("page"));
  return {
    sorting,
    globalFilter: params.get("q") ?? "",
    pagination: {
      pageSize: (PAGE_SIZES as readonly number[]).includes(size) ? size : DEFAULT_PAGE_SIZE,
      pageIndex: Number.isInteger(page) && page > 1 ? page - 1 : 0,
    },
  };
}

function write(params: URLSearchParams, next: UrlState) {
  const set = (key: string, value: string | null) =>
    value ? params.set(key, value) : params.delete(key);

  set("q", next.globalFilter || null);
  set(
    "sort",
    next.sorting.map((s) => `${s.id}:${s.desc ? "desc" : "asc"}`).join(",") || null,
  );
  set("page", next.pagination.pageIndex > 0 ? String(next.pagination.pageIndex + 1) : null);
  set(
    "size",
    next.pagination.pageSize !== DEFAULT_PAGE_SIZE ? String(next.pagination.pageSize) : null,
  );
}

export function useFeederGridUrlState(sortableIds: string[]) {
  const [searchParams, setSearchParams] = useSearchParams();

  // Parse only when the URL really changes so table inputs stay referentially stable.
  const key = searchParams.toString();
  const state = useMemo(
    () => parse(new URLSearchParams(key), sortableIds),
    [key, sortableIds],
  );

  // Functional update against the latest URL, so rapid changes never clobber each other.
  const update = useCallback(
    (change: (prev: UrlState) => UrlState) =>
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          write(next, change(parse(prev, sortableIds)));
          return next;
        },
        { replace: true },
      ),
    [setSearchParams, sortableIds],
  );

  const onSortingChange = useCallback(
    (updater: Updater<SortingState>) =>
      update((s) => ({
        ...s,
        sorting: resolve(updater, s.sorting),
        pagination: { ...s.pagination, pageIndex: 0 },
      })),
    [update],
  );

  const onGlobalFilterChange = useCallback(
    (updater: Updater<string>) =>
      update((s) => ({
        ...s,
        globalFilter: resolve(updater, s.globalFilter) ?? "",
        pagination: { ...s.pagination, pageIndex: 0 },
      })),
    [update],
  );

  const onPaginationChange = useCallback(
    (updater: Updater<PaginationState>) =>
      update((s) => ({ ...s, pagination: resolve(updater, s.pagination) })),
    [update],
  );

  return { ...state, onSortingChange, onGlobalFilterChange, onPaginationChange };
}
