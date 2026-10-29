import { useNavigate, useSearchParams } from "react-router";
import { useRevenueHosts, useRevenuePlans } from "@/api/revenue/hooks";
import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import PageMeta from "@/components/common/PageMeta";
import { ExportButton, RefreshBar, RevenueAsync, TableSkeleton, cardShell, td, th } from "@/components/revenue/RevenueBits";
import RevenueHeader from "@/components/revenue/RevenueHeader";
import { useRevenueRange } from "@/hooks/useRevenueRange";
import { formatRupees } from "@/lib/format";
import { planShares, rangeMessageFromError } from "@/lib/revenue";
import { cn } from "@/utils";

const count = new Intl.NumberFormat("en-IN");
const LIMITS = [20, 50, 100];

function PlansTab({ plans, blocked }: { plans: ReturnType<typeof useRevenuePlans>; blocked: boolean }) {
  const items = plans.data?.items ?? [];
  const shares = planShares(items);
  return (
    <RevenueAsync query={plans} blocked={blocked} skeleton={<div className={cardShell}><TableSkeleton /></div>}>
      <div className={cn(cardShell, "py-2")} aria-busy={plans.isFetching}>
        {items.length === 0 ? (
          <p className="py-10 text-center text-gray-500 dark:text-gray-400">No paid recharges in this period</p>
        ) : (
          <div className="max-w-full overflow-x-auto">
            <table className="w-full min-w-[820px]">
              <caption className="sr-only">Recharge plans by cash in</caption>
              <thead className="border-b border-gray-100 dark:border-white/5">
                <tr>
                  <th scope="col" className={th}>Plan</th>
                  <th scope="col" className={th}>Orders</th>
                  <th scope="col" className={th}>Buyers</th>
                  <th scope="col" className={th}>Cash in</th>
                  <th scope="col" className={th}>Share of cash in</th>
                  <th scope="col" className={th}>Bonus given</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-white/5">
                {items.map((p, idx) => (
                  <tr key={p.planId}>
                    <td className={cn(td, "font-medium text-gray-800 dark:text-white/90")}>{p.name}</td>
                    <td className={td}>{count.format(p.orders)}</td>
                    <td className={td}>{count.format(p.buyers)}</td>
                    <td className={cn(td, "tabular-nums")}>{formatRupees(p.cashIn)}</td>
                    <td className={td}>
                      <div className="flex min-w-40 items-center gap-2">
                        <div
                          className="h-2 flex-1 overflow-hidden rounded-full bg-gray-100 dark:bg-white/10"
                          role="img"
                          aria-label={`${shares[idx].toFixed(1)} percent of cash in`}
                        >
                          <div className="h-full rounded-full bg-brand-500" style={{ width: `${shares[idx]}%` }} />
                        </div>
                        <span className="w-12 text-end text-xs tabular-nums">{shares[idx].toFixed(1)}%</span>
                      </div>
                    </td>
                    <td className={cn(td, "tabular-nums")}>{formatRupees(p.bonusGiven)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </RevenueAsync>
  );
}

function HostsTab({ hosts, blocked }: { hosts: ReturnType<typeof useRevenueHosts>; blocked: boolean }) {
  const navigate = useNavigate();
  const items = hosts.data?.items ?? [];
  return (
    <RevenueAsync query={hosts} blocked={blocked} skeleton={<div className={cardShell}><TableSkeleton /></div>}>
      <div className={cn(cardShell, "py-2")} aria-busy={hosts.isFetching}>
        {items.length === 0 ? (
          <p className="py-10 text-center text-gray-500 dark:text-gray-400">No billed calls in this period</p>
        ) : (
          <div className="max-w-full overflow-x-auto">
            <table className="w-full min-w-[900px]">
              <caption className="sr-only">Top hosts by platform earnings</caption>
              <thead className="border-b border-gray-100 dark:border-white/5">
                <tr>
                  <th scope="col" className={th}>#</th>
                  <th scope="col" className={th}>Host</th>
                  <th scope="col" className={th}>Calls</th>
                  <th scope="col" className={th}>Minutes</th>
                  <th scope="col" className={th}>Callers paid</th>
                  <th scope="col" className={th}>Host share</th>
                  <th scope="col" className={th}>Platform earnings</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-white/5">
                {items.map((h, idx) => (
                  <tr
                    key={h.hostId}
                    onClick={() => navigate(`/hosts/${h.hostId}`)}
                    className="cursor-pointer hover:bg-gray-50 dark:hover:bg-white/3"
                  >
                    <td className={td}>{idx + 1}</td>
                    <td className={td}>
                      <a
                        href={`/hosts/${h.hostId}`}
                        onClick={(e) => {
                          // Keep it a real link (open in new tab, copy address) but route without a reload.
                          if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
                          e.preventDefault();
                          e.stopPropagation();
                          navigate(`/hosts/${h.hostId}`);
                        }}
                        className="font-medium text-brand-500 hover:text-brand-600 dark:text-brand-400"
                      >
                        {h.hostName ?? "Unnamed host"}
                      </a>
                      <div className="text-xs text-gray-500 dark:text-gray-400">{h.hostPhone}</div>
                    </td>
                    <td className={td}>{count.format(h.calls)}</td>
                    <td className={td}>{count.format(h.minutes)}</td>
                    <td className={cn(td, "tabular-nums")}>{formatRupees(h.userPaid)}</td>
                    <td className={cn(td, "tabular-nums")}>{formatRupees(h.hostShare)}</td>
                    <td className={cn(td, "font-semibold tabular-nums text-gray-900 dark:text-white")}>{formatRupees(h.platformEarnings)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="px-5 pt-3 pb-2 text-xs text-gray-500 dark:text-gray-400">Ranked by what each host’s calls earned the platform</p>
      </div>
    </RevenueAsync>
  );
}

export default function RevenuePlansHostsPage() {
  const r = useRevenueRange();
  const [params, setParams] = useSearchParams();
  const tab = params.get("tab") === "hosts" ? "hosts" : "plans";
  const limitParam = Number(params.get("limit"));
  const limit = LIMITS.includes(limitParam) ? limitParam : 20;

  // Only the visible tab is fetched; the other is cached once it has been opened.
  const plans = useRevenuePlans(r.range, tab === "plans");
  const hosts = useRevenueHosts(r.range, limit, tab === "hosts");
  const active = tab === "plans" ? plans : hosts;

  const set = (key: string, value: string | undefined) =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (value) next.set(key, value);
        else next.delete(key);
        return next;
      },
      { replace: true },
    );

  return (
    <>
      <PageMeta title="Revenue by plan and host | Nebula Admin" description="Recharge plans and top hosts." />
      <PageBreadcrumb pageTitle="Plans and hosts" />
      <RevenueHeader
        {...r.controlProps}
        serverError={rangeMessageFromError(active.error)}
        actions={
          <>
            <RefreshBar updatedAt={active.dataUpdatedAt} fetching={active.isFetching} onRefresh={() => active.refetch()} />
            <ExportButton report={tab} range={r.range} disabled={r.rangeError !== null} />
          </>
        }
      />

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div role="tablist" aria-label="Plans or hosts" className="flex gap-1 rounded-lg bg-gray-100 p-0.5 dark:bg-gray-900">
          {(["plans", "hosts"] as const).map((t) => (
            <button
              key={t}
              type="button"
              role="tab"
              aria-selected={tab === t}
              onClick={() => set("tab", t === "plans" ? undefined : t)}
              className={cn(
                "rounded-md px-4 py-2 text-sm font-medium",
                tab === t
                  ? "bg-white text-gray-900 shadow-theme-xs dark:bg-gray-800 dark:text-white"
                  : "text-gray-500 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white",
              )}
            >
              {t === "plans" ? "Plans" : "Top hosts"}
            </button>
          ))}
        </div>
        {tab === "hosts" && (
          <div className="flex items-center gap-2">
            <label htmlFor="host-limit" className="text-xs font-medium text-gray-500 dark:text-gray-400">Show top</label>
            <select
              id="host-limit"
              className="h-10 rounded-lg border border-gray-300 bg-transparent px-3 text-sm text-gray-800 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90"
              value={limit}
              onChange={(e) => set("limit", e.target.value === "20" ? undefined : e.target.value)}
            >
              {LIMITS.map((l) => (
                <option key={l} value={l}>{l}</option>
              ))}
            </select>
          </div>
        )}
      </div>

      {tab === "plans" ? (
        <PlansTab plans={plans} blocked={r.rangeError !== null} />
      ) : (
        <HostsTab hosts={hosts} blocked={r.rangeError !== null} />
      )}
    </>
  );
}
