import type { Body, Data } from "../types";

export type HostStatus = "pending" | "approved" | "rejected";
export type HostPage = Data<"/api/v1/admin/hosts", "get">;
export type HostListItem = HostPage["items"][number];
export type HostDetail = Data<"/api/v1/admin/hosts/{userId}", "get">;
/** Unmasked numbers and signed image links. Never cache, log or persist. */
export type HostKyc = Data<"/api/v1/admin/hosts/{userId}/kyc", "get">;
export type HostEditBody = Body<"/api/v1/admin/hosts/{userId}", "patch">;
export type KycReviewBody = Body<"/api/v1/admin/hosts/{userId}/kyc-review", "put">;
export type UploadRequest = Body<"/api/v1/admin/hosts/{userId}/uploads", "post">;
export type UploadPurpose = UploadRequest["purpose"];
export type UploadTicket = Data<"/api/v1/admin/hosts/{userId}/uploads", "post">;
