import { useRef, useState } from "react";
import { useLiftBlock } from "@/api/hostBlocks/hooks";
import type { BlockDetail } from "@/api/hostBlocks/api";
import ConfirmDialog from "@/components/common/ConfirmDialog";
import TextArea from "@/components/form/input/TextArea";
import { NOTE_MAX, REASON_HINT, describeLiftError, liftText, noteProblem, type LiftFailure } from "@/lib/hostBlocks";

interface LiftDialogProps {
  block: BlockDetail;
  onClose: () => void;
  onLifted: (updated: BlockDetail) => void;
  /** Already lifted or not found: the dialog closes and the screen refreshes what it shows. */
  onFailure: (failure: LiftFailure) => void;
}

/** Asks why, then lifts. Opened fresh each time, so the reason starts empty. Nobody is notified. */
export default function LiftDialog({ block, onClose, onLifted, onFailure }: LiftDialogProps) {
  const lift = useLiftBlock(block.id);
  const [note, setNote] = useState("");
  const [touched, setTouched] = useState(false);
  const [noteError, setNoteError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  // Set at once, so a very fast double click cannot start a second request.
  const inFlight = useRef(false);
  const problem = noteProblem(note);

  function confirm() {
    setTouched(true);
    if (problem || inFlight.current) return;
    inFlight.current = true;
    setError(null);
    setNoteError(null);
    lift.mutate(note.trim(), {
      onSuccess: onLifted,
      onError: (e) => {
        const failure = describeLiftError(e);
        if (failure.kind === "note") setNoteError(failure.message);
        else if (failure.kind === "already" || failure.kind === "notFound") onFailure(failure);
        else setError(failure.message);
      },
      onSettled: () => {
        inFlight.current = false;
      },
    });
  }

  return (
    <ConfirmDialog
      isOpen
      title="Lift this block?"
      confirmLabel="Lift block"
      loading={lift.isPending}
      canConfirm={!problem}
      error={error}
      onCancel={onClose}
      onConfirm={confirm}
    >
      <p className="text-sm text-gray-700 dark:text-gray-300">{liftText(block.user, block.host)}</p>
      <div>
        <p className="mb-1.5 text-sm font-medium text-gray-700 dark:text-gray-400">Reason</p>
        <TextArea
          rows={3}
          value={note}
          onChange={(v) => {
            setNote(v);
            setNoteError(null);
          }}
          disabled={lift.isPending}
          placeholder="e.g. Blocked by mistake"
          error={Boolean(noteError) || (touched && problem !== null)}
          hint={noteError ?? (touched && problem ? problem : `${note.trim().length}/${NOTE_MAX}`)}
        />
      </div>
      <p className="text-xs text-gray-500 dark:text-gray-400">{REASON_HINT}</p>
    </ConfirmDialog>
  );
}
