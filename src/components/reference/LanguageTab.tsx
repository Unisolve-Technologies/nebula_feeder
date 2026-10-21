import { useLanguages, useSetLanguageActive } from "@/api/reference/hooks";
import Badge from "@/components/ui/badge/Badge";
import { TableCell, TableRow } from "@/components/ui/table";
import { ApiError } from "@/lib/http";
import ActiveSwitch from "./ActiveSwitch";
import QueryStatus from "./QueryStatus";
import ReferenceTable, { cellClass } from "./ReferenceTable";
import ToggleError from "./ToggleError";

// English is the default language and the API refuses to deactivate it.
const DEFAULT_LANGUAGE_CODE = "en";

export default function LanguageTab({ canManage }: { canManage: boolean }) {
  const { data, isPending, isError, error, refetch, isFetching } = useLanguages();
  const toggle = useSetLanguageActive();

  const failure = toggle.isError
    ? toggle.error instanceof ApiError
      ? toggle.error.message
      : "Couldn't update the language."
    : null;

  return (
    <>
      <ToggleError message={failure} onDismiss={toggle.reset} />
      <QueryStatus
        isPending={isPending}
        isError={isError}
        error={error}
        isEmpty={data?.length === 0}
        emptyMessage="No languages found."
        onRetry={() => refetch()}
      >
        <div aria-busy={isFetching}>
          <ReferenceTable headers={["No.", "Language", "Native name", "Code", "Type", "Active"]}>
            {data?.map((lang, index) => {
              const locked = lang.code === DEFAULT_LANGUAGE_CODE;
              const pending = toggle.isPending && toggle.variables?.id === lang.id;
              return (
                <TableRow key={lang.id}>
                  <TableCell className={`${cellClass} w-16 tabular-nums text-gray-500 dark:text-gray-400`}>
                    {index + 1}
                  </TableCell>
                  <TableCell className={`${cellClass} font-medium`}>{lang.name}</TableCell>
                  <TableCell className={cellClass}>{lang.nativeName ?? "—"}</TableCell>
                  <TableCell className={cellClass}>{lang.code}</TableCell>
                  <TableCell className={cellClass}>
                    {lang.isScheduled ? (
                      <Badge size="sm" color="info">
                        Scheduled
                      </Badge>
                    ) : (
                      "—"
                    )}
                  </TableCell>
                  <TableCell className={cellClass}>
                    <ActiveSwitch
                      checked={lang.isActive ?? false}
                      label={`${lang.name} active`}
                      disabled={!canManage || locked || pending}
                      title={
                        locked
                          ? "English is the default language and cannot be deactivated"
                          : !canManage
                            ? "You do not have permission to change this"
                            : undefined
                      }
                      onChange={(isActive) => toggle.mutate({ id: lang.id, isActive })}
                    />
                  </TableCell>
                </TableRow>
              );
            })}
          </ReferenceTable>
        </div>
      </QueryStatus>
    </>
  );
}
