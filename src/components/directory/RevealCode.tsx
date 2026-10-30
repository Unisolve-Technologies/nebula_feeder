import { useEffect, useEffectEvent, useRef, useState } from "react";
import { otpApi } from "@/api/otp/api";
import type { OtpCode, OtpLog } from "@/api/otp/types";
import ConfirmDialog from "@/components/common/ConfirmDialog";
import Button from "@/components/ui/button/Button";
import { Modal } from "@/components/ui/modal";
import { copyText } from "@/lib/clipboard";
import { CODE_VISIBLE_MS, describeRevealError } from "@/lib/directory";
import { formatIstDateTime } from "@/lib/ist";
import { ApiError } from "@/lib/http";

interface RevealCodeProps {
  log: OtpLog;
  onClose: () => void;
  /** The server says the code was wiped: refresh the list so the row shows it as gone. */
  onPurged: () => void;
}

/**
 * Confirm, fetch once, show the code for 30 seconds, then forget it.
 * The code lives in this component's state only: never in the URL, storage, the query cache or logs,
 * which is why this calls the API directly instead of through react-query.
 */
export default function RevealCode({ log, onClose, onPurged }: RevealCodeProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [purged, setPurged] = useState(false);
  const [revealed, setRevealed] = useState<OtpCode | null>(null);
  const [secondsLeft, setSecondsLeft] = useState(CODE_VISIBLE_MS / 1000);
  const inFlight = useRef(false);
  const closed = useRef(false);

  function close() {
    closed.current = true;
    setRevealed(null);
    onClose();
  }
  const autoHide = useEffectEvent(() => close());

  // Both timers only run while a code is on screen. When the 30 seconds are up the code is dropped.
  const shown = revealed !== null;
  useEffect(() => {
    if (!shown) return;
    const tick = setInterval(() => setSecondsLeft((s) => s - 1), 1000);
    const hide = setTimeout(() => autoHide(), CODE_VISIBLE_MS);
    return () => {
      clearInterval(tick);
      clearTimeout(hide);
    };
  }, [shown]);

  // Leaving the page drops the state with the component; this also ignores an answer that arrives late.
  useEffect(() => {
    // Reset on mount too: StrictMode runs this effect's cleanup once before the real mount.
    closed.current = false;
    return () => {
      closed.current = true;
    };
  }, []);

  async function reveal() {
    if (inFlight.current) return;
    inFlight.current = true;
    setLoading(true);
    setError(null);
    try {
      const result = await otpApi.code(log.id);
      if (!closed.current) setRevealed(result);
    } catch (e) {
      if (closed.current) return;
      const api = e instanceof ApiError ? e : null;
      const view = describeRevealError(api?.status, api?.code);
      setError(view.message);
      if (view.purged) {
        setPurged(true);
        onPurged();
      }
    } finally {
      inFlight.current = false;
      if (!closed.current) setLoading(false);
    }
  }

  if (revealed) {
    return (
      <Modal isOpen onClose={close} className="m-4 max-w-[440px] p-6" showCloseButton={false}>
        <div role="dialog" aria-label={`OTP for ${revealed.phone}`} className="space-y-4">
          <h2 className="text-lg font-semibold text-gray-800 dark:text-white/90">OTP for {revealed.phone}</h2>
          <p
            className="rounded-xl bg-gray-50 py-5 text-center font-mono text-4xl font-semibold tracking-[0.4em] text-gray-900 dark:bg-white/5 dark:text-white"
            aria-label={`Code ${revealed.code.split("").join(" ")}`}
          >
            {revealed.code}
          </p>
          {revealed.usable ? (
            <p role="alert" className="rounded-lg border border-error-300 bg-error-50 p-3 text-sm font-medium text-error-700 dark:border-error-500/40 dark:bg-error-500/10 dark:text-error-400">
              This code is still valid and can log in as this user. Do not share it.
            </p>
          ) : (
            <p className="rounded-lg bg-gray-100 p-3 text-sm text-gray-600 dark:bg-white/5 dark:text-gray-400">Already used or expired</p>
          )}
          <p className="text-xs text-gray-500 dark:text-gray-400">
            Expires {formatIstDateTime(revealed.expiresAt)}. Hides in {Math.max(secondsLeft, 0)}s.
          </p>
          <div className="flex justify-end gap-3">
            <Button type="button" size="sm" variant="outline" onClick={() => void copyText(revealed.code, "Code copied")}>
              Copy
            </Button>
            <Button type="button" size="sm" onClick={close}>
              Close
            </Button>
          </div>
        </div>
      </Modal>
    );
  }

  return (
    <ConfirmDialog
      isOpen
      title="Show OTP code"
      description={`Show the OTP for ${log.phone}? This is recorded in the audit log.`}
      confirmLabel="Show code"
      loading={loading}
      canConfirm={!purged}
      error={error}
      onCancel={close}
      onConfirm={() => void reveal()}
    />
  );
}
