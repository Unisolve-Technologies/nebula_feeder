// Written by hand and checked against the live OpenAPI spec (GET/PUT /admin/maintenance and
// /admin/maintenance/history). Once the generated client covers them, replace with Data<...> types.
// All times are Indian time (+05:30).
import type { Scope, SwitchItem } from "@/lib/maintenance";

export type { Scope, SwitchItem };

export interface MaintenanceList {
  /** Always three items, in the order app, calls, payments. */
  items: SwitchItem[];
}

export type HistoryAction = "enabled" | "disabled" | "updated";

export interface HistoryItem {
  id: string;
  scope: Scope;
  action: HistoryAction;
  adminId: string;
  enabled: boolean;
  title: string | null;
  message: string | null;
  startsAt: string | null;
  endsAt: string | null;
  at: string;
}

export interface HistoryPage {
  items: HistoryItem[];
  nextCursor: string | null;
}
