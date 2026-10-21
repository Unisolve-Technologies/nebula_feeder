import { Subscribe, type Column, type Row, type Table } from "@tanstack/react-table";
import { useTranslation } from "react-i18next";
import type { Feeder, FeederStatus } from "@/api/feeders";
import Badge from "@/components/ui/badge/Badge";
import type { FeederGridFeatures } from "./feederGrid.features";

const statusColor: Record<FeederStatus, "success" | "error" | "warning"> = {
  online: "success",
  offline: "error",
  maintenance: "warning",
};

const checkboxClass =
  "h-4 w-4 rounded border-gray-300 text-brand-500 focus:ring-brand-500 dark:border-gray-700 dark:bg-gray-900";

type FeederTable = Table<FeederGridFeatures, Feeder>;
type FeederRow = Row<FeederGridFeatures, Feeder>;

export function SortHeader<TValue>({
  column,
  labelKey,
}: {
  column: Column<FeederGridFeatures, Feeder, TValue>;
  labelKey: string;
}) {
  const { t } = useTranslation();
  const sorted = column.getIsSorted();
  return (
    <button
      type="button"
      onClick={column.getToggleSortingHandler()}
      className="inline-flex items-center gap-1 font-medium"
    >
      {t(labelKey)}
      <span aria-hidden className="text-gray-400">
        {sorted === "asc" ? "▲" : sorted === "desc" ? "▼" : "↕"}
      </span>
    </button>
  );
}

export function SelectAllCheckbox({ table }: { table: FeederTable }) {
  const { t } = useTranslation();
  // Narrow boundary: only selection changes re-render this checkbox.
  return (
    <Subscribe source={table.atoms.rowSelection}>
      {() => (
        <input
          type="checkbox"
          className={checkboxClass}
          aria-label={t("feeders.grid.selectPage")}
          checked={table.getIsAllPageRowsSelected()}
          ref={(el) => {
            if (el) el.indeterminate = table.getIsSomePageRowsSelected();
          }}
          onChange={table.getToggleAllPageRowsSelectedHandler()}
        />
      )}
    </Subscribe>
  );
}

export function RowCheckbox({ row }: { row: FeederRow }) {
  const { t } = useTranslation();
  return (
    <Subscribe
      source={row.table.atoms.rowSelection}
      selector={(selection) => Boolean(selection[row.id])}
    >
      {(selected) => (
        <input
          type="checkbox"
          className={checkboxClass}
          aria-label={t("feeders.grid.selectRow", { name: row.original.name })}
          checked={selected}
          // React's change event carries the click's shiftKey for range select.
          onChange={row.getToggleSelectedHandler()}
        />
      )}
    </Subscribe>
  );
}

export function StatusBadge({ status }: { status: FeederStatus }) {
  const { t } = useTranslation();
  return (
    <Badge size="sm" color={statusColor[status]}>
      {t(`feeders.status.${status}`)}
    </Badge>
  );
}
