import type { ReactNode } from "react";
import Button from "@/components/ui/button/Button";
import { Input } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { copyText } from "@/lib/clipboard";
import { generatePassword } from "@/lib/access";
import { cn } from "@/utils";

export function FieldBlock({ label, htmlFor, error, hint, children }: { label: string; htmlFor?: string; error?: string; hint?: string; children: ReactNode }) {
  return (
    <div>
      <label htmlFor={htmlFor} className="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-400">
        {label}
      </label>
      {children}
      {hint && !error && <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">{hint}</p>}
      {error && (
        <p role="alert" className="mt-1.5 text-sm text-error-600 dark:text-error-500">
          {error}
        </p>
      )}
    </div>
  );
}

interface FormDialogProps {
  title: string;
  onClose: () => void;
  onSubmit: () => void;
  submitLabel: string;
  busy?: boolean;
  submitDisabled?: boolean;
  /** One line above the buttons for a failure that belongs to no field. */
  error?: string | null;
  wide?: boolean;
  children: ReactNode;
}

/** A modal form with Cancel and a submit button. The submit button is disabled while the request runs. */
export function FormDialog({ title, onClose, onSubmit, submitLabel, busy = false, submitDisabled = false, error, wide = false, children }: FormDialogProps) {
  return (
    <Modal isOpen onClose={busy ? () => undefined : onClose} className={cn("m-4 max-h-[90vh] overflow-y-auto p-6", wide ? "max-w-[720px]" : "max-w-[520px]")} showCloseButton={false}>
      <form
        role="dialog"
        aria-label={title}
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (!busy && !submitDisabled) onSubmit();
        }}
      >
        <h2 className="text-lg font-semibold text-gray-800 dark:text-white/90">{title}</h2>
        {children}
        {error && (
          <p role="alert" className="text-sm text-error-600 dark:text-error-500">
            {error}
          </p>
        )}
        <div className="flex justify-end gap-3">
          <Button type="button" size="sm" variant="outline" disabled={busy} onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" size="sm" disabled={busy || submitDisabled}>
            {busy ? "Saving…" : submitLabel}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

interface SelectFieldProps {
  id: string;
  value: string | undefined;
  options: { value: string; label: string }[];
  onChange: (value: string) => void;
  placeholder: string;
  disabled?: boolean;
  invalid?: boolean;
}

/** The shadcn select for forms: unlike a filter it has no "All" choice. */
export function SelectField({ id, value, options, onChange, placeholder, disabled, invalid }: SelectFieldProps) {
  return (
    <Select items={options} value={value ?? null} onValueChange={(v) => v && onChange(v)} disabled={disabled}>
      <SelectTrigger id={id} className="w-full" aria-invalid={invalid}>
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent alignItemWithTrigger={false}>
        {options.map((o) => (
          <SelectItem key={o.value} value={o.value}>
            {o.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

interface PasswordFieldProps {
  id: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  disabled?: boolean;
  label?: string;
}

/**
 * A password the admin is setting for someone else, so it is shown in plain text: they must be able
 * to read it out or copy it. It lives only in the dialog's state and is gone when the dialog closes.
 */
export function PasswordField({ id, value, onChange, error, disabled, label = "Initial password" }: PasswordFieldProps) {
  return (
    <FieldBlock label={label} htmlFor={id} error={error} hint="At least 12 characters. Share it with them out-of-band (in person or a call, not in the same chat as the email). It is not shown again after this window closes.">
      <div className="flex gap-2">
        <Input id={id} value={value} disabled={disabled} autoComplete="off" spellCheck={false} aria-invalid={Boolean(error)} className="font-mono" onChange={(e) => onChange(e.target.value)} />
        <Button type="button" size="sm" variant="outline" className="shrink-0 !px-3" disabled={disabled} onClick={() => onChange(generatePassword())}>
          Generate
        </Button>
        <Button type="button" size="sm" variant="outline" className="shrink-0 !px-3" disabled={disabled || value === ""} onClick={() => void copyText(value, "Password copied")}>
          Copy
        </Button>
      </div>
    </FieldBlock>
  );
}
