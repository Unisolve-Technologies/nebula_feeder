import type { FeederFilters } from "./types";

// Hierarchical keys: invalidating a prefix targets everything beneath it.
export const feederKeys = {
  all: ["feeders"] as const,
  lists: () => [...feederKeys.all, "list"] as const,
  list: (filters: FeederFilters) => [...feederKeys.lists(), filters] as const,
  details: () => [...feederKeys.all, "detail"] as const,
  detail: (id: string) => [...feederKeys.details(), id] as const,
};
