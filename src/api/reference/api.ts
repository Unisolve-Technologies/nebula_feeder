import { adminApi } from "@/lib/adminApi";
import type { GeoState, Language } from "./types";

export const referenceApi = {
  listLanguages: (signal?: AbortSignal) =>
    adminApi<Language[]>("/api/v1/admin/languages", { signal }),
  setLanguageActive: (id: string, isActive: boolean) =>
    adminApi<Language>(`/api/v1/admin/languages/${id}`, {
      method: "PATCH",
      body: { isActive },
    }),
  listStates: (signal?: AbortSignal) =>
    adminApi<GeoState[]>("/api/v1/admin/geo/states", { signal }),
  setStateActive: (id: string, isActive: boolean) =>
    adminApi<GeoState>(`/api/v1/admin/geo/states/${id}`, {
      method: "PATCH",
      body: { isActive },
    }),
};
