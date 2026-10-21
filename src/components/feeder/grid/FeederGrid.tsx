import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { useTable } from "@tanstack/react-table";
import { useDeleteFeeder, type Feeder } from "@/api/feeders";
import Input from "@/components/form/input/InputField";
import Button from "@/components/ui/button/Button";
import { PAGE_SIZES, useFeederGridUrlState } from "@/hooks/useFeederGridUrlState";
import {
  COLUMN_LABEL_KEYS,
  SEARCHABLE_COLUMN_IDS,
  SORTABLE_COLUMN_IDS,
  feederColumns,
} from "./feederGrid.columns";
import { feederGridFeatures } from "./feederGrid.features";

interface FeederGridProps {
  /** Must be a stable reference (query data or a module-level fallback). */
  feeders: Feeder[];
}

const getRowId = (row: Feeder) => row.id;
const getColumnCanGlobalFilter = (column: { id: string }) =>
  SEARCHABLE_COLUMN_IDS.includes(column.id);
const initialState = { columnVisibility: { updatedAt: false } };

const ariaSort = (dir: false | "asc" | "desc") =>
  dir === "asc" ? "ascending" : dir === "desc" ? "descending" : "none";

const headCell =
  "px-5 py-3 text-start text-theme-xs font-medium text-gray-500 dark:text-gray-400";
const bodyCell = "px-5 py-4 text-theme-sm text-gray-700 dark:text-gray-300";
const selectClass =
  "h-11 rounded-lg border border-gray-300 bg-transparent px-3 text-sm text-gray-800 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90";

