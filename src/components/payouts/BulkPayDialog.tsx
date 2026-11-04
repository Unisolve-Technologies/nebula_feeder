import { useMemo, useRef, useState } from "react";
import { useBulkPay } from "@/api/payouts/hooks";
import type { BulkPayResult } from "@/api/payouts/types";
import { Money } from "@/components/payouts/PayoutBits";
import TextArea from "@/components/form/input/TextArea";
import Badge from "@/components/ui/badge/Badge";
import Button from "@/components/ui/button/Button";
import { Modal } from "@/components/ui/modal";
import { useIdempotencyKey } from "@/hooks/useIdempotencyKey";
import {
  buildBulkBody,
  describeBulkError,
  failedIds,
  failureReason,
  hostsText,
  noteTooLong,
  rangeText,
  resultCsv,
  resultFilename,
  summarize,
  totalPayable,
  type OverviewRowLike,
} from "@/lib/bulkPay";
import { saveBlob } from "@/lib/download";
import { formatDate } from "@/lib/format";
import { MAX_NOTE } from "@/lib/payouts";
import { cn } from "@/utils";

interface PayRow extends OverviewRowLike {
  hostName: string | null;
}

interface BulkPayDialogProps {
  /** The hosts chosen, frozen when the dialog opened: the run pays exactly these, whatever the list does behind it. */
  rows: PayRow[];
  /** The date the overview was loaded with. */
  to: string;
  onClose: () => void;
  /** The admin pressed Done on the result: the screen reloads and decides what stays selected. */
  onDone: (keepSelected: string[]) => void;
}

type Phase = "confirm" | "running" | "unknown" | "result";

const TONE = {
  success: "border-success-300 bg-success-50 text-success-700 dark:border-success-500/40 dark:bg-success-500/10 dark:text-success-400",
  warning: "border-warning-300 bg-warning-50 text-warning-800 dark:border-warning-500/40 dark:bg-warning-500/10 dark:text-orange-300",
  error: "border-error-300 bg-error-50 text-error-700 dark:border-error-500/40 dark:bg-error-500/10 dark:text-error-400",
} as const;

function Spinner() {
  return <span aria-hidden className="inline-block size-4 animate-spin rounded-full border-2 border-current border-t-transparent" />;
}

