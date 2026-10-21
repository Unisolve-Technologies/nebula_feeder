import {
  useMutation,
  useQuery,
  useQueryClient,
  type QueryKey,
} from "@tanstack/react-query";
import { referenceApi } from "./api";
import { referenceKeys } from "./keys";
import type { GeoState, Language } from "./types";

export const useLanguages = () =>
  useQuery({
    queryKey: referenceKeys.languages(),
    queryFn: ({ signal }) => referenceApi.listLanguages(signal),
  });

export const useStates = () =>
  useQuery({
    queryKey: referenceKeys.states(),
    queryFn: ({ signal }) => referenceApi.listStates(signal),
  });

export const useDistricts = (stateId: string | undefined) =>
  useQuery({
    queryKey: referenceKeys.districts(stateId ?? ""),
    queryFn: ({ signal }) => referenceApi.listDistricts(stateId!, signal),
    enabled: Boolean(stateId),
  });

// Both toggles are the same optimistic flip: patch the cached row, roll back on
// failure, then refetch just that list so the server stays the source of truth.
function useActiveToggle<T extends { id: string; isActive?: boolean }>(
  queryKey: QueryKey,
  request: (id: string, isActive: boolean) => Promise<T>,
) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      request(id, isActive),
    onMutate: async ({ id, isActive }) => {
      await qc.cancelQueries({ queryKey });
      const previous = qc.getQueryData<T[]>(queryKey);
      qc.setQueryData<T[]>(queryKey, (rows) =>
        rows?.map((row) => (row.id === id ? { ...row, isActive } : row)),
      );
      return { previous };
    },
    onError: (_error, _vars, ctx) => qc.setQueryData(queryKey, ctx?.previous),
    onSettled: () => qc.invalidateQueries({ queryKey }),
  });
}

export const useSetLanguageActive = () =>
  useActiveToggle<Language>(referenceKeys.languages(), referenceApi.setLanguageActive);

export const useSetStateActive = () =>
  useActiveToggle<GeoState>(referenceKeys.states(), referenceApi.setStateActive);