export default function FeederGrid({ feeders }: FeederGridProps) {
  const { t } = useTranslation();
  const remove = useDeleteFeeder();
  // URL owns sorting, search and paging; the table owns selection and visibility.
  const url = useFeederGridUrlState(SORTABLE_COLUMN_IDS);

  const table = useTable(
    {
      features: feederGridFeatures,
      columns: feederColumns,
      data: feeders,
      getRowId,
      initialState,
      state: {
        sorting: url.sorting,
        globalFilter: url.globalFilter,
        pagination: url.pagination,
      },
      onSortingChange: url.onSortingChange,
      onGlobalFilterChange: url.onGlobalFilterChange,
      onPaginationChange: url.onPaginationChange,
      globalFilterFn: "includesString",
      getColumnCanGlobalFilter,
      // The URL decides the page; clamping below handles pages that vanish.
      autoResetPageIndex: false,
    },
    // Owner re-renders for these slices only. Row selection is read through
    // narrow Subscribe boundaries, so ticking a checkbox doesn't re-render rows.
    (state) => ({
      sorting: state.sorting,
      globalFilter: state.globalFilter,
      pagination: state.pagination,
      columnVisibility: state.columnVisibility,
    }),
  );

  const pageCount = table.getPageCount();
  const { pageIndex, pageSize } = table.state.pagination;
  useEffect(() => {
    if (pageCount > 0 && pageIndex >= pageCount) table.setPageIndex(pageCount - 1);
  }, [pageCount, pageIndex, table]);

  const rows = table.getRowModel().rows;
  const filteredTotal = table.getFilteredRowModel().rows.length;
  const visibleColumnCount = table.getVisibleLeafColumns().length;

  const deleteSelected = () => {
    const ids = table.getSelectedRowIds();
    ids.forEach((id) => remove.mutate(id));
    // Selection is independent state; clear ids whose rows are going away.
    table.resetRowSelection(true);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <div className="min-w-48 flex-1">
          <Input
            type="search"
            value={table.state.globalFilter ?? ""}
            onChange={(e) => table.setGlobalFilter(e.target.value)}
            placeholder={t("feeders.searchPlaceholder")}
            aria-label={t("feeders.searchPlaceholder")}
          />
        </div>

        <details className="relative">
          <summary className="inline-flex h-11 cursor-pointer list-none items-center rounded-lg border border-gray-300 px-4 text-sm text-gray-700 dark:border-gray-700 dark:text-gray-400">
            {t("feeders.grid.columns")}
          </summary>
          <ul className="absolute end-0 z-10 mt-2 w-48 space-y-2 rounded-lg border border-gray-200 bg-white p-3 shadow-theme-md dark:border-gray-800 dark:bg-gray-900">
            {table
              .getAllLeafColumns()
              .filter((column) => column.getCanHide())
              .map((column) => (
                <li key={column.id}>
                  <label className="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300">
                    <input
                      type="checkbox"
                      checked={column.getIsVisible()}
                      onChange={column.getToggleVisibilityHandler()}
                    />
                    {t(COLUMN_LABEL_KEYS[column.id] ?? column.id)}
                  </label>
                </li>
              ))}
          </ul>
        </details>
      </div>

      {/* Bulk bar re-renders on selection changes only. */}
      <table.Subscribe selector={(state) => Object.keys(state.rowSelection).length}>
        {(selectedCount) =>
          selectedCount > 0 && (
            <div
              role="status"
              className="flex items-center justify-between gap-3 rounded-lg bg-brand-50 px-4 py-2 text-sm text-brand-600 dark:bg-brand-500/15 dark:text-brand-400"
            >
              <span>{t("feeders.grid.selected", { count: selectedCount })}</span>
              <Button size="sm" variant="outline" className="!px-3 !py-1.5" onClick={deleteSelected}>
                {t("feeders.grid.deleteSelected")}
              </Button>
            </div>
          )
        }
      </table.Subscribe>

      <div className="overflow-x-auto">
        <table className="w-full">
          <caption className="sr-only">{t("feeders.title")}</caption>
          <thead className="border-b border-gray-100 dark:border-white/5">
            {table.getHeaderGroups().map((group) => (
              <tr key={group.id}>
                {group.headers.map((header) => (
                  <th
                    key={header.id}
                    scope="col"
                    aria-sort={
                      header.column.getCanSort() ? ariaSort(header.column.getIsSorted()) : undefined
                    }
                    className={headCell}
                  >
                    {header.isPlaceholder ? null : <table.FlexRender header={header} />}
                  </th>
                ))}
              </tr>
            ))}
          </thead>
          <tbody className="divide-y divide-gray-100 dark:divide-white/5">
            {rows.length === 0 ? (
              <tr>
                <td
                  colSpan={visibleColumnCount}
                  className="px-5 py-10 text-center text-gray-500 dark:text-gray-400"
                >
                  {t("feeders.emptyFiltered")}
                </td>
              </tr>
            ) : (
              rows.map((row) => (
                <tr key={row.id}>
                  {row.getVisibleCells().map((cell) => (
                    <td key={cell.id} className={bodyCell}>
                      <table.FlexRender cell={cell} />
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <nav
        aria-label={t("feeders.grid.pagination")}
        className="flex flex-wrap items-center justify-between gap-3 text-sm text-gray-600 dark:text-gray-400"
      >
        <span>{t("feeders.grid.rowCount", { count: filteredTotal })}</span>
        <div className="flex items-center gap-3">
          <label className="flex items-center gap-2">
            {t("feeders.grid.rowsPerPage")}
            <select
              className={selectClass}
              value={pageSize}
              onChange={(e) => table.setPageSize(Number(e.target.value))}
            >
              {PAGE_SIZES.map((size) => (
                <option key={size} value={size}>
                  {size}
                </option>
              ))}
            </select>
          </label>
          <span aria-live="polite">
            {t("feeders.grid.pageOf", { page: pageIndex + 1, total: Math.max(pageCount, 1) })}
          </span>
          <Button
            size="sm"
            variant="outline"
            className="!px-3 !py-1.5"
            disabled={!table.getCanPreviousPage()}
            onClick={() => table.previousPage()}
          >
            {t("feeders.grid.previous")}
          </Button>
          <Button
            size="sm"
            variant="outline"
            className="!px-3 !py-1.5"
            disabled={!table.getCanNextPage()}
            onClick={() => table.nextPage()}
          >
            {t("feeders.grid.next")}
          </Button>
        </div>
      </nav>
    </div>
  );
}
