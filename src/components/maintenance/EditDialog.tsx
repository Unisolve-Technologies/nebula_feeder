import { useState } from "react";
import { useUpdateMaintenance } from "@/api/maintenance/hooks";
import TextArea from "@/components/form/input/TextArea";
import ActiveSwitch from "@/components/reference/ActiveSwitch";
import Button from "@/components/ui/button/Button";
import { Input } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { formatIstDateTime } from "@/lib/ist";
import {
  MESSAGE_MAX,
  SAVED_TEXT,
  SCOPE_INFO,
  TITLE_MAX,
  appConfirmText,
  buildBody,
  describeSaveError,
  initialValues,
  validateForm,
  type FormErrors,
  type FormValues,
  type SaveErrorView,
  type SwitchItem,
} from "@/lib/maintenance";
import { toast } from "@/lib/toast";

interface EditDialogProps {
  item: SwitchItem;
  action: "edit" | "start";
  onClose: () => void;
}

function FieldError({ text }: { text?: string }) {
  return text ? (
    <p role="alert" className="mt-1.5 text-sm text-error-600 dark:text-error-500">
      {text}
    </p>
  ) : null;
}

function Label({ htmlFor, children }: { htmlFor?: string; children: React.ReactNode }) {
  return (
    <label htmlFor={htmlFor} className="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-400">
      {children}
    </label>
  );
}

/** Opened fresh each time, so its state starts from the card it was opened for. */
export default function EditDialog({ item, action, onClose }: EditDialogProps) {
  const update = useUpdateMaintenance(item.scope);
  const [initial] = useState(() => initialValues(item, action));
  const [values, setValues] = useState<FormValues>(initial);
  const [clientErrors, setClientErrors] = useState<FormErrors>({});
  const [server, setServer] = useState<SaveErrorView>({});
  const [confirming, setConfirming] = useState<string | null>(null);

  const set = <K extends keyof FormValues>(key: K, value: FormValues[K]) => {
    setValues((v) => ({ ...v, [key]: value }));
    setClientErrors((e) => ({ ...e, [key]: undefined }));
    setServer((e) => ({ ...e, [key]: undefined, general: undefined }));
  };

  function save() {
    const problems = validateForm(values);
    if (Object.values(problems).some(Boolean)) {
      setClientErrors(problems);
      return;
    }
    const confirmText = appConfirmText(item.scope, values);
    if (confirmText && confirming === null) {
      setConfirming(confirmText);
      return;
    }
    setServer({});
    update.mutate(buildBody(initial, values), {
      onSuccess: () => {
        toast(SAVED_TEXT);
        onClose();
      },
      onError: (e) => {
        setServer(describeSaveError(e));
        // Field messages live on the form, so go back to it.
        setConfirming(null);
      },
    });
  }

  const err = (field: keyof FormErrors) => clientErrors[field] ?? server[field];
  const previewTitle = values.title.trim() || item.title;
  const previewMessage = values.message.trim() || item.message;
  const busy = update.isPending;

  return (
    <Modal isOpen onClose={busy ? () => undefined : onClose} className="m-4 max-w-[560px] p-6" showCloseButton={false}>
      <div role="dialog" aria-label={`${SCOPE_INFO[item.scope].name} maintenance`} className="space-y-4">
        <h2 className="text-lg font-semibold text-gray-800 dark:text-white/90">
          {action === "start" ? "Start" : "Edit"} {SCOPE_INFO[item.scope].name.toLowerCase()} maintenance
        </h2>

        {confirming ? (
          <>
            <p role="alert" className="rounded-lg border border-warning-300 bg-warning-50 p-4 text-sm font-medium text-warning-800 dark:border-warning-500/40 dark:bg-warning-500/10 dark:text-orange-300">
              {confirming}
            </p>
            <div className="flex justify-end gap-3">
              <Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => setConfirming(null)}>
                Back
              </Button>
              <Button type="button" size="sm" className="!bg-error-500 hover:!bg-error-600" disabled={busy} onClick={save}>
                {busy ? "Saving…" : "Continue"}
              </Button>
            </div>
          </>
        ) : (
          <>
            <div className="flex items-center justify-between gap-3 rounded-lg bg-gray-50 p-3 dark:bg-white/5">
              <div>
                <p className="text-sm font-medium text-gray-800 dark:text-white/90">Enabled</p>
                <p className="text-xs text-gray-500 dark:text-gray-400">Off means users are never refused.</p>
              </div>
              <ActiveSwitch checked={values.enabled} label="Maintenance enabled" disabled={busy} onChange={(c) => set("enabled", c)} />
            </div>

            <div>
              <Label htmlFor="mt-title">Title (optional)</Label>
              <Input
                id="mt-title"
                value={values.title}
                maxLength={TITLE_MAX + 20}
                placeholder={item.title}
                disabled={busy}
                aria-invalid={Boolean(err("title"))}
                onChange={(e) => set("title", e.target.value)}
              />
              <FieldError text={err("title")} />
            </div>

            <div>
              <Label>Message (optional)</Label>
              <TextArea
                rows={3}
                value={values.message}
                onChange={(v) => set("message", v)}
                placeholder={item.message}
                disabled={busy}
                error={Boolean(err("message"))}
                hint={err("message") ?? `${values.message.trim().length}/${MESSAGE_MAX}`}
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label htmlFor="mt-start">Starts (Indian time)</Label>
                <Input
                  id="mt-start"
                  type="datetime-local"
                  value={values.startsAt}
                  disabled={busy}
                  aria-invalid={Boolean(err("startsAt"))}
                  onChange={(e) => set("startsAt", e.target.value)}
                />
                <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">Empty means now.</p>
                <FieldError text={err("startsAt")} />
              </div>
              <div>
                <Label htmlFor="mt-end">Ends (Indian time)</Label>
                <Input
                  id="mt-end"
                  type="datetime-local"
                  value={values.endsAt}
                  disabled={busy}
                  aria-invalid={Boolean(err("endsAt"))}
                  onChange={(e) => set("endsAt", e.target.value)}
                />
                <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">Empty means until I switch it off.</p>
                <FieldError text={err("endsAt")} />
              </div>
            </div>

            <section aria-label="Preview" className="rounded-xl border border-dashed border-gray-300 p-4 dark:border-gray-700">
              <p className="mb-2 text-xs font-medium tracking-wide text-gray-500 uppercase dark:text-gray-400">How users will see it</p>
              <p className="font-semibold text-gray-900 dark:text-white">{previewTitle}</p>
              <p className="mt-1 text-sm whitespace-pre-line text-gray-600 dark:text-gray-300">{previewMessage}</p>
              {values.endsAt && (
                <p className="mt-2 text-sm text-gray-600 dark:text-gray-300">Back around {formatIstDateTime(`${values.endsAt}:00+05:30`)}</p>
              )}
            </section>

            {server.general && (
              <p role="alert" className="text-sm text-error-600 dark:text-error-500">
                {server.general}
              </p>
            )}

            <div className="flex justify-end gap-3">
              <Button type="button" size="sm" variant="outline" disabled={busy} onClick={onClose}>
                Cancel
              </Button>
              <Button type="button" size="sm" disabled={busy} onClick={save}>
                {busy ? "Saving…" : "Save"}
              </Button>
            </div>
          </>
        )}
      </div>
    </Modal>
  );
}
