import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { plansApi } from "./api";
import type { NewPlanBody, PlanPatchBody, RuleBody, RulePatchBody } from "./types";

export const planKeys = {
  all: ["plans"] as const,
  lists: () => [...planKeys.all, "list"] as const,
  details: () => [...planKeys.all, "detail"] as const,
  detail: (id: string) => [...planKeys.details(), id] as const,
  claims: (id: string) => [...planKeys.detail(id), "claims"] as const,
};

export const usePlans = () =>
  useQuery({
    queryKey: planKeys.lists(),
    queryFn: ({ signal }) => plansApi.list(signal),
  });

export const usePlan = (id: string) =>
  useQuery({
    queryKey: planKeys.detail(id),
    queryFn: ({ signal }) => plansApi.get(id, signal),
    enabled: Boolean(id),
  });

export const usePlanClaims = (id: string, enabled = true) =>
  useInfiniteQuery({
    queryKey: planKeys.claims(id),
    queryFn: ({ pageParam, signal }) => plansApi.claims(id, pageParam, signal),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (page) => page.nextCursor ?? undefined,
    enabled,
  });

/** After a write we refetch the plan and the list rather than patching the cache by hand. */
function useRefetchPlan() {
  const qc = useQueryClient();
  return (id?: string) =>
    Promise.all([
      qc.invalidateQueries({ queryKey: planKeys.lists() }),
      id ? qc.invalidateQueries({ queryKey: planKeys.detail(id) }) : undefined,
    ]);
}

export const useCreatePlan = () => {
  const refetch = useRefetchPlan();
  return useMutation({
    mutationFn: (body: NewPlanBody) => plansApi.create(body),
    onSuccess: () => refetch(),
  });
};

export const useUpdatePlan = (id: string) => {
  const refetch = useRefetchPlan();
  return useMutation({
    mutationFn: (body: PlanPatchBody) => plansApi.update(id, body),
    // A failed edit (e.g. the plan was just deleted) refetches too, so the screen shows the truth.
    onSettled: () => refetch(id),
  });
};

/** For list rows, where the id is only known when the switch is flipped. */
export const useTogglePlan = () => {
  const refetch = useRefetchPlan();
  return useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      plansApi.update(id, { isActive }),
    onSettled: (_data, _error, { id }) => refetch(id),
  });
};

export const useDeletePlan = (id: string) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => plansApi.remove(id),
    onSuccess: () => {
      qc.removeQueries({ queryKey: planKeys.detail(id) });
      return qc.invalidateQueries({ queryKey: planKeys.lists() });
    },
  });
};

export const useAddRule = (id: string) => {
  const refetch = useRefetchPlan();
  return useMutation({
    mutationFn: (body: RuleBody) => plansApi.addRule(id, body),
    onSuccess: () => refetch(id),
  });
};

export const useUpdateRule = (id: string) => {
  const refetch = useRefetchPlan();
  return useMutation({
    mutationFn: ({ ruleId, body }: { ruleId: string; body: RulePatchBody }) =>
      plansApi.updateRule(id, ruleId, body),
    onSettled: () => refetch(id),
  });
};
