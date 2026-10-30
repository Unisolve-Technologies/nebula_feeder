import { useState } from "react";
import { Link } from "react-router";
import { useAdminMutations } from "@/api/access/hooks";
import type { AccessModule, AdminAccount, ModuleKey } from "@/api/access/api";
import ConfirmDialog from "@/components/common/ConfirmDialog";
import { FieldBlock, FormDialog, PasswordField } from "@/components/access/FormBits";
import { ModulePicker } from "@/components/access/Pickers";
import { Input } from "@/components/ui/input";
import {
  DELETE_ADMIN_TEXT,
  NAME_MAX,
  REMOVED_MODULES_TEXT,
  describeAdminActionError,
  describeSaveError,
  emailMatches,
  isEmail,
  removedKeys,
  validatePassword,
} from "@/lib/access";
import { toast } from "@/lib/toast";

interface AdminFormDialogProps {
  /** Missing means "create". */
  admin?: AdminAccount;
  modules: AccessModule[];
  onClose: () => void;
}

/** Create or edit an admin. Opened fresh each time, so its state starts from the admin it was opened for. */
export function AdminFormDialog({ admin, modules, onClose }: AdminFormDialogProps) {
  const { create, update } = useAdminMutations();
  const editing = Boolean(admin);
  const [email, setEmail] = useState("");
  const [name, setName] = useState(admin?.name ?? "");
  const [password, setPassword] = useState("");
  const [selected, setSelected] = useState<string[]>(admin?.modules ?? []);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [general, setGeneral] = useState<string | undefined>();
  const [confirming, setConfirming] = useState(false);

  const removed = admin ? removedKeys(admin.modules, selected) : [];
  const removedLabels = removed.map((k) => modules.find((m) => m.key === k)?.label ?? k);
  const pending = create.isPending || update.isPending;

  function check(): Record<string, string> {
    const out: Record<string, string> = {};
    if (!editing && !isEmail(email)) out.email = "Enter a valid email address.";
    const trimmed = name.trim();
    if (trimmed.length < 1 || trimmed.length > NAME_MAX) out.name = `Use 1 to ${NAME_MAX} characters.`;
    if (!editing) {
      const p = validatePassword(password);
      if (p) out.password = p;
    }
    if (selected.length === 0) out.modules = "Give them at least one module.";
    return out;
  }

  function fail(e: unknown) {
    const view = describeSaveError(e);
    setErrors(view.fields);
    setGeneral(view.general);
    setConfirming(false);
  }

  function save() {
    const problems = check();
    setErrors(problems);
    if (Object.keys(problems).length > 0) return;
    // Taking modules away changes what their staff can do at once, so say so before saving.
    if (admin && removed.length > 0 && !confirming) {
      setConfirming(true);
      return;
    }
    setGeneral(undefined);
    if (admin) {
      const body: { name?: string; modules?: ModuleKey[] } = {};
      if (name.trim() !== (admin.name ?? "")) body.name = name.trim();
      const changed = removed.length > 0 || selected.some((k) => !admin.modules.includes(k));
      if (changed) body.modules = selected as ModuleKey[];
      if (Object.keys(body).length === 0) {
        onClose();
        return;
      }
      update.mutate({ id: admin.id, body }, { onSuccess: () => { toast("Admin updated. The change applies within about 5 seconds."); onClose(); }, onError: fail });
    } else {
      create.mutate(
        { email: email.trim(), name: name.trim(), password, modules: selected as ModuleKey[] },
        { onSuccess: () => { toast("Admin created. Share the password with them out-of-band."); onClose(); }, onError: fail },
      );
    }
  }

  if (confirming && admin) {
    return (
      <ConfirmDialog
        isOpen
        destructive
        title="Remove modules?"
        confirmLabel="Remove and save"
        loading={pending}
        error={general}
        onCancel={() => setConfirming(false)}
        onConfirm={save}
      >
        <p className="text-sm text-gray-700 dark:text-gray-300">{REMOVED_MODULES_TEXT(admin.staffCount)}</p>
        <p className="text-sm text-gray-600 dark:text-gray-400">Removed: {removedLabels.join(", ")}</p>
      </ConfirmDialog>
    );
  }

  return (
    <FormDialog wide title={editing ? `Edit ${admin?.name ?? admin?.email}` : "Create admin"} submitLabel={editing ? "Save" : "Create admin"} busy={pending} error={general} onClose={onClose} onSubmit={save}>
      <div className="grid gap-4 sm:grid-cols-2">
        <FieldBlock label="Email" htmlFor="adm-email" error={errors.email}>
          <Input id="adm-email" type="email" autoComplete="off" value={editing ? (admin?.email ?? "") : email} disabled={editing || pending} aria-invalid={Boolean(errors.email)} onChange={(e) => setEmail(e.target.value)} />
        </FieldBlock>
        <FieldBlock label="Name" htmlFor="adm-name" error={errors.name}>
          <Input id="adm-name" value={name} maxLength={NAME_MAX + 20} disabled={pending} aria-invalid={Boolean(errors.name)} onChange={(e) => setName(e.target.value)} />
        </FieldBlock>
      </div>
      {!editing && <PasswordField id="adm-password" value={password} disabled={pending} error={errors.password} onChange={setPassword} />}
      <FieldBlock label="Modules" error={errors.modules} hint={editing ? "Saving replaces the whole list." : "Everything inside a module is given with it."}>
        <ModulePicker modules={modules} selected={selected} disabled={pending} onChange={(keys) => { setSelected(keys); setErrors((e) => ({ ...e, modules: "" })); }} />
      </FieldBlock>
      {removed.length > 0 && (
        <p role="status" className="rounded-lg bg-warning-50 p-3 text-sm text-warning-800 dark:bg-warning-500/10 dark:text-orange-300">
          {REMOVED_MODULES_TEXT(admin?.staffCount ?? 0)}
        </p>
      )}
    </FormDialog>
  );
}

