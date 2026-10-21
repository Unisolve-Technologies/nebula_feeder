import { adminApi } from "@/lib/adminApi";
import type { Body, Data } from "../types";

const PATH = "/api/v1/admin/pricing";

export type PriceList = Data<typeof PATH, "get">;
export type PriceHistory = Data<"/api/v1/admin/pricing/history", "get">;
export type PricingInput = Body<typeof PATH, "put">;

export const pricingApi = {
  get: (signal?: AbortSignal) => adminApi<PriceList>(PATH, { signal }),
  history: (signal?: AbortSignal) =>
    adminApi<PriceHistory>(`${PATH}/history?limit=50`, { signal }),
  set: (input: PricingInput) => adminApi<PriceList>(PATH, { method: "PUT", body: input }),
};
