import { keepPreviousData, useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  accessApi,
  type AccountStatus,
  type AdminFilters,
  type AdminPatch,
  type NewAdmin,
  type NewRole,
  type NewStaff,
  type RolePatch,
  type StaffFilters,
  type StaffPatch,
} from "./api";

export const accessKeys = {
  all: ["access"] as const,
  admins: (f: AdminFilters) => [...accessKeys.all, "admins", f] as const,
  adminOptions: () => [...accessKeys.all, "admin-options"] as const,
  staff: (f: StaffFilters) => [...accessKeys.all, "staff", f] as const,
  roles: (ownerId?: string) => [...accessKeys.all, "roles", ownerId ?? "mine"] as const,
  modules: () => [...accessKeys.all, "modules"] as const,
};

// ----- reads -----

export const useAdmins = (filters: AdminFilters) =>
  useInfiniteQuery({
    queryKey: accessKeys.admins(filters),
    queryFn: ({ pageParam, signal }) => accessApi.admins(filters, pageParam, 30, signal),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (page) => page.nextCursor ?? undefined,
    placeholderData: keepPreviousData,
    staleTime: Infinity,
    refetchOnWindowFocus: false,
  });

/** Up to 100 admins for a dropdown (the staff filter and the staff form). */
export const useAdminOptions = (enabled: boolean) =>
  useQuery({
    queryKey: accessKeys.adminOptions(),
    queryFn: ({ signal }) => accessApi.admins({}, undefined, 100, signal),
    enabled,
    staleTime: 60_000,
  });

export const useStaff = (filters: StaffFilters) =>
  useInfiniteQuery({
    queryKey: accessKeys.staff(filters),
    queryFn: ({ pageParam, signal }) => accessApi.staff(filters, pageParam, signal),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (page) => page.nextCursor ?? undefined,
    placeholderData: keepPreviousData,
    staleTime: Infinity,
    refetchOnWindowFocus: false,
  });

export const useRoles = (ownerId?: string) =>
  useQuery({
    queryKey: accessKeys.roles(ownerId),
    queryFn: ({ signal }) => accessApi.roles(ownerId, signal),
    staleTime: Infinity,
    refetchOnWindowFocus: false,
  });

export const useModules = () =>
  useQuery({
    queryKey: accessKeys.modules(),
    queryFn: ({ signal }) => accessApi.modules(signal),
    staleTime: 60_000,
  });

// ----- writes -----
// Everything here can change what the other lists show (an admin losing a module changes their staff
// and roles), so a write refreshes every access list. Nothing refreshes by itself otherwise.

function useRefreshAccess() {
  const qc = useQueryClient();
  return () => qc.invalidateQueries({ queryKey: accessKeys.all });
}

export function useAdminMutations() {
  const refresh = useRefreshAccess();
  const settled = { onSettled: refresh };
  return {
    create: useMutation({ mutationFn: (body: NewAdmin) => accessApi.createAdmin(body), ...settled }),
    update: useMutation({ mutationFn: (v: { id: string; body: AdminPatch }) => accessApi.updateAdmin(v.id, v.body), ...settled }),
    setStatus: useMutation({ mutationFn: (v: { id: string; status: AccountStatus }) => accessApi.setAdminStatus(v.id, v.status), ...settled }),
    resetPassword: useMutation({ mutationFn: (v: { id: string; newPassword: string }) => accessApi.resetAdminPassword(v.id, v.newPassword) }),
    remove: useMutation({ mutationFn: (id: string) => accessApi.deleteAdmin(id), ...settled }),
  };
}

export function useStaffMutations() {
  const refresh = useRefreshAccess();
  const settled = { onSettled: refresh };
  return {
    create: useMutation({ mutationFn: (body: NewStaff) => accessApi.createStaff(body), ...settled }),
    update: useMutation({ mutationFn: (v: { id: string; body: StaffPatch }) => accessApi.updateStaff(v.id, v.body), ...settled }),
    setStatus: useMutation({ mutationFn: (v: { id: string; status: AccountStatus }) => accessApi.setStaffStatus(v.id, v.status), ...settled }),
    resetPassword: useMutation({ mutationFn: (v: { id: string; newPassword: string }) => accessApi.resetStaffPassword(v.id, v.newPassword) }),
    remove: useMutation({ mutationFn: (id: string) => accessApi.deleteStaff(id), ...settled }),
  };
}

export function useRoleMutations() {
  const refresh = useRefreshAccess();
  const settled = { onSettled: refresh };
  return {
    create: useMutation({ mutationFn: (body: NewRole) => accessApi.createRole(body), ...settled }),
    update: useMutation({ mutationFn: (v: { id: string; body: RolePatch }) => accessApi.updateRole(v.id, v.body), ...settled }),
    remove: useMutation({ mutationFn: (id: string) => accessApi.deleteRole(id), ...settled }),
  };
}
