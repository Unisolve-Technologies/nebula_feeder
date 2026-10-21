import { useMemo, useRef, useState } from "react";
import Badge from "@/components/ui/badge/Badge";
import DataTable from "./DataTable";
import type { ColumnDef, DataTableResetHandle, OnSortParam } from "./DataTable";

interface User {
  id: number;
  name: string;
  email: string;
  role: string;
  active: boolean;
}

const ROLES = ["Admin", "Editor", "Viewer"];

// Mock dataset — replace with an API call that receives page, pageSize and sort.
const ALL_USERS: User[] = Array.from({ length: 57 }, (_, i) => ({
  id: i + 1,
  name: `User ${i + 1}`,
  email: `user${i + 1}@example.com`,
  role: ROLES[i % ROLES.length],
  active: i % 4 !== 0,
}));

// Module-scoped: columns are a model input and must keep a stable reference.
const columns: ColumnDef<User>[] = [
  { accessorKey: "name", header: "Name" },
  { accessorKey: "email", header: "Email" },
  { accessorKey: "role", header: "Role" },
  {
    accessorKey: "active",
    header: "Status",
    cell: ({ row }) => (
      <Badge size="sm" color={row.original.active ? "success" : "error"}>
        {row.original.active ? "Active" : "Inactive"}
      </Badge>
    ),
  },
];

export default function DataTableExample() {
  const tableRef = useRef<DataTableResetHandle>(null);
  const [pageIndex, setPageIndex] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [sort, setSort] = useState<OnSortParam>({ order: "", key: "" });
  const [selected, setSelected] = useState<number[]>([]);

  // Simulates server-side sorting + pagination.
  const pageData = useMemo(() => {
    const sorted = [...ALL_USERS];
    if (sort.order && sort.key) {
      const key = sort.key as keyof User;
      sorted.sort((a, b) => {
        const cmp = String(a[key]).localeCompare(String(b[key]), undefined, {
          numeric: true,
        });
        return sort.order === "asc" ? cmp : -cmp;
      });
    }
    return sorted.slice((pageIndex - 1) * pageSize, pageIndex * pageSize);
  }, [sort, pageIndex, pageSize]);

  return (
    <DataTable<User>
      ref={tableRef}
      columns={columns}
      data={pageData}
      noData={pageData.length === 0}
      selectable
      checkboxChecked={(row) => selected.includes(row.id)}
      onCheckBoxChange={(checked, row) =>
        setSelected((prev) =>
          checked ? [...prev, row.id] : prev.filter((id) => id !== row.id),
        )
      }
      onIndeterminateCheckBoxChange={(checked, rows) => {
        const ids = rows.map((r) => r.original.id);
        setSelected((prev) =>
          checked
            ? [...new Set([...prev, ...ids])]
            : prev.filter((id) => !ids.includes(id)),
        );
      }}
      pagingData={{ total: ALL_USERS.length, pageIndex, pageSize }}
      onPaginationChange={setPageIndex}
      onSelectChange={(size) => {
        setPageSize(size);
        setPageIndex(1);
      }}
      onSort={setSort}
    />
  );
}
