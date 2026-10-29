import type { ReactNode } from "react";
import { ApiError } from "@/lib/http";
import Button from "@/components/ui/button/Button";

interface QueryStatusProps {
  isPending: boolean;
  isError: boolean;
  error: unknown;
  isEmpty: boolean;
  emptyMessage: string;
  onRetry: () => void;
  /** Shown instead of the default text when the server answers 403. */
  forbiddenMessage?: string;
  children: ReactNode;
}

/** Loading skeleton, error with retry, empty message, or the content. */
export default function QueryStatus({
  isPending,
  isError,
  error,
  isEmpty,
  emptyMessage,
  onRetry,
  forbiddenMessage = "You do not have permission to view this.",
  children,
}: QueryStatusProps) {
  if (isPending) {
    return (
      <div className="space-y-3 p-5" aria-hidden>
        {[0, 1, 2, 3, 4].map((i) => (
          <div key={i} className="h-12 animate-pulse rounded-lg bg-gray-100 dark:bg-white/5" />
        ))}
      </div>
    );
  }
  if (isError) {
    const forbidden = error instanceof ApiError && error.status === 403;
    return (
      <div className="space-y-3 py-10 text-center">
        <p className="text-error-600 dark:text-error-500">
          {forbidden
            ? forbiddenMessage
            : "Couldn't load the list."}
        </p>
        {!forbidden && (
          <Button size="sm" variant="outline" onClick={onRetry}>
            Try again
          </Button>
        )}
      </div>
    );
  }
  if (isEmpty) {
    return (
      <p className="py-10 text-center text-gray-500 dark:text-gray-400">{emptyMessage}</p>
    );
  }
  return <>{children}</>;
}