interface DeleteAdminDialogProps {
  admin: AdminAccount;
  onClose: () => void;
  onRefresh: () => void;
}

/** Deleting an admin also deletes their staff and roles, so the email must be typed to confirm. */
export function DeleteAdminDialog({ admin, onClose, onRefresh }: DeleteAdminDialogProps) {
  const { remove } = useAdminMutations();
  const [typed, setTyped] = useState("");
  const [error, setError] = useState<string | null>(null);

  function confirm() {
    setError(null);
    remove.mutate(admin.id, {
      onSuccess: (r) => {
        toast(`Deleted ${admin.name ?? admin.email}: ${r.staffDeleted} staff accounts and ${r.rolesDeleted} roles.`);
        onClose();
      },
      onError: (e) => {
        const view = describeAdminActionError(e);
        setError(view.message);
        if (view.refresh) onRefresh();
      },
    });
  }

  return (
    <ConfirmDialog
      isOpen
      destructive
      title="Delete admin"
      confirmLabel="Delete admin"
      loading={remove.isPending}
      canConfirm={emailMatches(typed, admin.email)}
      error={error}
      onCancel={onClose}
      onConfirm={confirm}
    >
      <p className="text-sm text-gray-700 dark:text-gray-300">{DELETE_ADMIN_TEXT(admin.name ?? admin.email, admin.staffCount)}</p>
      <p className="text-sm">
        <Link to={`/staff?adminId=${admin.id}`} className="text-brand-500 hover:text-brand-600 dark:text-brand-400">
          See their staff first
        </Link>
      </p>
      <FieldBlock label={`Type ${admin.email} to confirm`} htmlFor="del-email">
        <Input id="del-email" value={typed} autoComplete="off" disabled={remove.isPending} onChange={(e) => setTyped(e.target.value)} />
      </FieldBlock>
    </ConfirmDialog>
  );
}
