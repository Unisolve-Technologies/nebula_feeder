import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { accessKeys, useRoleMutations } from "@/api/access/hooks";
import type { AccessModule, PermissionKey, Role } from "@/api/access/api";
import { FieldBlock, FormDialog } from "@/components/access/FormBits";
import { PermissionPicker } from "@/components/access/Pickers";
import TextArea from "@/components/form/input/TextArea";
import { Input } from "@/components/ui/input";
import { ROLE_DESCRIPTION_MAX, ROLE_NAME_MAX, ROLE_NAME_MIN, describeSaveError, isPermissionsTooBroad, unavailableKeys } from "@/lib/access";
import { toast } from "@/lib/toast";

interface RoleDialogProps {
  /** Missing means "create". */
  role?: Role;
  /** The catalog of what this account may hand out. */
  modules: AccessModule[];
  onClose: () => void;
}

/** Create or edit a role. Opened fresh each time, so its state starts from the role it was opened for. */
export default function RoleDialog({ role, modules, onClose }: RoleDialogProps) {
  const qc = useQueryClient();
  const { create, update } = useRoleMutations();
  const [name, setName] = useState(role?.name ?? "");
  const [description, setDescription] = useState(role?.description ?? "");
  const [selected, setSelected] = useState<string[]>(role?.permissions ?? []);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [general, setGeneral] = useState<string | undefined>();
  const [tooBroad, setTooBroad] = useState(false);
  const pending = create.isPending || update.isPending;

  // Anything selected that the catalog no longer offers is flagged, so it is clear what to untick.
  const invalid = unavailableKeys(selected, modules);

  function check(): Record<string, string> {
    const out: Record<string, string> = {};
    const trimmed = name.trim();
    if (trimmed.length < ROLE_NAME_MIN || trimmed.length > ROLE_NAME_MAX) out.name = `Use ${ROLE_NAME_MIN} to ${ROLE_NAME_MAX} characters.`;
    if (description.trim().length > ROLE_DESCRIPTION_MAX) out.description = `Use at most ${ROLE_DESCRIPTION_MAX} characters.`;
    if (selected.length === 0) out.permissions = "Choose at least one permission.";
    return out;
  }

  function fail(e: unknown) {
    const view = describeSaveError(e);
    setErrors(view.fields);
    setGeneral(view.general);
    if (isPermissionsTooBroad(e)) {
      setGeneral("You cannot give permissions you do not have");
      setTooBroad(true);
      // Re-read the catalog: it is what shows which permissions this account really holds.
      void qc.invalidateQueries({ queryKey: accessKeys.modules() });
    }
    if (view.refresh) void qc.invalidateQueries({ queryKey: accessKeys.all });
  }

  function save() {
    const problems = check();
    setErrors(problems);
    if (Object.keys(problems).length > 0) return;
    setGeneral(undefined);
    setTooBroad(false);
    const trimmedDescription = description.trim();
    if (role) {
      const body: { name?: string; description?: string | null; permissions?: PermissionKey[] } = {};
      if (name.trim() !== role.name) body.name = name.trim();
      if (trimmedDescription !== (role.description ?? "")) body.description = trimmedDescription === "" ? null : trimmedDescription;
      const same = selected.length === role.permissions.length && selected.every((k) => role.permissions.includes(k));
      if (!same) body.permissions = selected as PermissionKey[];
      if (Object.keys(body).length === 0) {
        onClose();
        return;
      }
      update.mutate({ id: role.id, body }, { onSuccess: () => { toast(role.staffCount > 0 ? `Role updated. It applies to ${role.staffCount} staff within a few seconds.` : "Role updated."); onClose(); }, onError: fail });
    } else {
      create.mutate(
        { name: name.trim(), ...(trimmedDescription ? { description: trimmedDescription } : {}), permissions: selected as PermissionKey[] },
        { onSuccess: () => { toast("Role created."); onClose(); }, onError: fail },
      );
    }
  }

  return (
    <FormDialog wide title={role ? `Edit ${role.name}` : "Create role"} submitLabel={role ? "Save" : "Create role"} busy={pending} error={general} onClose={onClose} onSubmit={save}>
      {role && role.staffCount > 0 && (
        <p role="status" className="rounded-lg bg-warning-50 p-3 text-sm text-warning-800 dark:bg-warning-500/10 dark:text-orange-300">
          Changes apply to {role.staffCount} staff within a few seconds.
        </p>
      )}
      <FieldBlock label="Name" htmlFor="role-name" error={errors.name}>
        <Input id="role-name" value={name} disabled={pending} aria-invalid={Boolean(errors.name)} onChange={(e) => setName(e.target.value)} />
      </FieldBlock>
      <FieldBlock label="Description (optional)" error={errors.description}>
        <TextArea rows={2} value={description} onChange={setDescription} disabled={pending} error={Boolean(errors.description)} hint={`${description.trim().length}/${ROLE_DESCRIPTION_MAX}`} />
      </FieldBlock>
      <FieldBlock label="Permissions" error={errors.permissions} hint={role ? "Saving replaces the whole list." : "You can only give permissions from your own modules."}>
        <PermissionPicker
          modules={modules}
          selected={selected}
          invalid={tooBroad || invalid.length > 0 ? invalid : []}
          disabled={pending}
          onChange={(keys) => { setSelected(keys); setErrors((e) => ({ ...e, permissions: "" })); }}
        />
      </FieldBlock>
    </FormDialog>
  );
}
