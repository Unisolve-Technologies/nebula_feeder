import { useRef, useState } from "react";
import { useResetAllData } from "@/api/resetData/hooks";
import type { ResetPreview } from "@/api/resetData/api";
import ConfirmDialog from "@/components/common/ConfirmDialog";
import { Input } from "@/components/ui/input";
import { CONFIRM_PHRASE, SIGN_UP_REMINDER, describeResetError, formatCount, moneyText, phraseOk, type ResetFailure } from "@/lib/resetData";

interface ResetDialogProps {
  preview: ResetPreview;
  onClose: () => void;
  onDone: (result: ResetPreview) => void;
  /** A failure the screen has to act on (production lock, no answer). The dialog closes first. */
  onFailure: (failure: ResetFailure) => void;
}

/** Asks for the exact phrase, then resets. Opened fresh each time, so the typed text never lingers. */
export default function ResetDialog({ preview, onClose, onDone, onFailure }: ResetDialogProps) {
  const reset = useResetAllData();
  const [typed, setTyped] = useState("");
  const [phraseError, setPhraseError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  // Set at once, so a double click can never send the request twice.
  const inFlight = useRef(false);

  function confirm() {
    if (!phraseOk(typed) || inFlight.current) return;
    inFlight.current = true;
    setError(null);
    setPhraseError(null);
    reset.mutate(undefined, {
      onSuccess: (result) => onDone(result),
      onError: (e) => {
        const failure = describeResetError(e);
        if (failure.kind === "phrase") setPhraseError(failure.message);
        else if (failure.kind === "rate" || failure.kind === "forbidden" || failure.kind === "other") setError(failure.message);
        else onFailure(failure);
      },
      onSettled: () => {
        inFlight.current = false;
      },
    });
  }

  return (
    <ConfirmDialog
      isOpen
      destructive
      title="Reset all data"
      confirmLabel="Reset all data"
      loading={reset.isPending}
      canConfirm={phraseOk(typed)}
      error={error}
      onCancel={onClose}
      onConfirm={confirm}
    >
      <p className="text-sm font-medium text-error-700 dark:text-error-400">This permanently deletes the app’s data. It cannot be undone.</p>
      <p className="text-sm text-gray-700 dark:text-gray-300">
        <strong>{formatCount(preview.total)}</strong> {preview.total === 1 ? "record" : "records"} will be deleted. {moneyText(preview.moneyInWallets)}
      </p>
      {preview.warning && <p className="text-sm text-warning-700 dark:text-orange-300">{preview.warning}</p>}
      <p className="text-sm text-gray-600 dark:text-gray-400">{SIGN_UP_REMINDER}</p>
      <div>
        <label htmlFor="reset-phrase" className="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-400">
          Type <span className="font-mono">{CONFIRM_PHRASE}</span> to confirm.
        </label>
        <Input
          id="reset-phrase"
          value={typed}
          autoComplete="off"
          spellCheck={false}
          disabled={reset.isPending}
          aria-invalid={Boolean(phraseError)}
          onChange={(e) => {
            setTyped(e.target.value);
            setPhraseError(null);
          }}
        />
        {phraseError && (
          <p role="alert" className="mt-1.5 text-sm text-error-600 dark:text-error-500">
            {phraseError}
          </p>
        )}
      </div>
    </ConfirmDialog>
  );
}
