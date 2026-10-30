// Pure helpers for the Admins, Staff and Roles screens. No React and no "@/" imports, so they run
// under plain Vitest. The model: a super admin hands MODULES to an admin; an admin builds ROLES from
// their own modules and gives one to each staff member. Staff can only do what their role allows
// AND what their admin still holds.
import { ApiError } from "./http";
import { firstDetailMessage } from "./revenue";

export type Level = "super_admin" | "admin" | "staff";

// ---------- who sees what ----------

/** The Admins screen is for the super admin only. */
export const canManageAdmins = (role: Level | undefined): boolean => role === "super_admin";

/** The Staff and Roles screens are for admins and the super admin. */
export const canManageStaff = (role: Level | undefined): boolean => role === "admin" || role === "super_admin";

// ---------- passwords ----------

export const PASSWORD_MIN = 12;
export const PASSWORD_MAX = 200;

export function validatePassword(password: string): string | null {
  if (password.length < PASSWORD_MIN) return `Use at least ${PASSWORD_MIN} characters.`;
  if (password.length > PASSWORD_MAX) return `Use at most ${PASSWORD_MAX} characters.`;
  return null;
}

// No look-alike characters (0/O, 1/l/I), so a password read out loud is not misheard.
const UPPER = "ABCDEFGHJKLMNPQRSTUVWXYZ";
const LOWER = "abcdefghijkmnopqrstuvwxyz";
const DIGIT = "23456789";
const SYMBOL = "!@#$%^&*-_=+?";
const ALL = UPPER + LOWER + DIGIT + SYMBOL;

