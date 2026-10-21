import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { hostsApi } from "./api";
import { hostKeys } from "./keys";
import type { HostEditBody, HostStatus, KycReviewBody } from "./types";

export const useHostList = (status: HostStatus) =>
  useInfiniteQuery({
    queryKey: hostKeys.list(status),
    queryFn: ({ pageParam, signal }) => hostsApi.list(status, pageParam, signal),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (page) => page.nextCursor ?? undefined,
  });

export const useHost = (userId: string) =>
  useQuery({
    queryKey: hostKeys.detail(userId),
    queryFn: ({ signal }) => hostsApi.get(userId, signal),
  });

/**
 * After any write we refetch this host and the lists instead of patching the cache
 * by hand. A failed write refetches too, so a conflict (someone else got there
 * first) shows the host's true state.
 */
function useHostWrite<V>(userId: string, write: (variables: V) => Promise<unknown>) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: write,
    onSettled: () =>
      Promise.all([
        qc.invalidateQueries({ queryKey: hostKeys.detail(userId) }),
        qc.invalidateQueries({ queryKey: hostKeys.lists() }),
      ]),
  });
}

export const useApproveHost = (userId: string) =>
  useHostWrite<void>(userId, () => hostsApi.approve(userId));

export const useRejectHost = (userId: string) =>
  useHostWrite<string>(userId, (reason) => hostsApi.reject(userId, reason));

export const useSuspendHost = (userId: string) =>
  useHostWrite<string | undefined>(userId, (reason) => hostsApi.suspend(userId, reason));

export const useUnsuspendHost = (userId: string) =>
  useHostWrite<void>(userId, () => hostsApi.unsuspend(userId));

export const useReviewKyc = (userId: string) =>
  useHostWrite<KycReviewBody>(userId, (body) => hostsApi.reviewKyc(userId, body));

export const useEditHost = (userId: string) =>
  useHostWrite<HostEditBody>(userId, (body) => hostsApi.edit(userId, body));

/**
 * Unmasked KYC. A mutation, not a query, so nothing is cached or refetched: it
 * runs only when the admin clicks, and the data lives only in this hook's state.
 */
export const useRevealKyc = (userId: string) =>
  useMutation({ mutationFn: () => hostsApi.getKyc(userId), gcTime: 0 });
