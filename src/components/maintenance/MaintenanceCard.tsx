import { useUpdateMaintenance } from "@/api/maintenance/hooks";
import { ToneBadge } from "@/components/directory/DirectoryBits";
import Button from "@/components/ui/button/Button";
import { formatIstDateTime } from "@/lib/ist";
import {
  CALLS_NOTICE,
  SCOPE_INFO,
  describeSaveError,
  isSwitchedOn,
  primaryAction,
  statusView,
  windowText,
  type SwitchItem,
} from "@/lib/maintenance";
import { toast } from "@/lib/toast";
import { cn } from "@/utils";

interface MaintenanceCardProps {
  item: SwitchItem;
  canManage: boolean;
  onOpen: (item: SwitchItem, action: "edit" | "start") => void;
}

export default function MaintenanceCard({ item, canManage, onOpen }: MaintenanceCardProps) {
  const off = useUpdateMaintenance(item.scope);
  const info = SCOPE_INFO[item.scope];
  const status = statusView(item.status);
  const action = primaryAction(item.status);
  const window = windowText(item.startsAt, item.endsAt);

  function switchOff() {
    // Only `enabled` is sent: the stored title, message and window stay as they are.
    off.mutate(
      { enabled: false },
      {
        onSuccess: () => toast("Maintenance switched off. It can take up to about 5 seconds to reach all servers."),
        onError: (e) => toast(describeSaveError(e).general ?? "Couldn’t switch it off. Please try again.", "error"),
      },
    );
  }

  return (
    <article
      aria-label={`${info.name} maintenance`}
      className={cn(
        "flex flex-col gap-4 rounded-2xl border bg-white p-5 dark:bg-white/3",
        item.status === "active" ? "border-error-300 dark:border-error-500/40" : "border-gray-200 dark:border-gray-800",
      )}
    >
      <header className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="text-base font-semibold text-gray-800 dark:text-white/90">{info.name}</h3>
          <p className="text-sm text-gray-500 dark:text-gray-400">{info.description}</p>
        </div>
        <ToneBadge spec={{ label: status.label, tone: status.tone }} />
      </header>

      {item.status === "ended" && (
        <p role="status" className="rounded-lg bg-warning-50 p-3 text-sm text-warning-700 dark:bg-warning-500/15 dark:text-orange-400">
          The window is over, so users are no longer refused, but the switch is still on. Switch it off or set a new window.
        </p>
      )}
      {item.scope === "calls" && (
        <p className="rounded-lg bg-gray-50 p-3 text-sm text-gray-600 dark:bg-white/5 dark:text-gray-300">{CALLS_NOTICE}</p>
      )}

      <div className="space-y-1">
        <p className="font-medium text-gray-800 dark:text-white/90">{item.title}</p>
        <p className="text-sm whitespace-pre-line text-gray-600 dark:text-gray-300">{item.message}</p>
      </div>

      <dl className="space-y-1 text-sm">
        {window && <dd className="text-gray-700 dark:text-gray-300">{window}</dd>}
        {item.updatedAt && (
          <dd className="text-xs text-gray-500 dark:text-gray-400" title={item.updatedBy ?? undefined}>
            Last changed {formatIstDateTime(item.updatedAt)}
          </dd>
        )}
      </dl>

      {canManage && (
        <div className="mt-auto flex flex-wrap gap-3">
          <Button type="button" size="sm" onClick={() => onOpen(item, action)}>
            {action === "edit" ? "Edit" : "Start maintenance"}
          </Button>
          {isSwitchedOn(item.status) && (
            <Button type="button" size="sm" variant="outline" disabled={off.isPending} onClick={switchOff}>
              {off.isPending ? "Switching off…" : "Switch off"}
            </Button>
          )}
        </div>
      )}
    </article>
  );
}
