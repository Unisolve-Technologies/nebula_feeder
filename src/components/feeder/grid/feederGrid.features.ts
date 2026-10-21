import {
  columnFilteringFeature,
  columnVisibilityFeature,
  createColumnHelper,
  createFilteredRowModel,
  createPaginatedRowModel,
  createSortedRowModel,
  filterFn_includesString,
  globalFilteringFeature,
  rowPaginationFeature,
  rowSelectionFeature,
  rowSortingFeature,
  sortFn_alphanumeric,
  sortFn_basic,
  tableFeatures,
} from "@tanstack/react-table";
import type { Feeder } from "@/api/feeders";

// Module-scoped so the reference never changes between renders.
// Only what the grid uses is registered; prerequisites precede their slots.
export const feederGridFeatures = tableFeatures({
  columnVisibilityFeature,
  rowSelectionFeature,

  rowSortingFeature,
  sortedRowModel: createSortedRowModel(),
  sortFns: { alphanumeric: sortFn_alphanumeric, basic: sortFn_basic },

  // Global search only: globalFilteringFeature requires column filtering.
  columnFilteringFeature,
  globalFilteringFeature,
  filteredRowModel: createFilteredRowModel(),
  filterFns: { includesString: filterFn_includesString },

  rowPaginationFeature,
  paginatedRowModel: createPaginatedRowModel(),
});

export type FeederGridFeatures = typeof feederGridFeatures;

export const feederColumnHelper = createColumnHelper<
  FeederGridFeatures,
  Feeder
>();
