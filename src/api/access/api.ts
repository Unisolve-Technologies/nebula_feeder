import { adminApi } from "@/lib/adminApi";
import { buildQuery } from "@/lib/query";
import type { Body, Data, Query } from "../types";

const ADMINS = "/api/v1/admin/admins";
const STAFF = "/api/v1/admin/staff";
const ROLES = "/api/v1/admin/roles";
const MODULES = "/api/v1/admin/modules";

export type AdminPage = Data<typeof ADMINS, "get">;
export type AdminAccount = AdminPage["items"][number];
export type NewAdmin = Body<typeof ADMINS, "post">;
export type AdminPatch = Body<"/api/v1/admin/admins/{id}", "put">;
export type AdminFilters = Pick<Query<typeof ADMINS, "get">, "status" | "q">;

export type StaffPage = Data<typeof STAFF, "get">;
export type StaffAccount = StaffPage["items"][number];
export type NewStaff = Body<typeof STAFF, "post">;
export type StaffPatch = Body<"/api/v1/admin/staff/{id}", "put">;
export type StaffFilters = Pick<Query<typeof STAFF, "get">, "status" | "adminId" | "q">;

export type RoleList = Data<typeof ROLES, "get">;
export type Role = RoleList["items"][number];
export type NewRole = Body<typeof ROLES, "post">;
export type RolePatch = Body<"/api/v1/admin/roles/{id}", "put">;

export type ModuleCatalog = Data<typeof MODULES, "get">;
export type AccessModule = ModuleCatalog["items"][number];

/** The server's module and permission keys. The catalog endpoints return them as plain strings. */
export type ModuleKey = NewAdmin["modules"][number];
export type PermissionKey = NewRole["permissions"][number];

export type AccountStatus = "active" | "disabled";

export const accessApi = {
  // ----- admins (super admin only) -----
  admins: (f: AdminFilters, cursor: string | undefined, limit: number, signal?: AbortSignal) =>
    adminApi<AdminPage>(`${ADMINS}${buildQuery({ ...f, cursor, limit })}`, { signal }),
  createAdmin: (body: NewAdmin) => adminApi<AdminAccount>(ADMINS, { method: "POST", body }),
  updateAdmin: (id: string, body: AdminPatch) => adminApi<AdminAccount>(`${ADMINS}/${id}`, { method: "PUT", body }),
  setAdminStatus: (id: string, status: AccountStatus) =>
    adminApi<AdminAccount>(`${ADMINS}/${id}/status`, { method: "PATCH", body: { status } }),
  resetAdminPassword: (id: string, newPassword: string) =>
    adminApi<{ reset: boolean }>(`${ADMINS}/${id}/password`, { method: "PUT", body: { newPassword } }),
  deleteAdmin: (id: string) =>
    adminApi<{ deleted: boolean; staffDeleted: number; rolesDeleted: number }>(`${ADMINS}/${id}`, { method: "DELETE" }),

  // ----- staff -----
  staff: (f: StaffFilters, cursor: string | undefined, signal?: AbortSignal) =>
    adminApi<StaffPage>(`${STAFF}${buildQuery({ ...f, cursor, limit: 30 })}`, { signal }),
  createStaff: (body: NewStaff) => adminApi<StaffAccount>(STAFF, { method: "POST", body }),
  updateStaff: (id: string, body: StaffPatch) => adminApi<StaffAccount>(`${STAFF}/${id}`, { method: "PUT", body }),
  setStaffStatus: (id: string, status: AccountStatus) =>
    adminApi<StaffAccount>(`${STAFF}/${id}/status`, { method: "PATCH", body: { status } }),
  resetStaffPassword: (id: string, newPassword: string) =>
    adminApi<{ reset: boolean }>(`${STAFF}/${id}/password`, { method: "PUT", body: { newPassword } }),
  deleteStaff: (id: string) => adminApi<{ deleted: boolean }>(`${STAFF}/${id}`, { method: "DELETE" }),

  // ----- roles and modules (not paged) -----
  roles: (ownerId: string | undefined, signal?: AbortSignal) =>
    adminApi<RoleList>(`${ROLES}${buildQuery({ ownerId })}`, { signal }),
  createRole: (body: NewRole) => adminApi<Role>(ROLES, { method: "POST", body }),
  updateRole: (id: string, body: RolePatch) => adminApi<Role>(`${ROLES}/${id}`, { method: "PUT", body }),
  deleteRole: (id: string) => adminApi<{ deleted: boolean }>(`${ROLES}/${id}`, { method: "DELETE" }),
  modules: (signal?: AbortSignal) => adminApi<ModuleCatalog>(MODULES, { signal }),
};
