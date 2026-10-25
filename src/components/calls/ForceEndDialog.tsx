import { useState } from "react";
import { useForceEndCall } from "@/api/calls/hooks";
import ConfirmDialog from "@/components/common/ConfirmDialog";
import TextArea from "@/components/form/input/TextArea";
import { describeError } from "@/lib/errors";

interface ForceEndDialogProps {
  callId: string;
  onClose: () => void;
  /** Called with a short message when the call was already over (409). */
  onAlreadyOver: () => void;
}

/** Confirm, optional reason (3 to 200 characters, written to the audit log), then end the call. */
export default function ForceEndDialog({ callId, onClose, onAlreadyOver }: ForceEndDialogProps) {
  const end = useForceEndCall();
  const [reason, setReason] = useState("");
  const trimmed = reason.trim();
  const valid = trimmed === "" || (trimmed.length >= 3 && trimmed.length <= 200);

  return (
    <ConfirmDialog
      isOpen
      title="End this call?"
      description="This ends the call now. If it is live, the caller is charged for the time so far and the host is credited. Both people are removed from the channel."
      confirmLabel="End call"
      destructive
      loading={end.isPending}
      canConfirm={valid}
      error={
        end.isError && end.error && describeError(end.error).code !== "CALL_ALREADY_OVER"
          ? describeError(end.error, "Could not end the call.").message
          : null
      }
      onCancel={onClose}
      onConfirm={() =>
        end.mutate(
          { id: callId, reason: trimmed || undefined },
          {
            onSuccess: onClose,
            onError: (error) => {
              // The call finished on its own first: not an error, the screen refetches.
              if (describeError(error).code === "CALL_ALREADY_OVER") {
                onClose();
                onAlreadyOver();
              }
            },
          },
        )
      }
    >
      <TextArea
        rows={3}
        value={reason}
        onChange={setReason}
        placeholder="Reason (optional, 3 to 200 characters). Recorded in the audit log."
        error={!valid}
        hint={valid ? `${trimmed.length}/200` : "Use 3 to 200 characters, or leave it empty."}
      />
    </ConfirmDialog>
  );
}
