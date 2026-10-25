import type { Body, Data } from "../types";

export type Plan = Data<"/api/v1/admin/plans", "get">[number];
export type PlanRule = Plan["rules"][number];
export type Audience = PlanRule["audience"];
export type NewPlanBody = Body<"/api/v1/admin/plans", "post">;
export type PlanPatchBody = Body<"/api/v1/admin/plans/{id}", "patch">;
export type RuleBody = Body<"/api/v1/admin/plans/{id}/rules", "post">;
export type RulePatchBody = Body<"/api/v1/admin/plans/{id}/rules/{ruleId}", "patch">;
export type ClaimsPage = Data<"/api/v1/admin/plans/{id}/claims", "get">;
export type Claim = ClaimsPage["items"][number];
export type PlanUploadTicket = Data<"/api/v1/admin/plans/uploads", "post">;
