interface ToggleErrorProps {
  message?: string | false | null;
  onDismiss: () => void;
}

/** Inline failure banner for a rejected enable/disable (the switch has already rolled back). */
export default function ToggleError({ message, onDismiss }: ToggleErrorProps) {
  if (!message) return null;
  return (
    <div
      role="alert"
      className="mx-5 mb-3 flex items-center justify-between gap-3 rounded-lg bg-error-50 px-4 py-3 text-sm text-error-600 dark:bg-error-500/15 dark:text-error-500"
    >
      <span>{message}</span>
      <button type="button" onClick={onDismiss} className="font-medium underline">
        Dismiss
      </button>
    </div>
  );
}
