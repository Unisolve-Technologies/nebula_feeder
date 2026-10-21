import { useImperativeHandle, useMemo, useState } from "react";
import type { ReactNode, Ref } from "react";
import {
  columnSizingFeature,
  functionalUpdate,
  rowSelectionFeature,
  rowSortingFeature,
  tableFeatures,
  useTable,
} from "@tanstack/react-table";
import type {
  CellData,
  ColumnDef as TanstackColumnDef,
  CellContext as TanstackCellContext,
  Row as TanstackRow,
  RowData,
  SortingState,
} from "@tanstack/react-table";
import {
  Table,
  TableBody,
  TableCell,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import Pagination from "@/components/ui/pagination/Pagination";
import Checkbox from "@/components/form/input/Checkbox";
import Select from "@/components/form/Select";
import { AngleDownIcon, AngleUpIcon, FileIcon } from "@/icons";
import { cn } from "@/utils";
import Loading from "@/components/common/Loading";
import TableRowSkeleton from "./TableRowSkeleton";

// Sorting and pagination are server-driven (manual), so only these features are registered.
const features = tableFeatures({
  rowSortingFeature,
  rowSelectionFeature,
  columnSizingFeature,
});

type Features = typeof features;

export type ColumnDef<
  T extends RowData,
  V extends CellData = CellData,
> = TanstackColumnDef<Features, T, V>;
export type Row<T extends RowData> = TanstackRow<Features, T>;
export type CellContext<
  T extends RowData,
  V extends CellData = CellData,
> = TanstackCellContext<Features, T, V>;

export type OnSortParam = { order: "asc" | "desc" | ""; key: string | number };

export type DataTableResetHandle = {
  resetSorting: () => void;
  resetSelected: () => void;
};

/** Built-in copy. Override any of it through the `labels` prop. */
export type DataTableLabels = {
  noData: string;
  rowsPerPage: string;
  perPage: (count: number) => string;
  showing: (range: { from: number; to: number; total: number }) => ReactNode;
  previous: string;
  next: string;
};

const defaultLabels: DataTableLabels = {
  noData: "No data found",
  rowsPerPage: "Rows per page",
  perPage: (count) => `${count} / page`,
  showing: ({ from, to, total }) => {
    const b = "font-medium text-gray-800 dark:text-white/90";
    return (
      <>
        Showing <span className={b}>{from}</span> to{" "}
        <span className={b}>{to}</span> of <span className={b}>{total}</span>
      </>
    );
  },
  previous: "Previous",
  next: "Next",
};

type DataTableProps<T extends RowData> = {
  columns: ColumnDef<T>[];
  data?: T[];
  customNoDataIcon?: ReactNode;
  labels?: Partial<DataTableLabels>;
  loading?: boolean;
  noData?: boolean;
  onCheckBoxChange?: (checked: boolean, row: T) => void;
  onIndeterminateCheckBoxChange?: (checked: boolean, rows: Row<T>[]) => void;
  onPaginationChange?: (page: number) => void;
  onSelectChange?: (num: number) => void;
  onSort?: (sort: OnSortParam) => void;
  pageSizes?: number[];
  selectable?: boolean;
  showPagination?: boolean;
  skeletonAvatarColumns?: number[];
  skeletonAvatarClassName?: string;
  pagingData?: {
    total: number;
    pageIndex: number; // 1-based
    pageSize: number;
  };
  checkboxChecked?: (row: T) => boolean;
  indeterminateCheckboxChecked?: (rows: Row<T>[]) => boolean;
  enableRowSelection?: boolean | ((row: Row<T>) => boolean);
  rowClassName?: (row: T, index: number) => string;
  className?: string;
  ref?: Ref<DataTableResetHandle>;
};

// Columns with these ids are centered (serial number, row actions, selection checkbox).
const CENTERED_COLUMN_IDS = ["sno", "actions", "select"];

const DEFAULT_PAGE_SIZES = [10, 25, 50, 100];

const Sorter = ({ sort }: { sort: false | "asc" | "desc" }) => (
  <span className="ms-2 inline-flex flex-col gap-0.5 align-middle">
    <AngleUpIcon
      className={cn(
        "text-gray-300 dark:text-gray-700",
        sort === "asc" && "text-gray-500 dark:text-gray-400",
      )}
    />
    <AngleDownIcon
      className={cn(
        "text-gray-300 dark:text-gray-700",
        sort === "desc" && "text-gray-500 dark:text-gray-400",
      )}
    />
  </span>
);

function DataTable<T extends RowData>(props: DataTableProps<T>) {
  const {
    columns: columnsProp,
    data = [],
    customNoDataIcon,
    labels: labelsProp,
    loading = false,
    noData,
    onCheckBoxChange,
    onIndeterminateCheckBoxChange,
    onPaginationChange,
    onSelectChange,
    onSort,
    pageSizes = DEFAULT_PAGE_SIZES,
    selectable = false,
    showPagination = true,
    skeletonAvatarColumns,
    skeletonAvatarClassName,
    pagingData = { total: 0, pageIndex: 1, pageSize: 10 },
    checkboxChecked,
    indeterminateCheckboxChecked,
    enableRowSelection,
    rowClassName,
    className,
    ref,
  } = props;

  const labels = useMemo(
    () => ({ ...defaultLabels, ...labelsProp }),
    [labelsProp],
  );
  const { pageSize, pageIndex, total } = pagingData;
  const [sorting, setSorting] = useState<SortingState>([]);

  const pageSizeOptions = useMemo(
    () =>
      pageSizes.map((size) => ({
        value: String(size),
        label: labels.perPage(size),
      })),
    [pageSizes, labels],
  );

  const finalColumns = useMemo<ColumnDef<T>[]>(() => {
    if (!selectable) return columnsProp;

    const selectColumn: ColumnDef<T> = {
      id: "select",
      maxSize: 50,
      enableSorting: false,
      header: ({ table }) => {
        const rows = table.getRowModel().rows;
        return (
          <div className="flex justify-center">
            <Checkbox
              checked={
                indeterminateCheckboxChecked
                  ? indeterminateCheckboxChecked(rows)
                  : table.getIsAllRowsSelected()
              }
              indeterminate={table.getIsSomeRowsSelected()}
              onChange={(checked) => {
                table.toggleAllRowsSelected(checked);
                if (!loading) onIndeterminateCheckBoxChange?.(checked, rows);
              }}
            />
          </div>
        );
      },
      cell: ({ row }) => (
        <div className="flex justify-center">
          <Checkbox
            checked={
              checkboxChecked
                ? checkboxChecked(row.original)
                : row.getIsSelected()
            }
            disabled={!row.getCanSelect()}
            indeterminate={row.getIsSomeSelected()}
            onChange={(checked) => {
              row.toggleSelected(checked);
              if (!loading) onCheckBoxChange?.(checked, row.original);
            }}
          />
        </div>
      ),
    };

    return [selectColumn, ...columnsProp];
  }, [
    columnsProp,
    selectable,
    loading,
    checkboxChecked,
    indeterminateCheckboxChecked,
    onCheckBoxChange,
    onIndeterminateCheckBoxChange,
  ]);

  const table = useTable({
    features,
    data,
    columns: finalColumns,
    manualSorting: true,
    enableRowSelection,
    state: { sorting },
    onSortingChange: (updater) => {
      const next = functionalUpdate(updater, sorting);
      setSorting(next);
      const [first] = next;
      onSort?.({
        order: first ? (first.desc ? "desc" : "asc") : "",
        key: first?.id ?? "",
      });
    },
  });

  useImperativeHandle(
    ref,
    () => ({
      resetSorting: () => table.resetSorting(),
      resetSelected: () => table.resetRowSelection(true),
    }),
    [table],
  );

  const handlePaginationChange = (page: number) => {
    if (loading) return;
    table.resetRowSelection(true);
    onPaginationChange?.(page);
  };

  const handlePageSizeChange = (value: string) => {
    if (!loading) onSelectChange?.(Number(value));
  };

  const showSkeleton = loading && data.length === 0;
  const from = total === 0 ? 0 : (pageIndex - 1) * pageSize + 1;
  const to = Math.min(pageIndex * pageSize, total);

  return (
    <Loading type="cover" loading={loading && data.length !== 0}>
      <div className="overflow-hidden rounded-xl border border-gray-200 bg-white dark:border-white/5 dark:bg-white/3">
        <div className="max-w-full overflow-x-auto">
          <Table className={className}>
            <TableHeader className="border-b border-gray-100 dark:border-white/5">
              {table.getHeaderGroups().map((headerGroup) => (
                <TableRow key={headerGroup.id}>
                  {headerGroup.headers.map((header) => {
                    const canSort = header.column.getCanSort();
                    return (
                      <TableCell
                        key={header.id}
                        isHeader
                        colSpan={header.colSpan}
                        className={cn(
                          "px-5 py-3 text-start text-theme-xs font-medium whitespace-nowrap text-gray-500 dark:text-gray-400",
                          CENTERED_COLUMN_IDS.includes(header.id) &&
                            "text-center",
                        )}
                      >
                        {header.isPlaceholder ? null : (
                          <div
                            className={cn(
                              canSort && "cursor-pointer select-none",
                              loading && "pointer-events-none",
                            )}
                            onClick={header.column.getToggleSortingHandler()}
                          >
                            <table.FlexRender header={header} />
                            {canSort && (
                              <Sorter sort={header.column.getIsSorted()} />
                            )}
                          </div>
                        )}
                      </TableCell>
                    );
                  })}
                </TableRow>
              ))}
            </TableHeader>

            {showSkeleton ? (
              <TableRowSkeleton
                columns={finalColumns.length}
                rows={pageSize}
                avatarInColumns={skeletonAvatarColumns}
                avatarClassName={skeletonAvatarClassName}
              />
            ) : (
              <TableBody className="divide-y divide-gray-100 dark:divide-white/5">
                {noData ? (
                  <TableRow>
                    <TableCell
                      colSpan={finalColumns.length}
                      className="px-5 py-10"
                    >
                      <div className="flex flex-col items-center gap-4 text-gray-500 dark:text-gray-400">
                        {customNoDataIcon ?? (
                          <>
                            <FileIcon className="size-12" />
                            <span className="text-theme-sm font-semibold text-gray-800 dark:text-white/90">
                              {labels.noData}
                            </span>
                          </>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ) : (
                  table
                    .getRowModel()
                    .rows.slice(0, pageSize)
                    .map((row) => (
                      <TableRow
                        key={row.id}
                        className={rowClassName?.(row.original, row.index)}
                      >
                        {row.getAllCells().map((cell) => (
                          <TableCell
                            key={cell.id}
                            className={cn(
                              "px-5 py-4 text-start text-theme-sm text-gray-500 sm:px-6 dark:text-gray-400",
                              CENTERED_COLUMN_IDS.includes(cell.column.id) &&
                                "text-center",
                            )}
                            style={{ width: cell.column.getSize() }}
                          >
                            <table.FlexRender cell={cell} />
                          </TableCell>
                        ))}
                      </TableRow>
                    ))
                )}
              </TableBody>
            )}
          </Table>
        </div>

        {showPagination && (
          <div className="flex flex-col items-start justify-between gap-4 border-t border-gray-100 px-5 py-4 sm:flex-row sm:items-center sm:px-6 dark:border-white/5">
            <p className="text-theme-sm text-gray-500 dark:text-gray-400">
              {labels.showing({ from, to, total })}
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-2 text-theme-sm text-gray-500 dark:text-gray-400">
                <span className="whitespace-nowrap">{labels.rowsPerPage}</span>
                <div className="min-w-32">
                  <Select
                    key={pageSize}
                    options={pageSizeOptions}
                    defaultValue={String(pageSize)}
                    onChange={handlePageSizeChange}
                  />
                </div>
              </div>
              <Pagination
                currentPage={pageIndex}
                pageSize={pageSize}
                total={total}
                onChange={handlePaginationChange}
                previousLabel={labels.previous}
                nextLabel={labels.next}
              />
            </div>
          </div>
        )}
      </div>
    </Loading>
  );
}

export default DataTable;
