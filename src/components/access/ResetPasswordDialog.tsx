import { useState } from "react";
import { FormDialog, PasswordField } from "@/components/access/FormBits";
import { describeSaveError, validatePassword } from "@/lib/access";
import { toast } from "@/lib/toast";

interface ResetPasswordDialogProps {
  /** Whose password: shown in the title. */
  name: string;
  onClose: () => void;
  /** Starts the request. The dialog shows its progress and its failure. */
  reset: (newPassword: string, handlers: { onSuccess: () => void; onError: (error: unknown) => void }) => void;
  pending: boolean;
}

/** Sets a new password for someone else. The password lives in this dialog's state only. */
export default function ResetPasswordDialog({ name, onClose, reset, pending }: ResetPasswordDialogProps) {
  const [password, setPassword] = useState("");
  const [touched, setTouched] = useState(false);
  const [error, setError] = useState<{ field?: string; general?: string }>({});
  const problem = validatePassword(password);

  function submit() {
    setTouched(true);
    if (problem) return;
    setError({});
    reset(password, {
      onSuccess: () => {
        toast(`Password reset for ${name}. They are signed out everywhere.`);
        onClose();
      },
      onError: (e) => {
        const view = describeSaveError(e);
        setError({ field: view.fields.newPassword ?? view.fields.password, general: view.general });
      },
    });
  }

  return (
    <FormDialog title={`Reset password for ${name}`} submitLabel="Reset password" busy={pending} error={error.general} onClose={onClose} onSubmit={submit}>
      <p className="text-sm text-gray-600 dark:text-gray-300">They are signed out everywhere as soon as you save.</p>
      <PasswordField id="reset-password" label="New password" value={password} disabled={pending} error={error.field ?? (touched ? (problem ?? undefined) : undefined)} onChange={setPassword} />
    </FormDialog>
  );
}
