import { useState } from "react";
import {
  useApproveHost,
  useRejectHost,
  useSuspendHost,
  useUnsuspendHost,
} from "@/api/hosts/hooks";
import type { HostDetail } from "@/api/hosts/types";
import ConfirmDialog from "@/components/common/ConfirmDialog";
import TextArea from "@/components/form/input/TextArea";
import Button from "@/components/ui/button/Button";
import { useCan } from "@/hooks/useCan";
import { describeError, isStateConflict } from "@/lib/errors";

const STALE = "This host was already updated by someone else. The latest details are shown.";

type Dialog = "reject" | "suspend" | null;

export default function HostActions({ host }: { host: HostDetail }) {
  const can = useCan();
  const approve = useApproveHost(host.userId);
  const reject = useRejectHost(host.userId);
  const suspend = useSuspendHost(host.userId);
  const unsuspend = useUnsuspendHost(host.userId);

  const [dialog, setDialog] = useState<Dialog>(null);
  const [reason, setReason] = useState("");
  const [notice, setNotice] = useState<string | null>(null);

  const busy = approve.isPending || reject.isPending || suspend.isPending || unsuspend.isPending;
  const canReview = can("hosts.review");
  const canManage = can("hosts.manage");

  const fail = (error: unknown) =>
    setNotice(isStateConflict(error) ? STALE : describeError(error, "That did not work.").message);
  const close = () => {
    setDialog(null);
    setReason("");
  };

  const showApprove = host.status === "pending" && canReview;
  const showReject = host.status === "pending" && canReview;
  const showSuspend = host.status === "approved" && !host.isSuspended && canManage;
  const showUnsuspend = host.status === "approved" && host.isSuspended && canManage;
  if (!(showApprove || showReject || showSuspend || showUnsuspend)) return null;

  const trimmed = reason.trim();

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-3">
        {showApprove && (
          <Button
            size="sm"
            disabled={busy}
            onClick={() => {
              setNotice(null);
              approve.mutate(undefined, { onError: fail });
            }}
          >
            {approve.isPending ? "Approving…" : "Approve"}
          </Button>
        )}
        {showReject && (
          <Button size="sm" variant="outline" disabled={busy} onClick={() => setDialog("reject")}>
            Reject
          </Button>
        )}
        {showSuspend && (
          <Button size="sm" variant="outline" disabled={busy} onClick={() => setDialog("suspend")}>
            Suspend
          </Button>
        )}
        {showUnsuspend && (
          <Button
            size="sm"
            disabled={busy}
            onClick={() => {
              setNotice(null);
              unsuspend.mutate(undefined, { onError: fail });
            }}
          >
            {unsuspend.isPending ? "Working…" : "Unsuspend"}
          </Button>
        )}
      </div>
      {notice && (
        <p role="alert" className="text-sm text-error-600 dark:text-error-500">
          {notice}
        </p>
      )}

      <ConfirmDialog
        isOpen={dialog === "reject"}
        title="Reject this application?"
        description="The host will see this reason and can edit and re-submit."
        confirmLabel="Reject"
        destructive
        loading={reject.isPending}
        canConfirm={trimmed.length >= 5 && trimmed.length <= 500}
        error={reject.isError ? describeError(reject.error).message : null}
        onCancel={close}
        onConfirm={() =>
          reject.mutate(trimmed, {
            onSuccess: close,
            onError: (e) => {
              if (isStateConflict(e)) {
                close();
                fail(e);
              }
            },
          })
        }
      >
        <TextArea
          rows={4}
          value={reason}
          onChange={setReason}
          placeholder="Reason (5 to 500 characters)"
          hint={`${trimmed.length}/500`}
        />
      </ConfirmDialog>

      <ConfirmDialog
        isOpen={dialog === "suspend"}
        title="Suspend this host?"
        description="They go offline now and get no new calls. Calls already running finish normally."
        confirmLabel="Suspend"
        destructive
        loading={suspend.isPending}
        canConfirm={trimmed.length <= 500}
        error={suspend.isError ? describeError(suspend.error).message : null}
        onCancel={close}
        onConfirm={() =>
          suspend.mutate(trimmed || undefined, {
            onSuccess: close,
            onError: (e) => {
              if (isStateConflict(e)) {
                close();
                fail(e);
              }
            },
          })
        }
      >
        <TextArea
          rows={3}
          value={reason}
          onChange={setReason}
          placeholder="Reason (optional)"
          hint={`${trimmed.length}/500`}
        />
      </ConfirmDialog>
    </div>
  );
}