/** A random password with at least one of each kind. `random` returns an int in [0, max) and is injectable for tests. */
export function generatePassword(
  length = 16,
  random: (max: number) => number = (max) => {
    // Rejection sampling keeps every character equally likely.
    const limit = Math.floor(0x1_0000_0000 / max) * max;
    const buf = new Uint32Array(1);
    do crypto.getRandomValues(buf);
    while (buf[0] >= limit);
    return buf[0] % max;
  },
): string {
  const size = Math.min(Math.max(length, PASSWORD_MIN), PASSWORD_MAX);
  const pick = (set: string) => set[random(set.length)];
  const chars = [pick(UPPER), pick(LOWER), pick(DIGIT), pick(SYMBOL)];
  while (chars.length < size) chars.push(pick(ALL));
  // Fisher-Yates, so the guaranteed characters are not always first.
  for (let i = chars.length - 1; i > 0; i--) {
    const j = random(i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join("");
}

// ---------- email and names ----------

export const isEmail = (v: string): boolean => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim());

export const NAME_MAX = 80;
export const ROLE_NAME_MIN = 2;
export const ROLE_NAME_MAX = 60;
export const ROLE_DESCRIPTION_MAX = 200;

/** Typed-email confirmation for deleting an admin: case does not matter, spaces around do not count. */
export const emailMatches = (typed: string, email: string): boolean => typed.trim().toLowerCase() === email.trim().toLowerCase();

// ---------- modules and permissions ----------

export interface ModuleLike {
  key: string;
  label: string;
  sensitive: boolean;
  permissions: { key: string; description: string }[];
}

export const SENSITIVE_WARNING = "Anyone with this can read login codes and sign in as any user, including hosts with money";

/** Adds or removes one key, keeping the order stable and never repeating a key. */
export function toggleKey(keys: string[], key: string, on: boolean): string[] {
  const without = keys.filter((k) => k !== key);
  return on ? [...without, key] : without;
}

/** The "Select all non-sensitive" shortcut. Sensitive modules are never selected for the admin. */
export const nonSensitiveKeys = (modules: ModuleLike[]): string[] => modules.filter((m) => !m.sensitive).map((m) => m.key);

/** The module keys that are in `before` but not in `after`. */
export const removedKeys = (before: string[], after: string[]): string[] => before.filter((k) => !after.includes(k));

/** The first few module labels as chips, and how many are left over. */
export function moduleChips(keys: string[], labels: Record<string, string>, show = 3): { shown: string[]; more: number } {
  return { shown: keys.slice(0, show).map((k) => labels[k] ?? k), more: Math.max(0, keys.length - show) };
}

/** Every permission key a set of modules gives. */
export function permissionsOfModules(modules: ModuleLike[], moduleKeys: string[]): string[] {
  const held = new Set(moduleKeys);
  return modules.filter((m) => held.has(m.key)).flatMap((m) => m.permissions.map((p) => p.key));
}

/** A role's permissions cut down to what its admin still holds. `allowed` null means no limit (super admin). */
export function limitedPermissions(rolePermissions: string[], allowed: string[] | null): string[] {
  if (allowed === null) return rolePermissions;
  const ok = new Set(allowed);
  return rolePermissions.filter((p) => ok.has(p));
}

/** Permissions grouped by module for display. Keys no module knows about land under "Other". */
export function groupByModule(modules: ModuleLike[], keys: string[]): { module: string; label: string; sensitive: boolean; items: { key: string; description: string }[] }[] {
  const wanted = new Set(keys);
  const groups = modules
    .map((m) => ({
      module: m.key,
      label: m.label,
      sensitive: m.sensitive,
      items: m.permissions.filter((p) => wanted.has(p.key)),
    }))
    .filter((g) => g.items.length > 0);
  const known = new Set(modules.flatMap((m) => m.permissions.map((p) => p.key)));
  const other = keys.filter((k) => !known.has(k));
  if (other.length > 0) groups.push({ module: "other", label: "Other", sensitive: false, items: other.map((key) => ({ key, description: "" })) });
  return groups;
}

/** Keys that are selected but are not in the catalog (the server refused them, or the admin lost the module). */
export function unavailableKeys(selected: string[], modules: ModuleLike[]): string[] {
  const known = new Set(modules.flatMap((m) => m.permissions.map((p) => p.key)));
  return selected.filter((k) => !known.has(k));
}

// ---------- roles for staff ----------

export interface RoleLike {
  id: string;
  ownerId: string | null;
  isPreset: boolean;
}

/**
 * The roles that suit the chosen admin: that admin's own plus the built-in ones. For staff under
 * the super admin, pass the super admin's own id. An admin gets only their own roles from the server,
 * so for an admin `ownerId` is their own id and nothing is filtered out.
 */
export function rolesForOwner<T extends RoleLike>(roles: T[], ownerId: string | null | undefined): T[] {
  return roles.filter((r) => r.isPreset || (ownerId != null && r.ownerId === ownerId));
}

/** True when the account has no role of its own to give, only built-in ones. */
export const hasOnlyPresets = (roles: RoleLike[]): boolean => roles.every((r) => r.isPreset);

// ---------- chips and badges ----------

export type StatusValue = "active" | "disabled";

export function statusBadge(status: string): { label: string; tone: "success" | "light" } {
  return status === "active" ? { label: "Active", tone: "success" } : { label: "Disabled", tone: "light" };
}

// ---------- messages ----------

const detailsCode = (e: ApiError): string | undefined => (e.details as { code?: string } | undefined)?.code;

export const ROLE_NOT_AVAILABLE_TEXT = "That role belongs to another admin. Choose one of this admin’s roles or a built-in role.";
export const NO_LONGER_ACCESS = "You no longer have access to this";

export interface FieldedError {
  /** Message by field name (email, name, password, roleId, adminId, modules, permissions...). */
  fields: Record<string, string>;
  general?: string;
  /** The row or role no longer exists, so the list should refresh. */
  refresh?: boolean;
}

/** 422 field messages from `details: [{ path, message }]`, keyed by the last part of the path. */
export function fieldMessages(details: unknown): Record<string, string> {
  const out: Record<string, string> = {};
  if (!Array.isArray(details)) return out;
  for (const d of details as { path?: unknown; message?: unknown }[]) {
    const field = typeof d?.path === "string" ? d.path.split(".").pop() : undefined;
    if (field && typeof d.message === "string") out[field] ??= d.message;
  }
  return out;
}

/** Create and edit for admins, staff and roles. */
export function describeSaveError(error: unknown): FieldedError {
  if (!(error instanceof ApiError)) return { fields: {}, general: "Couldn’t save. Please try again." };
  const code = error.code;
  if (error.status === 409 && code === "EMAIL_TAKEN") return { fields: { email: "That email is already used" } };
  if (error.status === 409 && code === "ROLE_NAME_TAKEN") return { fields: { name: "You already have a role with this name" } };
  if (error.status === 400 && detailsCode(error) === "ROLE_NOT_AVAILABLE") return { fields: { roleId: ROLE_NOT_AVAILABLE_TEXT } };
  if (error.status === 422) {
    const fields = fieldMessages(error.details);
    if (Object.keys(fields).length > 0) return { fields };
    return { fields: {}, general: firstDetailMessage(error.details) ?? (error.message || "One of the fields is not valid.") };
  }
  if (error.status === 404) return { fields: {}, general: error.message || "Not found. The list has been refreshed.", refresh: true };
  if (error.status === 429) return { fields: {}, general: "Too many changes, wait a minute" };
  return { fields: {}, general: error.message || "Couldn’t save. Please try again." };
}

/** Disable, enable, reset password and delete on an admin. */
export function describeAdminActionError(error: unknown): { message: string; refresh: boolean } {
  if (error instanceof ApiError) {
    if (error.status === 400) return { message: "You cannot change your own account here", refresh: false };
    if (error.status === 403) return { message: "Super admin accounts cannot be modified here", refresh: false };
    if (error.status === 404) return { message: "Admin not found", refresh: true };
    if (error.status === 429) return { message: "Too many changes, wait a minute", refresh: false };
    return { message: error.message || "That didn’t work. Please try again.", refresh: false };
  }
  return { message: "That didn’t work. Please try again.", refresh: false };
}

/** Disable, enable, reset password and delete on a staff account. */
export function describeStaffActionError(error: unknown): { message: string; refresh: boolean } {
  if (error instanceof ApiError) {
    if (error.status === 404) return { message: "Staff account not found", refresh: true };
    if (error.status === 403) return { message: error.message || "You cannot change this account", refresh: false };
    if (error.status === 429) return { message: "Too many changes, wait a minute", refresh: false };
    return { message: error.message || "That didn’t work. Please try again.", refresh: false };
  }
  return { message: "That didn’t work. Please try again.", refresh: false };
}

export interface RoleDeleteView {
  message: string;
  /** Set when staff still have the role, so the screen can link to them. */
  staffCount?: number;
  refresh: boolean;
}

export function describeRoleDeleteError(error: unknown): RoleDeleteView {
  if (error instanceof ApiError) {
    if (error.status === 409 && error.code === "ROLE_IN_USE") {
      const n = (error.details as { staffCount?: unknown } | undefined)?.staffCount;
      const staffCount = typeof n === "number" ? n : undefined;
      return {
        message: staffCount === undefined ? "Staff still have this role. Give them another role first" : `${staffCount} staff still have this role. Give them another role first`,
        staffCount,
        refresh: true,
      };
    }
    if (error.status === 403) return { message: "Only the super admin can change a built-in role", refresh: false };
    if (error.status === 404) return { message: "Role not found", refresh: true };
    return { message: error.message || "Couldn’t delete the role.", refresh: false };
  }
  return { message: "Couldn’t delete the role.", refresh: false };
}

/** True for a 403 that says the admin tried to hand out permissions they do not hold. */
export const isPermissionsTooBroad = (error: unknown): boolean =>
  error instanceof ApiError && error.status === 403 && /cannot give permissions/i.test(error.message);

export const DELETE_ADMIN_TEXT = (name: string, staffCount: number) =>
  `This deletes ${name}, their ${staffCount} staff accounts and every role they made. They are signed out immediately. To keep a staff member, move them to another admin first.`;

export const REMOVED_MODULES_TEXT = (staffCount: number) =>
  `${staffCount} staff work under this admin. They will lose access to the removed modules immediately.`;
