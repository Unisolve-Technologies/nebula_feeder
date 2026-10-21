import {
  RowCheckbox,
  SelectAllCheckbox,
  SortHeader,
  StatusBadge,
} from "./FeederGridCells";
import { feederColumnHelper } from "./feederGrid.features";

// Module-scoped: columns are a model input and must keep a stable reference.
export const feederColumns = feederColumnHelper.columns([
  feederColumnHelper.display({
    id: "select",
    header: ({ table }) => <SelectAllCheckbox table={table} />,
    cell: ({ row }) => <RowCheckbox row={row} />,
    enableSorting: false,
    enableHiding: false,
  }),
  feederColumnHelper.accessor("name", {
    header: ({ column }) => <SortHeader column={column} labelKey="feeders.columns.name" />,
    cell: (info) => <span className="font-medium">{info.getValue()}</span>,
  }),
  feederColumnHelper.accessor("location", {
    header: ({ column }) => <SortHeader column={column} labelKey="feeders.columns.location" />,
  }),
  feederColumnHelper.accessor("status", {
    header: ({ column }) => <SortHeader column={column} labelKey="feeders.columns.status" />,
    cell: (info) => <StatusBadge status={info.getValue()} />,
  }),
  feederColumnHelper.accessor("levelPct", {
    header: ({ column }) => <SortHeader column={column} labelKey="feeders.columns.level" />,
    cell: (info) => `${info.getValue()}%`,
  }),
  feederColumnHelper.accessor("updatedAt", {
    header: ({ column }) => <SortHeader column={column} labelKey="feeders.grid.updated" />,
    cell: (info) => new Date(info.getValue()).toLocaleString(),
  }),
]);

export const SORTABLE_COLUMN_IDS = ["name", "location", "status", "levelPct", "updatedAt"];
export const SEARCHABLE_COLUMN_IDS = ["name", "location"];
export const COLUMN_LABEL_KEYS: Record<string, string> = {
  name: "feeders.columns.name",
  location: "feeders.columns.location",
  status: "feeders.columns.status",
  levelPct: "feeders.columns.level",
  updatedAt: "feeders.grid.updated",
};
