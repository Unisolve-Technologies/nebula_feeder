import { useEffect, useEffectEvent, useRef, type ReactNode } from "react";

interface DrawerProps {
  title: string;
  onClose: () => void;
  children: ReactNode;
}

/** A right-hand slide-over. Escape and the backdrop close it; focus moves into it on open. */
export default function Drawer({ title, onClose, children }: DrawerProps) {
  const closeRef = useRef<HTMLButtonElement>(null);

  // An effect event always sees the latest onClose without re-running the effect
  // (which would steal focus back to the Close button on every parent render).
  const onKey = useEffectEvent((e: KeyboardEvent) => {
    if (e.key === "Escape") onClose();
  });

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      previous?.focus?.();
    };
  }, []);

  return (
    <div className="fixed inset-0 z-99999 flex justify-end">
      <div className="absolute inset-0 bg-gray-900/40" onClick={onClose} aria-hidden />
      <aside
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="relative flex h-full w-full max-w-2xl flex-col overflow-y-auto bg-white shadow-theme-xl dark:bg-gray-900"
      >
        <div className="sticky top-0 z-1 flex items-center justify-between border-b border-gray-200 bg-white px-5 py-4 dark:border-gray-800 dark:bg-gray-900">
          <h2 className="text-lg font-semibold text-gray-800 dark:text-white/90">{title}</h2>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="rounded-full bg-gray-100 px-3 py-1.5 text-sm text-gray-600 hover:bg-gray-200 dark:bg-gray-800 dark:text-gray-300"
          >
            Close
          </button>
        </div>
        <div className="space-y-5 p-5">{children}</div>
      </aside>
    </div>
  );
}
