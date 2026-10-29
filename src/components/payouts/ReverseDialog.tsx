import { useRef, useState } from "react";
import { useReversePayout } from "@/api/payouts/hooks";
import type { PayoutDetail } from "@/api/payouts/types";
import ConfirmDialog from "@/components/common/ConfirmDialog";
import TextArea from "@/components/form/input/TextArea";
import { useIdempotencyKey } from "@/hooks/useIdempotencyKey";
import { formatRupees } from "@/lib/format";
import { ApiError } from "@/lib/http";
import { REVERSE_REASON_MAX, describeReverseError, isDefinitiveFailure, isValidReverseReason } from "@/lib/payouts";
import { toast } from "@/lib/toast";

interface ReverseDialogProps {
  payout: PayoutDetail;
  onClose: () => void;
}

export default function ReverseDialog({ payout, onClose }: ReverseDialogProps) {
  const reverse = useReversePayout(payout.id);
  // One key per opening of the dialog; reused for every click and retry.
  const { key, rotate } = useIdempotencyKey();
  const [reason, setReason] = useState("");
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  // Set synchronously, so a very fast double-click cannot start a second request.
  const inFlight = useRef(false);

  const name = payout.hostName ?? "the host";
  const trimmedLength = reason.trim().length;
  const valid = isValidReverseReason(reason);

  function confirm() {
    if (!valid || inFlight.current) return;
    inFlight.current = true;
    setError(null);
    setFieldError(null);
    reverse.mutate(
      { key, body: { reason: reason.trim() } },
      {
        onSuccess: () => {
          toast("Payout reversed. You can now pay these days again.");
          onClose();
        },
        onSettled: () => {
          inFlight.current = false;
        },
        onError: (e) => {
          const api = e instanceof ApiError ? e : null;
          const view = describeReverseError(api?.status, api?.code, api?.message ?? "");
          setFieldError(view.field);
          setError(view.general);
          // Rejected for sure: nothing changed, so a retry gets a new key.
          // Unknown outcome (network, 5xx): keep the key so the retry cannot reverse twice.
          if (isDefinitiveFailure(e)) rotate();
        },
      },
    );
  }

  return (
    <ConfirmDialog
      isOpen
      destructive
      title="Reverse payout"
      confirmLabel="Reverse payout"
      description="Use this when the money did not reach the host, for example a bank transfer was returned."
      loading={reverse.isPending}
      canConfirm={valid}
      error={error}
      onCancel={onClose}
      onConfirm={confirm}
    >
      <ul className="list-disc space-y-1 ps-5 text-sm text-gray-700 dark:text-gray-300">
        <li>
          <strong>{formatRupees(payout.amount)}</strong> goes back to {name}'s balance.
        </li>
        <li>
          The {payout.days} {payout.days === 1 ? "day becomes" : "days become"} unpaid again.
        </li>
        <li>This payout stays in the history as Reversed.</li>
      </ul>
      <div>
        <p className="mb-1.5 text-sm font-medium text-gray-700 dark:text-gray-400">Reason (required)</p>
        <TextArea
          rows={3}
          value={reason}
          onChange={(v) => {
            setReason(v);
            setFieldError(null);
          }}
          placeholder="e.g. bank returned the transfer"
          error={fieldError !== null || trimmedLength > REVERSE_REASON_MAX}
          hint={fieldError ?? `${trimmedLength}/${REVERSE_REASON_MAX}`}
          disabled={reverse.isPending}
        />
      </div>
    </ConfirmDialog>
  );
}
