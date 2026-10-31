import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { adminApi } from "@/lib/adminApi";
import type { Dashboard } from "./types";

export const dashboardKeys = {
  all: ["dashboard"] as const,
  /** `access` changes when the account's permissions do, so the dashboard reloads and sections appear or go. */
  view: (access: string) => [...dashboardKeys.all, access] as const,
};

export const REFRESH_MS = 60_000;

/**
 * Loads once, then every 60 seconds while the tab is visible (react-query pauses the timer in a
 * hidden tab) and never faster. The old numbers stay on screen if a refresh fails.
 */
export const useDashboard = (access: string) =>
  useQuery({
    queryKey: dashboardKeys.view(access),
    queryFn: ({ signal }) => adminApi<Dashboard>("/api/v1/admin/dashboard", { signal }),
    placeholderData: keepPreviousData,
    staleTime: REFRESH_MS,
    refetchInterval: REFRESH_MS,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: false,
    // A 429 or any 4xx will not change by trying again at once.
    retry: false,
  });
