import { useQueries, useQuery } from "@tanstack/react-query";
import { adminApi } from "@/lib/adminApi";
import {
  callActivity,
  chartRange,
  maintenanceActivity,
  mergeActivity,
  payoutActivity,
  signupActivity,
  type ActivityItem,
} from "@/lib/dashboardActivity";
import { buildQuery } from "@/lib/query";
import type { Data } from "../types";
import { dashboardKeys, REFRESH_MS } from "./hooks";

type Calls = Data<"/api/v1/admin/calls", "get">;
type Users = Data<"/api/v1/admin/users", "get">;
type Payouts = Data<"/api/v1/admin/payouts/history", "get">;
type MaintenanceHistory = Data<"/api/v1/admin/maintenance/history", "get">;
export type DailyTrend = Data<"/api/v1/admin/revenue/daily", "get">;

const FEED_LIMIT = 6;
const base = "/api/v1/admin";

/** Which feeds to load. Each is asked only when the account may see that data. */
export interface ActivitySources {
  calls: boolean;
  users: boolean;
  payouts: boolean;
  maintenance: boolean;
}

/**
 * The newest few of each allowed source, merged into one feed. A source the account may not read is
 * never requested. Refreshes every minute while the tab is visible, like the rest of the dashboard.
 */
export function useRecentActivity(src: ActivitySources) {
  const feed = (kind: string, enabled: boolean, load: (signal?: AbortSignal) => Promise<ActivityItem[]>) => ({
    queryKey: [...dashboardKeys.all, "activity", kind],
    queryFn: ({ signal }: { signal?: AbortSignal }) => load(signal),
    enabled,
    staleTime: REFRESH_MS,
    refetchInterval: REFRESH_MS,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: false,
    retry: false,
  });

  const enabled = [src.calls, src.users, src.payouts, src.maintenance];

  return useQueries({
    queries: [
      feed("calls", src.calls, async (signal) => (await adminApi<Calls>(`${base}/calls${buildQuery({ limit: FEED_LIMIT })}`, { signal })).items.map(callActivity)),
      feed("users", src.users, async (signal) => (await adminApi<Users>(`${base}/users${buildQuery({ limit: FEED_LIMIT })}`, { signal })).items.map(signupActivity)),
      feed("payouts", src.payouts, async (signal) => (await adminApi<Payouts>(`${base}/payouts/history${buildQuery({ limit: FEED_LIMIT })}`, { signal })).items.map(payoutActivity)),
      feed("maintenance", src.maintenance, async (signal) => (await adminApi<MaintenanceHistory>(`${base}/maintenance/history${buildQuery({ limit: FEED_LIMIT })}`, { signal })).items.map(maintenanceActivity)),
    ],
    combine: (results) => {
      const asked = results.filter((_, i) => enabled[i]);
      return {
        items: mergeActivity(results.map((r) => r.data ?? [])),
        /** Nothing has arrived yet from the sources that were asked. */
        isPending: asked.length > 0 && asked.every((r) => r.isPending),
        /** At least one asked source failed (the others still show). */
        failed: asked.some((r) => r.isError),
        asked: asked.length,
      };
    },
  });
}

/** Daily revenue figures for the last 14 days, ending on the server's today. Needs revenue.view. */
export function useDailyTrend(today: string | undefined, enabled: boolean) {
  const range = today ? chartRange(today) : undefined;
  return useQuery({
    queryKey: [...dashboardKeys.all, "daily", range?.from, range?.to],
    queryFn: ({ signal }) => adminApi<DailyTrend>(`${base}/revenue/daily${buildQuery({ ...range, groupBy: "day" })}`, { signal }),
    enabled: enabled && Boolean(range),
    staleTime: REFRESH_MS,
    refetchOnWindowFocus: false,
    retry: false,
  });
}
