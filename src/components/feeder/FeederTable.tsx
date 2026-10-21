import { useTranslation } from "react-i18next";
import {
  useDeleteFeeder,
  useUpdateFeeder,
  type Feeder,
  type FeederStatus,
} from "@/api/feeders";
import Badge from "@/components/ui/badge/Badge";
import Button from "@/components/ui/button/Button";
import {
  Table,
  TableBody,
  TableCell,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

const statusColor: Record<FeederStatus, "success" | "error" | "warning"> = {
  online: "success",
  offline: "error",
  maintenance: "warning",
};

const headCell =
  "px-5 py-3 text-start text-theme-xs font-medium text-gray-500 dark:text-gray-400";
const bodyCell = "px-5 py-4 text-theme-sm text-gray-700 dark:text-gray-300";

interface FeederTableProps {
  feeders: Feeder[];
}

export default function FeederTable({ feeders }: FeederTableProps) {
  const { t } = useTranslation();
  const update = useUpdateFeeder();
  const remove = useDeleteFeeder();

  return (
    <div className="overflow-x-auto">
      <Table>
        <TableHeader className="border-b border-gray-100 dark:border-white/5">
          <TableRow>
            <TableCell isHeader className={headCell}>
              {t("feeders.columns.name")}
            </TableCell>
            <TableCell isHeader className={headCell}>
              {t("feeders.columns.location")}
            </TableCell>
            <TableCell isHeader className={headCell}>
              {t("feeders.columns.status")}
            </TableCell>
            <TableCell isHeader className={headCell}>
              {t("feeders.columns.level")}
            </TableCell>
            <TableCell isHeader className={headCell}>
              {t("feeders.columns.actions")}
            </TableCell>
          </TableRow>
        </TableHeader>
        <TableBody className="divide-y divide-gray-100 dark:divide-white/5">
          {feeders.map((f) => (
            <TableRow key={f.id}>
              <TableCell className={`${bodyCell} font-medium`}>
                {f.name}
              </TableCell>
              <TableCell className={bodyCell}>{f.location}</TableCell>
              <TableCell className={bodyCell}>
                <Badge size="sm" color={statusColor[f.status]}>
                  {t(`feeders.status.${f.status}`)}
                </Badge>
              </TableCell>
              <TableCell className={bodyCell}>{f.levelPct}%</TableCell>
              <TableCell className={bodyCell}>
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    className="!px-3 !py-1.5"
                    onClick={() =>
                      update.mutate({ id: f.id, patch: { enabled: !f.enabled } })
                    }
                  >
                    {f.enabled ? t("feeders.disable") : t("feeders.enable")}
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    className="!px-3 !py-1.5"
                    onClick={() => remove.mutate(f.id)}
                  >
                    {t("common.delete")}
                  </Button>
                </div>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      {(update.isError || remove.isError) && (
        <p className="px-5 py-3 text-theme-sm text-error-600 dark:text-error-500">
          {t("feeders.mutationError")}
        </p>
      )}
    </div>
  );
}
