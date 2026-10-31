import { adminApi } from "@/lib/adminApi";
import { CONFIRM_PHRASE } from "@/lib/resetData";
import type { Data } from "../types";

const BASE = "/api/v1/admin/test-data/reset";

export type ResetPreview = Data<typeof BASE, "get">;

export const resetDataApi = {
  /** Changes nothing. */
  preview: (signal?: AbortSignal) => adminApi<ResetPreview>(BASE, { signal }),

  /** Deletes everything the app created, all or nothing. The answer has the preview's shape and says what was deleted. */
  reset: () => adminApi<ResetPreview>(BASE, { method: "POST", body: { confirm: CONFIRM_PHRASE } }),
};
