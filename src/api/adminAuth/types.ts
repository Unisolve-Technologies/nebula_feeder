import type { Body, Data } from "../types";

type LoginPath = "/api/v1/admin/auth/login";

export type AdminLoginInput = Body<LoginPath, "post">;
export type AdminLoginResult = Data<LoginPath, "post">;
export type AdminProfile = AdminLoginResult["admin"];
export type AdminMe = Data<"/api/v1/admin/auth/me", "get">;
export type AdminRole = AdminMe["role"];
export type ChangePasswordInput = Body<"/api/v1/admin/auth/password", "put">;

/** Permission names from the API contract. */
export type Permission =
  | "hosts.view"
  | "hosts.review"
  | "hosts.manage"
  | "hosts.edit"
  | "hosts.kyc"
  | "pricing.view"
  | "pricing.manage"
  | "plans.view"
  | "plans.manage"
  | "calls.view"
  | "calls.manage"
  | "payouts.view"
  | "payouts.manage"
  | "queues.view"
  | "revenue.view"
  | "otp.view"
  | "otp.reveal"
  | "users.view"
  | "blocks.view"
  | "blocks.manage"
  | "complaints.view"
  | "complaints.manage"
  | "maintenance.view"
  | "maintenance.manage"
  | "reference.view"
  | "reference.manage";
