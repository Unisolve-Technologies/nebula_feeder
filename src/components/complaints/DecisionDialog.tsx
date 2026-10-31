import { useRef, useState } from "react";
import { useDecideComplaint } from "@/api/complaints/hooks";
import type { ComplaintDetail } from "@/api/complaints/api";
import ConfirmDialog from "@/components/common/ConfirmDialog";
import TextArea from "@/components/form/input/TextArea";
import { NOTE_MAX, NOTIFY_TEXT, describeDecisionError, noteProblem, suspendWarning, type DecisionFailure } from "@/lib/complaints";

export type Decision = "dismiss" | "suspend";

interface DecisionDialogProps {
  kind: Decision;
  complaint: ComplaintDetail;
  /** Opens the dismiss dialog from the suspend one, when the host can no longer be suspended. */
  onSwitchToDismiss: () => void;
  onClose: () => void;
  onDone: (detail: ComplaintDetail, kind: Decision) => void;
  /** A failure the screen has to act on (decided already, not found, no answer). The dialog closes first. */
  onFailure: (failure: DecisionFailure) => void;
}

/**
 * The note box and the confirm button for both decisions. Opened fresh each time, so the note starts
 * empty. The confirm button is off while the request runs, and a second click can never send it twice.
 */
export default function DecisionDialog({ kind, complaint, onSwitchToDismiss, onClose, onDone, onFailure }: DecisionDialogProps) {
  const { dismiss, suspend } = useDecideComplaint(complaint.id);
  const mutation = kind === "dismiss" ? dismiss : suspend;
  const [note, setNote] = useState("");
  const [touched, setTouched] = useState(false);
  const [noteError, setNoteError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [hostGone, setHostGone] = useState(false);
  // Set at once, so a very fast double click cannot start a second request.
  const inFlight = useRef(false);

  const problem = noteProblem(note);
  const isDismiss = kind === "dismiss";

  function confirm() {
    setTouched(true);
    if (problem || inFlight.current) return;
    inFlight.current = true;
    setError(null);
    setNoteError(null);
    mutation.mutate(note.trim(), {
      onSuccess: (detail) => onDone(detail, kind),
      onError: (e) => {
        const failure = describeDecisionError(e);
        if (failure.kind === "note") setNoteError(failure.message);
        else if (failure.kind === "unavailable") {
          // Suspending is impossible now, but dismissing still works: keep the dialog open and say so.
          setHostGone(true);
          setError(failure.message);
        } else if (failure.kind === "rate" || failure.kind === "forbidden" || failure.kind === "other") setError(failure.message);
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
      destructive={!isDismiss}
      title={isDismiss ? "Dismiss complaint" : "Suspend host"}
      confirmLabel={isDismiss ? "Dismiss complaint" : "Suspend host"}
      loading={mutation.isPending}
      canConfirm={!problem && !hostGone}
      error={error}
      onCancel={onClose}
      onConfirm={confirm}
    >
      {!isDismiss && <p className="text-sm font-medium text-error-700 dark:text-error-400">{suspendWarning(complaint.host)}</p>}
      <div>
        <p className="mb-1.5 text-sm font-medium text-gray-700 dark:text-gray-400">{isDismiss ? "Why is this not valid?" : "Why is the host being suspended?"}</p>
        <TextArea
          rows={4}
          value={note}
          onChange={(v) => {
            setNote(v);
            setNoteError(null);
          }}
          disabled={mutation.isPending}
          placeholder="3 to 500 characters"
          error={Boolean(noteError) || (touched && problem !== null)}
          hint={noteError ?? (touched && problem ? problem : `${note.trim().length}/${NOTE_MAX}`)}
        />
      </div>
      {hostGone && (
        <button type="button" className="text-sm text-brand-500 underline hover:text-brand-600 dark:text-brand-400" onClick={onSwitchToDismiss}>
          Dismiss this complaint instead
        </button>
      )}
      <p className="text-xs text-gray-500 dark:text-gray-400">{NOTIFY_TEXT}</p>
    </ConfirmDialog>
  );
}
