import type { ReactNode } from "react";
import Button from "@/components/ui/button/Button";
import { Modal } from "@/components/ui/modal";

interface ConfirmDialogProps {
  isOpen: boolean;
  title: string;
  description?: string;
  confirmLabel: string;
  /** Red confirm button for destructive actions (reject, suspend). */
  destructive?: boolean;
  loading?: boolean;
  /** Disable confirm until the content (e.g. a required reason) is valid. */
  canConfirm?: boolean;
  error?: string | null;
  onConfirm: () => void;
  onCancel: () => void;
  children?: ReactNode;
}

export default function ConfirmDialog({
  isOpen,
  title,
  description,
  confirmLabel,
  destructive = false,
  loading = false,
  canConfirm = true,
  error,
  onConfirm,
  onCancel,
  children,
}: ConfirmDialogProps) {
  return (
    <Modal isOpen={isOpen} onClose={loading ? () => undefined : onCancel} className="m-4 max-w-[480px] p-6" showCloseButton={false}>
      <div role="alertdialog" aria-label={title} className="space-y-4">
        <h2 className="text-lg font-semibold text-gray-800 dark:text-white/90">{title}</h2>
        {description && (
          <p className="text-sm text-gray-500 dark:text-gray-400">{description}</p>
        )}
        {children}
        {error && (
          <p role="alert" className="text-sm text-error-600 dark:text-error-500">
            {error}
          </p>
        )}
        <div className="flex justify-end gap-3">
          <Button type="button" size="sm" variant="outline" onClick={onCancel} disabled={loading}>
            Cancel
          </Button>
          <Button
            type="button"
            size="sm"
            className={destructive ? "!bg-error-500 hover:!bg-error-600 disabled:!bg-error-300" : ""}
            onClick={onConfirm}
            disabled={loading || !canConfirm}
          >
            {loading ? (
              <span className="inline-flex items-center gap-2">
                <span aria-hidden className="size-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
                Working…
              </span>
            ) : (
              confirmLabel
            )}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
