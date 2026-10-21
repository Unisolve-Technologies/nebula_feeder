import { adminApi } from "@/lib/adminApi";
import { ApiError } from "@/lib/http";
import type {
  HostDetail,
  HostEditBody,
  HostKyc,
  HostPage,
  HostStatus,
  KycReviewBody,
  UploadPurpose,
  UploadTicket,
} from "./types";

const base = "/api/v1/admin/hosts";

export const hostsApi = {
  list: (status: HostStatus, cursor: string | undefined, signal?: AbortSignal) => {
    const query = new URLSearchParams({ status, limit: "20" });
    if (cursor) query.set("cursor", cursor);
    return adminApi<HostPage>(`${base}?${query}`, { signal });
  },
  get: (userId: string, signal?: AbortSignal) =>
    adminApi<HostDetail>(`${base}/${userId}`, { signal }),
  approve: (userId: string) =>
    adminApi<HostDetail>(`${base}/${userId}/approve`, { method: "POST" }),
  reject: (userId: string, reason: string) =>
    adminApi<HostDetail>(`${base}/${userId}/reject`, { method: "POST", body: { reason } }),
  suspend: (userId: string, reason?: string) =>
    adminApi<HostDetail>(`${base}/${userId}/suspend`, {
      method: "POST",
      body: reason ? { reason } : {},
    }),
  unsuspend: (userId: string) =>
    adminApi<HostDetail>(`${base}/${userId}/unsuspend`, { method: "POST" }),
  reviewKyc: (userId: string, body: KycReviewBody) =>
    adminApi<HostDetail>(`${base}/${userId}/kyc-review`, { method: "PUT", body }),
  edit: (userId: string, body: HostEditBody) =>
    adminApi<HostDetail>(`${base}/${userId}`, { method: "PATCH", body }),
  /** Audited and rate-limited. Call only on an explicit admin action. */
  getKyc: (userId: string) => adminApi<HostKyc>(`${base}/${userId}/kyc`),

  /** Presigned upload: ask for a ticket, PUT the raw file, return the key to send in the PATCH. */
  async uploadFile(userId: string, purpose: UploadPurpose, file: File): Promise<string> {
    const ticket = await adminApi<UploadTicket>(`${base}/${userId}/uploads`, {
      method: "POST",
      body: { purpose, contentType: file.type, size: file.size },
    });
    // Straight to storage: no Authorization header here.
    const res = await fetch(ticket.uploadUrl, {
      method: "PUT",
      headers: ticket.headers as Record<string, string>,
      body: file,
    });
    if (!res.ok) throw new ApiError(res.status, "Upload failed", { code: "UPLOAD_FAILED" });
    return ticket.key;
  },
};
