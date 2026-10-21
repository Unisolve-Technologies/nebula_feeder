import type { ReactNode } from "react";
import {
  Table,
  TableBody,
  TableCell,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

const head =
  "px-5 py-3 text-start text-theme-xs font-medium whitespace-nowrap text-gray-500 dark:text-gray-400";

export const cellClass =
  "px-5 py-4 text-start text-theme-sm text-gray-700 dark:text-gray-300";

interface ReferenceTableProps {
  headers: string[];
  children: ReactNode;
}

export default function ReferenceTable({ headers, children }: ReferenceTableProps) {
  return (
    <div className="max-w-full overflow-x-auto">
      <Table>
        <TableHeader className="border-b border-gray-100 dark:border-white/5">
          <TableRow>
            {headers.map((h) => (
              <TableCell key={h} isHeader className={head}>
                {h}
              </TableCell>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody className="divide-y divide-gray-100 dark:divide-white/5">
          {children}
        </TableBody>
      </Table>
    </div>
  );
}
