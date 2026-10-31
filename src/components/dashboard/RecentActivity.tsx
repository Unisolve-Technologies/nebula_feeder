import { Link } from "react-router";
import { LuConstruction, LuPhoneCall, LuUserPlus, LuWallet } from "react-icons/lu";
import { useRecentActivity, type ActivitySources } from "@/api/dashboard/extras";
import { SectionCard, Skeleton } from "@/components/dashboard/DashboardBits";
import { useNow } from "@/hooks/useNow";
import { agoText } from "@/lib/directory";
import { KIND_LABEL, type ActivityKind } from "@/lib/dashboardActivity";
import { formatIstDateTime } from "@/lib/ist";
import { cn } from "@/utils";

const ICON = { call: LuPhoneCall, signup: LuUserPlus, payout: LuWallet, maintenance: LuConstruction } as const;
const TONE: Record<ActivityKind, string> = {
  call: "bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-400",
  signup: "bg-success-50 text-success-600 dark:bg-success-500/15 dark:text-success-400",
  payout: "bg-warning-50 text-warning-600 dark:bg-warning-500/15 dark:text-orange-300",
  maintenance: "bg-error-50 text-error-600 dark:bg-error-500/15 dark:text-error-400",
};

/** The newest few events from the places this account may read, merged and sorted by time. */
export default function RecentActivity({ sources }: { sources: ActivitySources }) {
  const feed = useRecentActivity(sources);
  // Times read "5m ago" and tick over without another request.
  const now = useNow(30_000);

  if (feed.asked === 0) return null;

  return (
    <SectionCard title="Recent activity">
      {feed.isPending ? (
        <div className="space-y-3" aria-hidden>
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-12" />
          ))}
        </div>
      ) : feed.items.length === 0 ? (
        <p className="py-6 text-center text-sm text-gray-500 dark:text-gray-400">{feed.failed ? "Couldn’t load recent activity." : "Nothing has happened yet."}</p>
      ) : (
        <>
          <ul className="divide-y divide-gray-100 dark:divide-white/5">
            {feed.items.map((item) => {
              const Icon = ICON[item.kind];
              return (
                <li key={item.id}>
                  <Link to={item.to} className="flex items-center gap-3 rounded-lg px-1 py-2.5 hover:bg-gray-50 dark:hover:bg-white/3">
                    <span className={cn("flex size-9 shrink-0 items-center justify-center rounded-full", TONE[item.kind])} title={KIND_LABEL[item.kind]}>
                      <Icon size={18} aria-hidden />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium text-gray-800 dark:text-white/90">{item.title}</span>
                      {item.detail && <span className="block truncate text-xs text-gray-500 dark:text-gray-400">{item.detail}</span>}
                    </span>
                    <time dateTime={new Date(item.at).toISOString()} title={formatIstDateTime(new Date(item.at).toISOString())} className="shrink-0 text-xs text-gray-500 tabular-nums dark:text-gray-400">
                      {agoText(new Date(item.at).toISOString(), now)}
                    </time>
                  </Link>
                </li>
              );
            })}
          </ul>
          {feed.failed && <p className="mt-2 text-xs text-gray-500 dark:text-gray-400">Some activity could not be loaded.</p>}
        </>
      )}
    </SectionCard>
  );
}
