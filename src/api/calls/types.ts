import type { Data } from "../types";

export type CallPage = Data<"/api/v1/admin/calls", "get">;
export type CallRow = CallPage["items"][number];
export type CallDetail = Data<"/api/v1/admin/calls/{id}", "get">;
export type CallTimelineEvent = CallDetail["timeline"][number];
export type CallsSummary = Data<"/api/v1/admin/calls/summary", "get">;
