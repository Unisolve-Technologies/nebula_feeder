import { useRef, useState } from "react";
import { useAdjustHost } from "@/api/payouts/hooks";
import type { AdjustmentKind } from "@/api/payouts/types";
import ConfirmDialog from "@/components/common/ConfirmDialog";
import Input from "@/components/form/input/InputField";
import TextArea from "@/components/form/input/TextArea";
import Label from "@/components/form/Label";
import { useIdempotencyKey } from "@/hooks/useIdempotencyKey";
import { formatRupees } from "@/lib/format";
import { ApiError } from "@/lib/http";
import {
  describeAdjustmentError,
  exceedsBalance,
  isDefinitiveFailure,
  parseAdjustmentAmount,
  validateReason,
} from "@/lib/payouts";
import { toast } from "@/lib/toast";

interface AdjustDialogProps {
  hostId: string;
  hostName: string | null;
  kind: AdjustmentKind;
  /** The host's current balance, to warn before a debit that would overdraw it. */
  balance: number;
  onClose: () => void;
}

export default function AdjustDialog({ hostId, hostName, kind, balance, onClose }: AdjustDialogProps) {
  const adjust = useAdjustHost(hostId);
  // One key per opening of the dialog; reused for every click and retry.
  const { key, rotate } = useIdempotencyKey();
  const [amountText, setAmountText] = useState("");
  const [reason, setReason] = useState("");
  const [touched, setTouched] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Set synchronously, so a very fast double-click cannot start a second request.
  const inFlight = useRef(false);

  const amount = parseAdjustmentAmount(amountText);
  const reasonError = validateReason(reason);
  const overdraw = kind === "debit" && amount.value !== null && exceedsBalance(amount.value, balance);
  const valid = amount.value !== null && reasonError === null && !overdraw;
  const credit = kind === "credit";

  function confirm() {
    setTouched(true);
    if (!valid || amount.value === null || inFlight.current) return;
    inFlight.current = true;
    setError(null);
    adjust.mutate(
      { key, body: { kind, amount: amount.value, reason: reason.trim() } },
      {
        onSuccess: (result) => {
          toast(
            credit
              ? `Added ${formatRupees(result.amount)}`
              : `Deducted ${formatRupees(result.amount)}. New balance ${formatRupees(result.balance)}`,
          );
          onClose();
        },
        onSettled: () => {
          inFlight.current = false;
        },
        onError: (e) => {
          const api = e instanceof ApiError ? e : null;
          setError(describeAdjustmentError(api?.code, api?.message ?? "", api?.details));
          // Rejected for sure: nothing was recorded, so a corrected retry gets a new key.
          // Unknown outcome (network, 5xx): keep the key so the retry cannot apply twice.
          if (isDefinitiveFailure(e)) rotate();
        },
      },
    );
  }

  return (
    <ConfirmDialog
      isOpen
      title={credit ? "Add money (credit)" : "Take money (debit)"}
      confirmLabel={credit ? "Add money" : "Take money"}
      destructive={!credit}
      loading={adjust.isPending}
      canConfirm={valid || !touched}
      error={error}
      onCancel={onClose}
      onConfirm={confirm}
    >
      <p className="text-sm text-gray-600 dark:text-gray-400">
        {hostName ?? "This host"}'s balance: <strong className="text-gray-900 dark:text-white">{formatRupees(balance)}</strong>
      </p>
      <div>
        <Label htmlFor="adjust-amount">Amount (₹)</Label>
        <Input
          id="adjust-amount"
          inputMode="decimal"
          value={amountText}
          onChange={(e) => setAmountText(e.target.value)}
          error={(touched && amount.error !== null) || overdraw}
          hint={
            overdraw
              ? `The host only has ${formatRupees(balance)}. A debit can never take the balance below zero.`
              : touched && amount.error
                ? amount.error
                : "Up to 2 decimals."
          }
        />
      </div>
      <div>
        <Label htmlFor="adjust-reason">Reason (shown in the audit log)</Label>
        <TextArea
          rows={3}
          value={reason}
          onChange={setReason}
          placeholder="3 to 200 characters"
          error={touched && reasonError !== null}
          hint={touched && reasonError ? reasonError : `${reason.trim().length}/200`}
        />
      </div>
      <p className="text-xs text-gray-500 dark:text-gray-400">
        A credit or debit is recorded on today's date and added to the next payout.
      </p>
    </ConfirmDialog>
  );
}
