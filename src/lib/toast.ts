// A tiny toast store (no provider, no dependency). Call toast("Saved") from anywhere;
// <Toaster /> renders whatever is queued.

export interface Toast {
  id: number;
  kind: "success" | "error";
  message: string;
}

const TIMEOUT_MS = 5000;
let toasts: Toast[] = [];
let nextId = 1;
const listeners = new Set<() => void>();

const emit = () => listeners.forEach((l) => l());

export function dismissToast(id: number) {
  toasts = toasts.filter((t) => t.id !== id);
  emit();
}

export function toast(message: string, kind: Toast["kind"] = "success") {
  const id = nextId++;
  toasts = [...toasts, { id, kind, message }];
  emit();
  setTimeout(() => dismissToast(id), TIMEOUT_MS);
}

export const subscribeToasts = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

/** The current list. The array identity only changes when the list does. */
export const getToasts = () => toasts;
