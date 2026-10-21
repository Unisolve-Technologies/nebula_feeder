import {
  keepPreviousData,
  queryOptions,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { feederKeys } from "./keys";
import { feedersApi } from "./source";
import type { Feeder, FeederFilters } from "./types";

export const feederListOptions = (filters: FeederFilters) =>
  queryOptions({
    queryKey: feederKeys.list(filters),
    queryFn: ({ signal }) => feedersApi.list(filters, signal),
    // Keep the old rows on screen while a new filter loads.
    placeholderData: keepPreviousData,
  });

export const feederDetailOptions = (id: string) =>
  queryOptions({
    queryKey: feederKeys.detail(id),
    queryFn: ({ signal }) => feedersApi.get(id, signal),
  });

export const useFeeders = (filters: FeederFilters) =>
  useQuery(feederListOptions(filters));

export const useFeeder = (id: string) => {
  const qc = useQueryClient();
  return useQuery({
    ...feederDetailOptions(id),
    // Seed from any cached list so navigation to detail is instant.
    initialData: () =>
      qc
        .getQueriesData<Feeder[]>({ queryKey: feederKeys.lists() })
        .flatMap(([, rows]) => rows ?? [])
        .find((f) => f.id === id),
    initialDataUpdatedAt: () =>
      qc.getQueryState(feederKeys.lists())?.dataUpdatedAt,
  });
};
