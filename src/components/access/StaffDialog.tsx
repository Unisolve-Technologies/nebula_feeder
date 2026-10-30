import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Link } from "react-router";
import { accessKeys, useStaffMutations } from "@/api/access/hooks";
import type { AccessModule, AdminAccount, Role, StaffAccount } from "@/api/access/api";
import { FieldBlock, FormDialog, PasswordField, SelectField } from "@/components/access/FormBits";
import { Input } from "@/components/ui/input";
import {
  NAME_MAX,
  describeSaveError,
  hasOnlyPresets,
  isEmail,
  limitedPermissions,
  permissionsOfModules,
  rolesForOwner,
  validatePassword,
} from "@/lib/access";
import { toast } from "@/lib/toast";

/** Stands for "under the super admin" in the admin dropdown. */
const SUPER = "__super__";

interface StaffDialogProps {
  /** Missing means "create". */
  staff?: StaffAccount;
  /** Everything GET /roles returned: an admin's own roles plus built-ins, or all roles for the super admin. */
  roles: Role[];
  /** For the super admin's admin dropdown. */
  admins: AdminAccount[];
  catalog: AccessModule[];
  isSuperAdmin: boolean;
  /** The signed-in account's id. */
  meId: string | undefined;
  onClose: () => void;
}

/** Create or edit a staff account. Opened fresh each time, so its state starts from the account it was opened for. */
export default function StaffDialog({ staff, roles, admins, catalog, isSuperAdmin, meId, onClose }: StaffDialogProps) {
  const qc = useQueryClient();
  const { create, update } = useStaffMutations();
  const editing = Boolean(staff);
  const initialAdmin = staff?.adminId ?? SUPER;

  const [email, setEmail] = useState("");
  const [name, setName] = useState(staff?.name ?? "");
  const [password, setPassword] = useState("");
  const [adminValue, setAdminValue] = useState(initialAdmin);
  const [roleId, setRoleId] = useState<string | undefined>(staff?.roleId ?? undefined);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [general, setGeneral] = useState<string | undefined>();
  const pending = create.isPending || update.isPending;

  // Roles belong to admins. The super admin picks which admin the staff works under, and only that
  // admin's roles (plus the built-in ones) suit; an admin only ever gets their own from the server.
  const ownerId = adminValue === SUPER ? meId : adminValue;
  const roleChoices = isSuperAdmin ? rolesForOwner(roles, ownerId) : roles;
  const role = roleChoices.find((r) => r.id === roleId);
  const moved = isSuperAdmin && editing && adminValue !== initialAdmin;

  // What the person can really do: the role, cut down to what their admin still holds.
  const adminModules = isSuperAdmin && adminValue !== SUPER ? admins.find((a) => a.id === adminValue)?.modules : undefined;
  const allowed = adminModules ? permissionsOfModules(catalog, adminModules) : null;
  const effective = role ? limitedPermissions(role.permissions, allowed) : [];

  const adminOptions = [
    ...(isSuperAdmin && (!editing || initialAdmin === SUPER) ? [{ value: SUPER, label: "Under me (super admin)" }] : []),
    ...admins.filter((a) => a.status === "active" || a.id === staff?.adminId).map((a) => ({ value: a.id, label: a.name ?? a.email })),
  ];

  function chooseAdmin(next: string) {
    setAdminValue(next);
    setErrors((e) => ({ ...e, adminId: "", roleId: "" }));
    // A role of the old admin does not suit the new one. Built-in roles do.
    const nextOwner = next === SUPER ? meId : next;
    if (roleId && !rolesForOwner(roles, nextOwner).some((r) => r.id === roleId)) setRoleId(undefined);
  }

  function check(): Record<string, string> {
    const out: Record<string, string> = {};
    if (!editing && !isEmail(email)) out.email = "Enter a valid email address.";
    const trimmed = name.trim();
    if (trimmed.length < 1 || trimmed.length > NAME_MAX) out.name = `Use 1 to ${NAME_MAX} characters.`;
    if (!editing) {
      const p = validatePassword(password);
      if (p) out.password = p;
    }
    if (!roleId) out.roleId = moved ? "Choose a role of the new admin, or a built-in role." : "Choose a role.";
    return out;
  }

  function fail(e: unknown) {
    const view = describeSaveError(e);
    setErrors(view.fields);
    setGeneral(view.general);
    // A missing role or admin means the dropdowns are out of date.
    if (view.refresh) void qc.invalidateQueries({ queryKey: accessKeys.all });
  }

  function save() {
    const problems = check();
    setErrors(problems);
    if (Object.keys(problems).length > 0 || !roleId) return;
    setGeneral(undefined);
    if (staff) {
      const body: { name?: string; roleId?: string; adminId?: string } = {};
      if (name.trim() !== (staff.name ?? "")) body.name = name.trim();
      if (roleId !== staff.roleId) body.roleId = roleId;
      // A move always carries its role too: roles belong to admins.
      if (moved && adminValue !== SUPER) {
        body.adminId = adminValue;
        body.roleId = roleId;
      }
      if (Object.keys(body).length === 0) {
        onClose();
        return;
      }
      update.mutate({ id: staff.id, body }, { onSuccess: () => { toast("Staff updated. A new role applies within about 5 seconds."); onClose(); }, onError: fail });
    } else {
      create.mutate(
        {
          email: email.trim(),
          name: name.trim(),
          password,
          roleId,
          // Only the super admin may send adminId; an admin never does.
          ...(isSuperAdmin && adminValue !== SUPER ? { adminId: adminValue } : {}),
        },
        { onSuccess: () => { toast("Staff created. Share the password with them out-of-band."); onClose(); }, onError: fail },
      );
    }
  }

  return (
    <FormDialog title={editing ? `Edit ${staff?.name ?? staff?.email}` : "Create staff"} submitLabel={editing ? "Save" : "Create staff"} busy={pending} error={general} onClose={onClose} onSubmit={save}>
      <div className="grid gap-4 sm:grid-cols-2">
        <FieldBlock label="Email" htmlFor="stf-email" error={errors.email}>
          <Input id="stf-email" type="email" autoComplete="off" value={editing ? (staff?.email ?? "") : email} disabled={editing || pending} aria-invalid={Boolean(errors.email)} onChange={(e) => setEmail(e.target.value)} />
        </FieldBlock>
        <FieldBlock label="Name" htmlFor="stf-name" error={errors.name}>
          <Input id="stf-name" value={name} maxLength={NAME_MAX + 20} disabled={pending} aria-invalid={Boolean(errors.name)} onChange={(e) => setName(e.target.value)} />
        </FieldBlock>
      </div>
      {!editing && <PasswordField id="stf-password" value={password} disabled={pending} error={errors.password} onChange={setPassword} />}

      {isSuperAdmin && adminOptions.length > 0 && (
        <FieldBlock label="Works under" htmlFor="stf-admin" error={errors.adminId} hint={editing ? "Moving staff to another admin needs a role of that admin (or a built-in role)." : "Left as “Under me”, they work under the super admin."}>
          <SelectField id="stf-admin" value={adminValue} options={adminOptions} placeholder="Choose an admin" disabled={pending} onChange={chooseAdmin} />
        </FieldBlock>
      )}

      <FieldBlock label="Role" htmlFor="stf-role" error={errors.roleId}>
        <SelectField
          id="stf-role"
          value={role ? roleId : undefined}
          options={roleChoices.map((r) => ({ value: r.id, label: r.isPreset ? `${r.name} (built-in)` : r.name }))}
          placeholder="Choose a role"
          disabled={pending}
          invalid={Boolean(errors.roleId)}
          onChange={(v) => { setRoleId(v); setErrors((e) => ({ ...e, roleId: "" })); }}
        />
      </FieldBlock>
      {hasOnlyPresets(roleChoices) && (
        <p role="note" className="rounded-lg bg-gray-50 p-3 text-sm text-gray-600 dark:bg-white/5 dark:text-gray-300">
          {isSuperAdmin && adminValue !== SUPER ? "This admin has no roles of their own yet." : "You have no roles of your own yet."} Only built-in roles are available.{" "}
          <Link to="/roles" className="text-brand-500 hover:text-brand-600 dark:text-brand-400">Create a role first</Link>
        </p>
      )}
      {role && (
        <section aria-label="What this person can do" className="rounded-xl border border-dashed border-gray-300 p-3 dark:border-gray-700">
          <p className="text-sm font-medium text-gray-800 dark:text-white/90">
            This person will be able to: {effective.length === 0 && <span className="font-normal text-gray-500">nothing yet</span>}
          </p>
          {effective.length > 0 && (
            <ul className="mt-2 flex flex-wrap gap-1.5">
              {effective.map((p) => (
                <li key={p} className="rounded bg-gray-100 px-1.5 py-0.5 font-mono text-xs text-gray-700 dark:bg-white/10 dark:text-gray-300">{p}</li>
              ))}
            </ul>
          )}
          {effective.length < role.permissions.length && (
            <p className="mt-2 text-xs text-gray-500 dark:text-gray-400">
              {role.permissions.length - effective.length} of this role’s permissions are left out because their admin does not hold those modules.
            </p>
          )}
        </section>
      )}
    </FormDialog>
  );
}
