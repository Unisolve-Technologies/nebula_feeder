import { keepPreviousData, useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { BADGE_LIMIT, openBadge } from "@/lib/complaints";
import { validateDays } from "@/lib/directory";
import { complaintsApi, type ComplaintDetail, type ComplaintFilters } from "./api";

export const complaintKeys = {
  all: ["complaints"] as const,
  list: (f: ComplaintFilters) => [...complaintKeys.all, "list", f] as const,
  detail: (id: string) => [...complaintKeys.all, "detail", id] as const,
  openCount: () => [...complaintKeys.all, "open-count"] as const,
};

/** The queue. The filters are in the key, so any change starts again from the first page. */
export const useComplaints = (filters: ComplaintFilters) =>
  useInfiniteQuery({
    queryKey: complaintKeys.list(filters),
    queryFn: ({ pageParam, signal }) => complaintsApi.list(filters, pageParam, 20, signal),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (page) => page.nextCursor ?? undefined,
    enabled: validateDays(filters.from, filters.to) === null,
    placeholderData: keepPreviousData,
    staleTime: Infinity,
    refetchOnMount: "always",
    refetchOnWindowFocus: false,
  });

export const useComplaint = (id: string) =>
  useQuery({
    queryKey: complaintKeys.detail(id),
    queryFn: ({ signal }) => complaintsApi.detail(id, signal),
    enabled: Boolean(id),
    staleTime: Infinity,
    refetchOnMount: "always",
    refetchOnWindowFocus: false,
    // A missing complaint will not appear on retry.
    retry: false,
  });

/**
 * The number for the menu badge: up to 100 open complaints, "99+" when there are more. It is read when
 * the screen opens and after a decision, not on a timer (a count endpoint can come later).
 */
export const useOpenComplaintCount = (enabled: boolean) =>
  useQuery({
    queryKey: complaintKeys.openCount(),
    queryFn: async ({ signal }) => {
      const page = await complaintsApi.list({ status: "open" }, undefined, BADGE_LIMIT, signal);
      return openBadge(page.items.length, page.nextCursor !== null);
    },
    enabled,
    staleTime: Infinity,
    refetchOnWindowFocus: false,
    retry: false,
  });

/** Re-reads the menu badge. Called when a complaints screen opens and after a decision. */
export function useRefreshOpenCount() {
  const qc = useQueryClient();
  return () => void qc.invalidateQueries({ queryKey: complaintKeys.openCount() });
}

/** Both decisions answer with the updated detail, which replaces the cached one. */
export function useDecideComplaint(id: string) {
  const qc = useQueryClient();
  const done = (detail: ComplaintDetail) => {
    void qc.invalidateQueries({ queryKey: [...complaintKeys.all, "list"] });
    void qc.invalidateQueries({ queryKey: complaintKeys.openCount() });
    // The host's status and complaint count changed, so other cached complaints are stale (they reload
    // when opened). This complaint's own detail is the answer we just got.
    void qc.invalidateQueries({ queryKey: [...complaintKeys.all, "detail"], refetchType: "none" });
    qc.setQueryData(complaintKeys.detail(id), detail);
  };
  return {
    dismiss: useMutation({ mutationFn: (note: string) => complaintsApi.dismiss(id, note), onSuccess: done }),
    suspend: useMutation({ mutationFn: (note: string) => complaintsApi.suspendHost(id, note), onSuccess: done }),
  };
}
