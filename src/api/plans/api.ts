import { adminApi } from "@/lib/adminApi";
import { ApiError } from "@/lib/http";
import type {
  ClaimsPage,
  NewPlanBody,
  Plan,
  PlanPatchBody,
  PlanUploadTicket,
  RuleBody,
  RulePatchBody,
} from "./types";

const base = "/api/v1/admin/plans";

export const plansApi = {
  list: (signal?: AbortSignal) => adminApi<Plan[]>(base, { signal }),
  get: (id: string, signal?: AbortSignal) => adminApi<Plan>(`${base}/${id}`, { signal }),
  create: (body: NewPlanBody) => adminApi<Plan>(base, { method: "POST", body }),
  update: (id: string, body: PlanPatchBody) =>
    adminApi<Plan>(`${base}/${id}`, { method: "PATCH", body }),
  remove: (id: string) => adminApi<{ deleted: boolean }>(`${base}/${id}`, { method: "DELETE" }),
  addRule: (id: string, body: RuleBody) =>
    adminApi<Plan>(`${base}/${id}/rules`, { method: "POST", body }),
  updateRule: (id: string, ruleId: string, body: RulePatchBody) =>
    adminApi<Plan>(`${base}/${id}/rules/${ruleId}`, { method: "PATCH", body }),
  claims: (id: string, cursor: string | undefined, signal?: AbortSignal) => {
    const query = new URLSearchParams({ limit: "50" });
    if (cursor) query.set("cursor", cursor);
    return adminApi<ClaimsPage>(`${base}/${id}/claims?${query}`, { signal });
  },

  /** Presigned upload: ask for a ticket, PUT the raw file, return the key to send as planImageKey. */
  async uploadImage(file: File): Promise<string> {
    const ticket = await adminApi<PlanUploadTicket>(`${base}/uploads`, {
      method: "POST",
      body: { contentType: file.type as "image/jpeg" | "image/png" | "image/webp", size: file.size },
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
