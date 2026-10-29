import { useSyncExternalStore } from "react";
import { dismissToast, getToasts, subscribeToasts } from "@/lib/toast";
import { cn } from "@/utils";

/** Renders queued toasts in the corner. Mount once, near the root. */
export default function Toaster() {
  const toasts = useSyncExternalStore(subscribeToasts, getToasts);
  if (toasts.length === 0) return null;
  return (
    <div className="fixed end-4 bottom-4 z-999999 flex w-80 max-w-[calc(100vw-2rem)] flex-col gap-2" role="status" aria-live="polite">
      {toasts.map((t) => (
        <div
          key={t.id}
          className={cn(
            "flex items-start justify-between gap-3 rounded-lg px-4 py-3 text-sm text-white shadow-theme-lg",
            t.kind === "success" ? "bg-success-600" : "bg-error-600",
          )}
        >
          <span>{t.message}</span>
          <button type="button" aria-label="Dismiss" className="text-white/80 hover:text-white" onClick={() => dismissToast(t.id)}>
            ×
          </button>
        </div>
      ))}
    </div>
  );
}