export default function BulkPayDialog({ rows, to, onClose, onDone }: BulkPayDialogProps) {
  const pay = useBulkPay();
  // One key for this opening of the dialog. It changes only when the note changes before anything was sent,
  // or after the server refused the run for sure. A retry after "no answer" reuses it, so nobody is paid twice.
  const { key, rotate } = useIdempotencyKey();
  const [note, setNote] = useState("");
  const [phase, setPhase] = useState<Phase>("confirm");
  const [result, setResult] = useState<BulkPayResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  // Set at once, so a very fast double click cannot start a second request.
  const inFlight = useRef(false);

  const body = useMemo(() => buildBulkBody(to, note, rows), [to, note, rows]);
  const total = totalPayable(rows);
  const noteProblem = noteTooLong(note);
  const locked = phase !== "confirm";

  function send() {
    if (inFlight.current || noteProblem) return;
    inFlight.current = true;
    setError(null);
    setPhase("running");
    pay.mutate(
      { body, key },
      {
        onSuccess: (r) => {
          setResult(r);
          setPhase("result");
        },
        onError: (e) => {
          const failure = describeBulkError(e);
          setError(failure.message);
          if (failure.kind === "unknown") {
            // The run may or may not have happened: keep the key and offer "Check again".
            setPhase("unknown");
          } else {
            // The server refused it, so nothing was paid; a corrected run gets a new key.
            setPhase("confirm");
            rotate();
          }
        },
        onSettled: () => {
          inFlight.current = false;
        },
      },
    );
  }

  const nameOf = (id: string) => rows.find((r) => r.hostId === id)?.hostName ?? "Unnamed host";

  function downloadResult() {
    if (!result) return;
    const csv = resultCsv(
      rows.map((r) => {
        const item = result.items.find((i) => i.hostId === r.hostId);
        return {
          hostName: r.hostName,
          hostId: r.hostId,
          status: item?.status ?? "failed",
          amount: item?.payout?.amount ?? null,
          reason: item?.status === "failed" ? failureReason(item.error) : "",
        };
      }),
    );
    saveBlob(new Blob([csv], { type: "text/csv;charset=utf-8" }), resultFilename(to));
  }

  // While paying the dialog cannot be closed; after "no answer" it can, with a warning to check first.
  const canClose = phase !== "running";

  return (
    <Modal isOpen onClose={canClose ? (phase === "result" ? () => onDone(failedIds(result?.items ?? [])) : onClose) : () => undefined} className="m-4 max-h-[90vh] max-w-[760px] overflow-y-auto p-6" showCloseButton={false}>
      <div role="dialog" aria-label={phase === "result" ? "Bulk payment result" : `Pay ${hostsText(rows.length)}`} className="space-y-4">
        {phase === "result" && result ? (
          <>
            <div role="status" className={cn("rounded-xl border p-4 text-base font-semibold", TONE[summarize(result).tone])}>
              {summarize(result).text}
            </div>
            <div className="max-h-80 overflow-auto rounded-xl border border-gray-200 dark:border-gray-800">
              <table className="w-full text-sm">
                <caption className="sr-only">Result for each host</caption>
                <thead className="sticky top-0 bg-gray-50 text-start text-xs text-gray-500 dark:bg-gray-900 dark:text-gray-400">
                  <tr>
                    <th scope="col" className="px-3 py-2 text-start font-medium">Host</th>
                    <th scope="col" className="px-3 py-2 text-start font-medium">Result</th>
                    <th scope="col" className="px-3 py-2 text-end font-medium">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 text-gray-800 dark:divide-white/5 dark:text-white/90">
                  {rows.map((r) => {
                    const item = result.items.find((i) => i.hostId === r.hostId);
                    const paid = item?.status === "paid";
                    return (
                      <tr key={r.hostId}>
                        <td className="px-3 py-2 text-gray-800 dark:text-white/90">{r.hostName ?? "Unnamed host"}</td>
                        <td className="px-3 py-2">
                          <Badge size="sm" color={paid ? "success" : "error"}>{paid ? "Paid" : "Failed"}</Badge>
                          {!paid && <div className="mt-1 text-xs text-error-600 dark:text-error-500">{failureReason(item?.error ?? null)}</div>}
                        </td>
                        <td className="px-3 py-2 text-end">{paid && item?.payout ? <Money value={item.payout.amount} /> : <span className="text-gray-400">—</span>}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <div className="flex flex-wrap justify-end gap-3">
              <Button type="button" size="sm" variant="outline" onClick={downloadResult}>
                Download this result
              </Button>
              <Button type="button" size="sm" onClick={() => onDone(failedIds(result.items))}>
                Done
              </Button>
            </div>
          </>
        ) : (
          <>
            <h2 className="text-lg font-semibold text-gray-800 dark:text-white/90">Pay {hostsText(rows.length)}?</h2>

            <div className="max-h-64 overflow-auto rounded-xl border border-gray-200 dark:border-gray-800">
              <table className="w-full text-sm">
                <caption className="sr-only">Hosts to pay</caption>
                <thead className="sticky top-0 bg-gray-50 text-xs text-gray-500 dark:bg-gray-900 dark:text-gray-400">
                  <tr>
                    <th scope="col" className="px-3 py-2 text-start font-medium">Host</th>
                    <th scope="col" className="px-3 py-2 text-start font-medium">Days</th>
                    <th scope="col" className="px-3 py-2 text-end font-medium">Payable</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 text-gray-800 dark:divide-white/5 dark:text-white/90">
                  {rows.map((r) => (
                    <tr key={r.hostId}>
                      <td className="px-3 py-2 text-gray-800 dark:text-white/90">{nameOf(r.hostId)}</td>
                      <td className="px-3 py-2 whitespace-nowrap text-gray-600 dark:text-gray-300">{rangeText(r, to)}</td>
                      <td className="px-3 py-2 text-end"><Money value={r.payable} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <dl className="flex flex-wrap items-baseline justify-between gap-3 rounded-xl bg-gray-50 p-4 dark:bg-white/5">
              <div>
                <dt className="text-xs text-gray-500 dark:text-gray-400">Total to pay</dt>
                <dd className="text-2xl font-semibold text-gray-900 tabular-nums dark:text-white" aria-label={`Total ${total}`}>
                  <Money value={total} strong />
                </dd>
              </div>
              <div className="text-end">
                <dt className="text-xs text-gray-500 dark:text-gray-400">Paid up to</dt>
                <dd className="text-sm font-medium text-gray-800 dark:text-white/90">{formatDate(to)}</dd>
              </div>
            </dl>

            <div>
              <p className="mb-1.5 text-sm font-medium text-gray-700 dark:text-gray-400">Note (optional)</p>
              <TextArea
                rows={2}
                value={note}
                onChange={(v) => {
                  setNote(v);
                  // The request changed, so it gets its own key. Only possible before anything was sent.
                  rotate();
                }}
                disabled={locked}
                placeholder="e.g. Weekly run 8 Nov"
                error={noteProblem !== null}
                hint={noteProblem ?? `${note.trim().length}/${MAX_NOTE}`}
              />
            </div>

            <p role="note" className="rounded-lg bg-warning-50 p-3 text-sm text-warning-800 dark:bg-warning-500/10 dark:text-orange-300">
              This records that you paid these hosts in cash. It cannot be undone, only reversed one payout at a time.
            </p>

            {phase === "running" && (
              <p role="status" className="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300">
                <Spinner />
                Paying {hostsText(rows.length)}… this can take several seconds. Do not close this window.
              </p>
            )}
            {error && (
              <p role="alert" className={cn("text-sm", phase === "unknown" ? "font-medium text-warning-700 dark:text-orange-300" : "text-error-600 dark:text-error-500")}>
                {error}
              </p>
            )}
            {phase === "unknown" && (
              <p className="text-xs text-gray-500 dark:text-gray-400">
                Checking again sends the same request with the same key, so hosts already paid are returned, not paid twice. If you close this window instead, look at the payout history before paying again.
              </p>
            )}

            <div className="flex justify-end gap-3">
              <Button type="button" size="sm" variant="outline" disabled={phase === "running"} onClick={onClose}>
                Cancel
              </Button>
              <Button type="button" size="sm" disabled={phase === "running" || noteProblem !== null} onClick={send}>
                {phase === "running" ? (
                  <span className="inline-flex items-center gap-2">
                    <Spinner /> Paying…
                  </span>
                ) : phase === "unknown" ? (
                  "Check again"
                ) : (
                  "Confirm payment"
                )}
              </Button>
            </div>
          </>
        )}
      </div>
    </Modal>
  );
}
