import { TableBody, TableCell, TableRow } from "@/components/ui/table";
import { cn } from "@/utils";

interface TableRowSkeletonProps {
  columns: number;
  rows: number;
  /** Zero-based column indexes that render an avatar circle beside the bar. */
  avatarInColumns?: number[];
  avatarClassName?: string;
}

const pulse = "animate-pulse bg-gray-100 dark:bg-white/5";

const TableRowSkeleton: React.FC<TableRowSkeletonProps> = ({
  columns,
  rows,
  avatarInColumns = [],
  avatarClassName,
}) => (
  <TableBody className="divide-y divide-gray-100 dark:divide-white/5">
    {Array.from({ length: rows }, (_, r) => (
      <TableRow key={r}>
        {Array.from({ length: columns }, (_, c) => (
          <TableCell key={c} className="px-5 py-4 sm:px-6">
            <div className="flex items-center gap-3">
              {avatarInColumns.includes(c) && (
                <span className={cn("size-10 rounded-full", pulse, avatarClassName)} />
              )}
              <span className={cn("h-4 w-full max-w-40 rounded", pulse)} />
            </div>
          </TableCell>
        ))}
      </TableRow>
    ))}
  </TableBody>
);

export default TableRowSkeleton;
