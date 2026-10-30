import { describe, expect, test } from "vitest";
import { ApiError } from "./http";
import {
  canManageAdmins,
  canManageStaff,
  describeAdminActionError,
  describeRoleDeleteError,
  describeSaveError,
  describeStaffActionError,
  emailMatches,
  generatePassword,
  groupByModule,
  hasOnlyPresets,
  isPermissionsTooBroad,
  limitedPermissions,
  moduleChips,
  nonSensitiveKeys,
  permissionsOfModules,
  removedKeys,
  rolesForOwner,
  toggleKey,
  unavailableKeys,
  validatePassword,
  type ModuleLike,
} from "./access";

const modules: ModuleLike[] = [
  { key: "hosts", label: "Hosts", sensitive: false, permissions: [{ key: "hosts.view", description: "See hosts" }, { key: "hosts.edit", description: "Edit hosts" }] },
  { key: "revenue", label: "Revenue", sensitive: false, permissions: [{ key: "revenue.view", description: "See revenue" }] },
  { key: "otp", label: "OTP history", sensitive: true, permissions: [{ key: "otp.view", description: "See OTPs" }, { key: "otp.reveal", description: "Reveal codes" }] },
];

describe("who sees which screen", () => {
  test("admins screen is super admin only; staff and roles are for admins too", () => {
    expect(canManageAdmins("super_admin")).toBe(true);
    expect(canManageAdmins("admin")).toBe(false);
    expect(canManageAdmins("staff")).toBe(false);
    expect(canManageStaff("super_admin")).toBe(true);
    expect(canManageStaff("admin")).toBe(true);
    expect(canManageStaff("staff")).toBe(false);
    expect(canManageStaff(undefined)).toBe(false);
  });
});

describe("passwords", () => {
  test("length rules", () => {
    expect(validatePassword("short")).toContain("12");
    expect(validatePassword("x".repeat(12))).toBeNull();
    expect(validatePassword("x".repeat(200))).toBeNull();
    expect(validatePassword("x".repeat(201))).toContain("200");
  });

  test("a generated password passes the rules and has every kind of character", () => {
    for (let i = 0; i < 20; i++) {
      const p = generatePassword();
      expect(validatePassword(p)).toBeNull();
      expect(p).toMatch(/[A-Z]/);
      expect(p).toMatch(/[a-z]/);
      expect(p).toMatch(/[0-9]/);
      expect(p).toMatch(/[^A-Za-z0-9]/);
      expect(p).not.toMatch(/[0OIl1]/);
    }
  });

  test("a short length is raised to 12 and two passwords differ", () => {
    expect(generatePassword(4)).toHaveLength(12);
    expect(generatePassword()).not.toBe(generatePassword());
  });
});

describe("modules and permissions", () => {
  test("toggling never repeats a key", () => {
    expect(toggleKey(["a"], "b", true)).toEqual(["a", "b"]);
    expect(toggleKey(["a", "b"], "b", true)).toEqual(["a", "b"]);
    expect(toggleKey(["a", "b"], "a", false)).toEqual(["b"]);
  });

  test("select all non-sensitive leaves the sensitive module out", () => {
    expect(nonSensitiveKeys(modules)).toEqual(["hosts", "revenue"]);
  });

  test("removed modules", () => {
    expect(removedKeys(["hosts", "revenue", "otp"], ["hosts"])).toEqual(["revenue", "otp"]);
    expect(removedKeys(["hosts"], ["hosts", "revenue"])).toEqual([]);
  });

  test("chips show three and count the rest", () => {
    const labels = { a: "A", b: "B", c: "C", d: "D", e: "E" };
    expect(moduleChips(["a", "b", "c", "d", "e"], labels)).toEqual({ shown: ["A", "B", "C"], more: 2 });
    expect(moduleChips(["a"], labels)).toEqual({ shown: ["A"], more: 0 });
    expect(moduleChips(["zz"], labels).shown).toEqual(["zz"]);
  });

  test("staff power is the role limited to what the admin holds", () => {
    const adminHolds = permissionsOfModules(modules, ["hosts"]);
    expect(adminHolds).toEqual(["hosts.view", "hosts.edit"]);
    expect(limitedPermissions(["hosts.view", "revenue.view", "otp.reveal"], adminHolds)).toEqual(["hosts.view"]);
    expect(limitedPermissions(["hosts.view", "revenue.view"], null)).toEqual(["hosts.view", "revenue.view"]);
  });

  test("grouping by module", () => {
    const groups = groupByModule(modules, ["hosts.view", "otp.reveal", "mystery.key"]);
    expect(groups.map((g) => g.label)).toEqual(["Hosts", "OTP history", "Other"]);
    expect(groups[1].sensitive).toBe(true);
    expect(groups[2].items[0].key).toBe("mystery.key");
  });

  test("keys the catalog does not know are flagged", () => {
    expect(unavailableKeys(["hosts.view", "billing.view"], modules)).toEqual(["billing.view"]);
  });
});

