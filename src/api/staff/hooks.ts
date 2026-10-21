import { useInfiniteQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { staffApi, type StaffStatus } from "./api";

export const staffKeys = { all: ["staff"] as const };

export const useStaffList = () =>
  useInfiniteQuery({
    queryKey: staffKeys.all,
    queryFn: ({ pageParam, signal }) => staffApi.list(pageParam, signal),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (page) => page.nextCursor ?? undefined,
  });

export const useCreateStaff = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: staffApi.create,
    onSuccess: () => qc.invalidateQueries({ queryKey: staffKeys.all }),
  });
};

export const useSetStaffStatus = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, status }: { id: string; status: StaffStatus }) =>
      staffApi.setStatus(id, status),
    onSettled: () => qc.invalidateQueries({ queryKey: staffKeys.all }),
  });
};

export const useResetStaffPassword = () =>
  useMutation({
    mutationFn: ({ id, newPassword }: { id: string; newPassword: string }) =>
      staffApi.resetPassword(id, newPassword),
  });
