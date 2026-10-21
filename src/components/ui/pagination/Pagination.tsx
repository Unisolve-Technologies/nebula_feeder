import { cn } from "@/utils";

interface PaginationProps {
  currentPage: number; // 1-based
  pageSize: number;
  total: number;
  onChange: (page: number) => void;
  previousLabel?: string;
  nextLabel?: string;
}

// Page numbers to show: first, last, and a window around the current page.
function getPages(current: number, last: number): (number | "gap")[] {
  const pages = new Set([1, last, current - 1, current, current + 1]);
  const sorted = [...pages].filter((p) => p >= 1 && p <= last).sort((a, b) => a - b);
  return sorted.flatMap((p, i) =>
    i > 0 && p - sorted[i - 1] > 1 ? (["gap", p] as const) : [p],
  );
}

const item =
  "inline-flex h-9 min-w-9 items-center justify-center rounded-lg px-3 text-theme-sm font-medium transition";

const Pagination: React.FC<PaginationProps> = ({
  currentPage,
  pageSize,
  total,
  onChange,
  previousLabel = "Previous",
  nextLabel = "Next",
}) => {
  const last = Math.max(1, Math.ceil(total / pageSize));
  const go = (page: number) => onChange(Math.min(Math.max(page, 1), last));

  return (
    <nav aria-label="Pagination">
      <ul className="flex items-center gap-1">
        <li>
          <button
            type="button"
            className={cn(item, "text-gray-700 hover:bg-gray-100 disabled:cursor-not-allowed disabled:opacity-50 dark:text-gray-400 dark:hover:bg-white/5")}
            disabled={currentPage <= 1}
            onClick={() => go(currentPage - 1)}
          >
            {previousLabel}
          </button>
        </li>
        {getPages(currentPage, last).map((page, i) =>
          page === "gap" ? (
            <li key={`gap-${i}`} aria-hidden className="px-1 text-gray-400">
              …
            </li>
          ) : (
            <li key={page}>
              <button
                type="button"
                aria-current={page === currentPage ? "page" : undefined}
                className={cn(
                  item,
                  page === currentPage
                    ? "bg-brand-500 text-white"
                    : "text-gray-700 hover:bg-gray-100 dark:text-gray-400 dark:hover:bg-white/5",
                )}
                onClick={() => go(page)}
              >
                {page}
              </button>
            </li>
          ),
        )}
        <li>
          <button
            type="button"
            className={cn(item, "text-gray-700 hover:bg-gray-100 disabled:cursor-not-allowed disabled:opacity-50 dark:text-gray-400 dark:hover:bg-white/5")}
            disabled={currentPage >= last}
            onClick={() => go(currentPage + 1)}
          >
            {nextLabel}
          </button>
        </li>
      </ul>
    </nav>
  );
};

export default Pagination;
