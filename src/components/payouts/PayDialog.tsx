import { useRef, useState } from "react";
import { usePayHost } from "@/api/payouts/hooks";
import type { PayoutPreview } from "@/api/payouts/types";
import ConfirmDialog from "@/components/common/ConfirmDialog";
import TextArea from "@/components/form/input/TextArea";
import { useIdempotencyKey } from "@/hooks/useIdempotencyKey";
import { ApiError } from "@/lib/http";
import { formatDate, formatRupees } from "@/lib/format";
import { MAX_NOTE, describePayError, isDefinitiveFailure, previewRange } from "@/lib/payouts";
import { toast } from "@/lib/toast";

interface PayDialogProps {
  /**
   * The preview the admin reviewed, frozen when the dialog opened. The payout settles
   * exactly this range, even if the live preview changes while the dialog is open.
   */
  preview: PayoutPreview;
  /** The live preview, so a refetch that shows the days are gone disables the button. */
  stillPayable: boolean;
  onClose: () => void;
}

export default function PayDialog({ preview, stillPayable, onClose }: PayDialogProps) {
  const pay = usePayHost(preview.hostId);
  // One key for this opening of the dialog: every click and retry reuses it.
  const { key, rotate } = useIdempotencyKey();
  const [note, setNote] = useState("");
  const [handed, setHanded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Set synchronously, so a very fast double-click cannot start a second request
  // before React has re-rendered the button as disabled.
  const inFlight = useRef(false);

  const range = previewRange(preview.days);
  const name = preview.hostName ?? "this host";
  const amount = formatRupees(preview.payable);
  const noteTooLong = note.trim().length > MAX_NOTE;

  function confirm() {
    if (!range || inFlight.current) return;
    inFlight.current = true;
    setError(null);
    const trimmed = note.trim();
    pay.mutate(
      { key, body: { from: range.from, to: range.to, ...(trimmed ? { note: trimmed } : {}) } },
      {
        onSuccess: (result) => {
          toast(`Paid ${formatRupees(result.amount)} to ${name}`);
          onClose();
        },
        onSettled: () => {
          inFlight.current = false;
        },
        onError: (e) => {
          const api = e instanceof ApiError ? e : null;
          setError(describePayError(api?.code, api?.message ?? "", api?.details));
          // A definite rejection means nothing was paid, so a corrected retry gets a fresh key.
          // An unknown outcome (network error, 5xx) keeps the same key so a retry cannot pay twice.
          if (isDefinitiveFailure(e)) rotate();
        },
      },
    );
  }

  return (
    <ConfirmDialog
      isOpen
      title="Mark as paid in cash"
      confirmLabel="Mark as paid"
      loading={pay.isPending}
      canConfirm={handed && !noteTooLong && stillPayable && range !== null}
      error={error}
      onCancel={onClose}
      onConfirm={confirm}
    >
      <dl className="grid grid-cols-2 gap-x-4 gap-y-1 text-sm">
        <dt className="text-gray-500 dark:text-gray-400">Host</dt>
        <dd className="text-gray-800 dark:text-white/90">{name}</dd>
        <dt className="text-gray-500 dark:text-gray-400">Days</dt>
        <dd className="text-gray-800 dark:text-white/90">
          {range ? `${formatDate(range.from)} to ${formatDate(range.to)}` : "-"} ({preview.days.length}{" "}
          {preview.days.length === 1 ? "day" : "days"})
        </dd>
      </dl>
      <p className="text-3xl font-semibold text-gray-900 dark:text-white" aria-label={`Amount to hand over ${amount}`}>
        {amount}
      </p>
      <div>
        <TextArea
          rows={2}
          value={note}
          onChange={setNote}
          placeholder="Note (optional, up to 200 characters)"
          error={noteTooLong}
          hint={`${note.trim().length}/${MAX_NOTE}`}
        />
      </div>
      <label className="flex items-start gap-2 text-sm text-gray-800 dark:text-white/90">
        <input type="checkbox" className="mt-0.5" checked={handed} disabled={pay.isPending} onChange={(e) => setHanded(e.target.checked)} />
        I have handed {amount} in cash to {name}
      </label>
      {!stillPayable && (
        <p role="status" className="text-sm text-warning-600 dark:text-orange-400">
          These days can no longer be paid. Close this and review the refreshed list.
        </p>
      )}
    </ConfirmDialog>
  );
}
