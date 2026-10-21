import { useSetStateActive, useStates } from "@/api/reference/hooks";
import Badge from "@/components/ui/badge/Badge";
import { TableCell, TableRow } from "@/components/ui/table";
import { ApiError } from "@/lib/http";
import ActiveSwitch from "./ActiveSwitch";
import QueryStatus from "./QueryStatus";
import ReferenceTable, { cellClass } from "./ReferenceTable";
import ToggleError from "./ToggleError";

export default function StateTab({ canManage }: { canManage: boolean }) {
  const { data, isPending, isError, error, refetch, isFetching } = useStates();
  const toggle = useSetStateActive();

  const failure = toggle.isError
    ? toggle.error instanceof ApiError
      ? toggle.error.message
      : "Couldn't update the state."
    : null;

  return (
    <>
      <ToggleError message={failure} onDismiss={toggle.reset} />
      <QueryStatus
        isPending={isPending}
        isError={isError}
        error={error}
        isEmpty={data?.length === 0}
        emptyMessage="No states found."
        onRetry={() => refetch()}
      >
        <div aria-busy={isFetching}>
          <ReferenceTable headers={["No.", "Name", "Code", "Type", "Districts", "Active"]}>
            {data?.map((state, index) => {
              const pending = toggle.isPending && toggle.variables?.id === state.id;
              return (
                <TableRow key={state.id}>
                  <TableCell className={`${cellClass} w-16 tabular-nums text-gray-500 dark:text-gray-400`}>
                    {index + 1}
                  </TableCell>
                  <TableCell className={`${cellClass} font-medium`}>{state.name}</TableCell>
                  <TableCell className={cellClass}>{state.code}</TableCell>
                  <TableCell className={cellClass}>
                    <Badge size="sm" color={state.type === "state" ? "primary" : "warning"}>
                      {state.type === "state" ? "State" : "Union territory"}
                    </Badge>
                  </TableCell>
                  <TableCell className={cellClass}>{state.districtCount ?? "—"}</TableCell>
                  <TableCell className={cellClass}>
                    <ActiveSwitch
                      checked={state.isActive ?? false}
                      label={`${state.name} active`}
                      disabled={!canManage || pending}
                      title={!canManage ? "You do not have permission to change this" : undefined}
                      onChange={(isActive) => toggle.mutate({ id: state.id, isActive })}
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
