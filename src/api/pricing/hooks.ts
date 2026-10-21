import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ApiError } from "@/lib/http";
import { pricingApi } from "./api";

export const pricingKeys = {
  all: ["pricing"] as const,
  active: () => [...pricingKeys.all, "active"] as const,
  history: () => [...pricingKeys.all, "history"] as const,
};

export const isNotConfigured = (error: unknown) =>
  error instanceof ApiError && error.code === "PRICING_NOT_CONFIGURED";

export const useActivePricing = () =>
  useQuery({
    queryKey: pricingKeys.active(),
    queryFn: ({ signal }) => pricingApi.get(signal),
    // "Not configured yet" is a normal first-run state, not something to retry.
    retry: (count, error) => !isNotConfigured(error) && count < 2,
  });

export const usePricingHistory = () =>
  useQuery({
    queryKey: pricingKeys.history(),
    queryFn: ({ signal }) => pricingApi.history(signal),
  });

export const useSetPricing = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: pricingApi.set,
    // A new price list changes both the active prices and the history.
    onSuccess: () => qc.invalidateQueries({ queryKey: pricingKeys.all }),
  });
};