describe("which roles suit an admin", () => {
  const roles = [
    { id: "r1", ownerId: "adminA", isPreset: false },
    { id: "r2", ownerId: "adminB", isPreset: false },
    { id: "r3", ownerId: null, isPreset: true },
    { id: "r4", ownerId: "super", isPreset: false },
  ];

  test("the chosen admin's roles plus the built-in ones", () => {
    expect(rolesForOwner(roles, "adminA").map((r) => r.id)).toEqual(["r1", "r3"]);
    expect(rolesForOwner(roles, "adminB").map((r) => r.id)).toEqual(["r2", "r3"]);
  });

  test("staff under the super admin use the super admin's own roles", () => {
    expect(rolesForOwner(roles, "super").map((r) => r.id)).toEqual(["r3", "r4"]);
  });

  test("with no owner only built-in roles remain", () => {
    expect(rolesForOwner(roles, null).map((r) => r.id)).toEqual(["r3"]);
  });

  test("only built-in roles means the admin should make a role first", () => {
    expect(hasOnlyPresets([{ id: "r3", ownerId: null, isPreset: true }])).toBe(true);
    expect(hasOnlyPresets(roles)).toBe(false);
  });
});

describe("typed email confirmation", () => {
  test("ignores case and surrounding spaces", () => {
    expect(emailMatches(" Asha@Example.com ", "asha@example.com")).toBe(true);
    expect(emailMatches("asha@example.org", "asha@example.com")).toBe(false);
    expect(emailMatches("", "asha@example.com")).toBe(false);
  });
});

describe("messages", () => {
  test("email taken goes under the email field", () => {
    expect(describeSaveError(new ApiError(409, "x", { code: "EMAIL_TAKEN" })).fields.email).toBeDefined();
  });

  test("role name taken goes under the name field", () => {
    expect(describeSaveError(new ApiError(409, "x", { code: "ROLE_NAME_TAKEN" })).fields.name).toBe("You already have a role with this name");
  });

  test("a role of another admin", () => {
    const view = describeSaveError(new ApiError(400, "x", { details: { code: "ROLE_NOT_AVAILABLE" } }));
    expect(view.fields.roleId).toContain("belongs to another admin");
  });

  test("422 field messages and the not-found refresh", () => {
    expect(describeSaveError(new ApiError(422, "x", { details: [{ path: "body.password", message: "Too short" }] })).fields).toEqual({ password: "Too short" });
    expect(describeSaveError(new ApiError(404, "Role not found")).refresh).toBe(true);
  });

  test("admin actions", () => {
    expect(describeAdminActionError(new ApiError(400, "x")).message).toBe("You cannot change your own account here");
    expect(describeAdminActionError(new ApiError(403, "x")).message).toBe("Super admin accounts cannot be modified here");
    expect(describeAdminActionError(new ApiError(404, "x"))).toEqual({ message: "Admin not found", refresh: true });
  });

  test("staff actions", () => {
    expect(describeStaffActionError(new ApiError(404, "x"))).toEqual({ message: "Staff account not found", refresh: true });
  });

  test("role in use shows how many staff still have it", () => {
    const view = describeRoleDeleteError(new ApiError(409, "x", { code: "ROLE_IN_USE", details: { staffCount: 3 } }));
    expect(view.staffCount).toBe(3);
    expect(view.message).toBe("3 staff still have this role. Give them another role first");
    expect(describeRoleDeleteError(new ApiError(403, "x")).message).toContain("built-in");
  });

  test("handing out permissions you do not hold", () => {
    expect(isPermissionsTooBroad(new ApiError(403, "You cannot give permissions you do not have"))).toBe(true);
    expect(isPermissionsTooBroad(new ApiError(403, "Built-in role"))).toBe(false);
    expect(isPermissionsTooBroad(new ApiError(500, "You cannot give permissions you do not have"))).toBe(false);
  });
});
