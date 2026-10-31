import type { Data } from "../types";

// Generated from the OpenAPI spec (npm run api:types). Money is rupees; days are Indian days
// (YYYY-MM-DD); generatedAt is Indian time. A section the account may not see is left out of the
// response, so each one is optional.
export type Dashboard = Data<"/api/v1/admin/dashboard", "get">;

export type UsersSection = NonNullable<Dashboard["users"]>;
export type HostsSection = NonNullable<Dashboard["hosts"]>;
export type CallsSection = NonNullable<Dashboard["calls"]>;
export type RevenueSection = NonNullable<Dashboard["revenue"]>;
export type PayoutsSection = NonNullable<Dashboard["payouts"]>;

export type CallPeriod = CallsSection["today"];
export type RevenuePeriod = RevenueSection["today"];
