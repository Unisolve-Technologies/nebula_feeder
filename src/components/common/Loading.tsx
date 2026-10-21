import type { ReactNode } from "react";
import { cn } from "@/utils";

interface LoadingProps {
  loading: boolean;
  /** "cover" dims children and overlays a spinner; "default" swaps them for a spinner. */
  type?: "cover" | "default";
  children?: ReactNode;
  className?: string;
}

const Spinner = () => (
  <span
    role="status"
    aria-label="Loading"
    className="size-8 animate-spin rounded-full border-4 border-gray-200 border-t-brand-500 dark:border-gray-700 dark:border-t-brand-500"
  />
);

const Loading: React.FC<LoadingProps> = ({
  loading,
  type = "default",
  children,
  className,
}) => {
  if (type === "cover") {
    return (
      <div className={cn("relative", className)} aria-busy={loading}>
        {children}
        {loading && (
          <div className="absolute inset-0 z-1 flex items-center justify-center rounded-xl bg-white/60 dark:bg-gray-900/60">
            <Spinner />
          </div>
        )}
      </div>
    );
  }

  return loading ? (
    <div className={cn("flex items-center justify-center py-10", className)}>
      <Spinner />
    </div>
  ) : (
    <>{children}</>
  );
};

export default Loading;
