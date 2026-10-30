import { LuCopy, LuGlobe, LuSmartphone } from "react-icons/lu";
import Badge from "@/components/ui/badge/Badge";
import { copyText } from "@/lib/clipboard";
import { truncateId, type BadgeSpec } from "@/lib/directory";

/** A badge from a pure spec, with an optional hover explanation. */
export function ToneBadge({ spec, title }: { spec: BadgeSpec; title?: string }) {
  return (
    <span title={title} className="inline-flex">
      <Badge size="sm" color={spec.tone}>
        {spec.label}
      </Badge>
    </span>
  );
}

/** Device type icon, a shortened id, and a copy button. Information only: the app sends these unverified. */
export function DeviceCell({ deviceId, deviceType }: { deviceId: string | null; deviceType: string | null }) {
  if (!deviceId && !deviceType) return <span className="text-gray-400">—</span>;
  const Icon = deviceType === "web" ? LuGlobe : LuSmartphone;
  return (
    <div className="flex items-center gap-2 whitespace-nowrap">
      <span title={deviceType ?? "Unknown device type"}>
        <Icon size={16} aria-label={deviceType ?? "unknown device"} className="text-gray-500 dark:text-gray-400" />
      </span>
      {deviceId ? (
        <>
          <span className="font-mono text-xs" title={deviceId}>
            {truncateId(deviceId)}
          </span>
          <button
            type="button"
            aria-label="Copy device id"
            title="Copy device id"
            onClick={() => void copyText(deviceId, "Device id copied")}
            className="text-gray-400 hover:text-gray-700 dark:hover:text-gray-200"
          >
            <LuCopy size={14} />
          </button>
        </>
      ) : (
        <span className="text-xs text-gray-400">{deviceType}</span>
      )}
    </div>
  );
}
