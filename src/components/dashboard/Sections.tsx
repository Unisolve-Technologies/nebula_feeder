import { Link } from "react-router";
import type { CallPeriod, CallsSection, HostsSection, PayoutsSection, RevenuePeriod, RevenueSection, UsersSection } from "@/api/dashboard/types";
import { BigNumber, SectionCard, Tile, TileGrid } from "@/components/dashboard/DashboardBits";
import { InfoTip } from "@/components/payouts/PayoutBits";
import { formatDate, formatRupees } from "@/lib/format";
import { LINKS, RECONCILE_TEXT, UNUSED_RECHARGE_TIP, answeredText, countText as count } from "@/lib/dashboard";
import { cn } from "@/utils";

export function UsersCard({ data }: { data: UsersSection }) {
  return (
    <SectionCard title="Users">
      <div className="space-y-4">
        <BigNumber label="Users" value={count(data.total)} />
        <TileGrid>
          <Tile label="Active" value={count(data.active)} tone="green" />
          <Tile label="Blocked" value={count(data.blocked)} tone="grey" />
          <Tile label="Suspended" value={count(data.suspended)} tone="amber" />
        </TileGrid>
        <p className="text-sm text-gray-600 dark:text-gray-300">
          Sign-ups: {count(data.newToday)} today · {count(data.newThisMonth)} this month
        </p>
      </div>
    </SectionCard>
  );
}

export function HostsCard({ data }: { data: HostsSection }) {
  return (
    <SectionCard title="Hosts">
      <div className="space-y-4">
        <BigNumber label="Hosts" value={count(data.approved)} />
        <TileGrid>
          <Tile label="Online" value={count(data.online)} tone="green" to={LINKS.directory("online")} />
          <Tile label="Busy" value={count(data.busy)} tone="amber" to={LINKS.directory("busy")} />
          <Tile label="Offline" value={count(data.offline)} tone="grey" to={LINKS.directory("offline")} />
        </TileGrid>
        <TileGrid>
          <Tile label="Waiting for review" value={count(data.pendingApplications)} to={LINKS.applications} />
          <Tile label="Approved today" value={count(data.approvedToday)} />
          <Tile label="Suspended" value={count(data.suspended)} />
        </TileGrid>
      </div>
    </SectionCard>
  );
}

function CallColumn({ title, period }: { title: string; period: CallPeriod }) {
  return (
    <div>
      <h3 className="mb-2 text-sm font-medium text-gray-700 dark:text-gray-300">{title}</h3>
      <div className="grid grid-cols-2 gap-3">
        <Tile label="Calls" value={count(period.calls)} />
        <Tile label="Answered" value={count(period.answered)} tone="green" />
        <Tile label="Missed" value={count(period.missed)} tone="grey" />
        <Tile label="Talk minutes" value={count(period.talkMinutes)} />
      </div>
      <p className="mt-2 text-xs text-gray-500 dark:text-gray-400">{answeredText(period.answered, period.calls)}</p>
    </div>
  );
}

export function CallsCard({ data }: { data: CallsSection }) {
  const live = data.liveNow > 0;
  const badge = (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium",
        live ? "bg-success-50 text-success-700 dark:bg-success-500/10 dark:text-success-400" : "bg-gray-100 text-gray-600 dark:bg-white/5 dark:text-gray-300",
      )}
    >
      <span aria-hidden className={cn("size-2 rounded-full", live ? "animate-pulse bg-success-500" : "bg-gray-400")} />
      Live now: {count(data.liveNow)}
    </span>
  );
  return (
    <SectionCard title="Calls" aside={live ? <Link to={LINKS.liveCalls} aria-label={`Live now: ${data.liveNow}. Open live calls`}>{badge}</Link> : badge}>
      <div className="grid gap-6 sm:grid-cols-2">
        <CallColumn title="Today" period={data.today} />
        <CallColumn title="This month" period={data.thisMonth} />
      </div>
    </SectionCard>
  );
}

function RevenueColumn({ title, period }: { title: string; period: RevenuePeriod }) {
  return (
    <div>
      <h3 className="mb-2 text-sm font-medium text-gray-700 dark:text-gray-300">{title}</h3>
      {/* Each figure stands alone: nothing here is a total of the others. */}
      <div className="space-y-2">
        <Tile label="Cash in" value={formatRupees(period.cashIn)} />
        <Tile label="Platform earnings" value={formatRupees(period.platformEarnings)} />
        <Tile label="Host share" value={formatRupees(period.hostShare)} />
        <Tile label="Callers paid" value={formatRupees(period.userPaid)} />
        <Tile label="Free credit given (not revenue)" value={formatRupees(period.bonusesGiven)} tone="grey" />
      </div>
    </div>
  );
}

export function RevenueCard({ data }: { data: RevenueSection }) {
  return (
    <SectionCard title="Revenue">
      <div className="space-y-5">
        <div className="grid gap-6 sm:grid-cols-2">
          <RevenueColumn title="Today" period={data.today} />
          <RevenueColumn title="This month" period={data.thisMonth} />
        </div>

        <div className="rounded-xl border border-dashed border-gray-300 bg-gray-50 p-4 dark:border-gray-700 dark:bg-white/5">
          <p className="mb-2 text-sm font-medium text-gray-700 dark:text-gray-300">Wallets right now</p>
          <div className="flex flex-wrap gap-x-8 gap-y-2 text-sm">
            <p className="text-gray-600 dark:text-gray-300">
              In wallets <strong className="tabular-nums text-gray-900 dark:text-white">{formatRupees(data.wallets.balance)}</strong>
            </p>
            <p className="inline-flex items-center gap-1.5 text-gray-600 dark:text-gray-300">
              Unspent recharge <strong className="tabular-nums text-gray-900 dark:text-white">{formatRupees(data.wallets.unusedRecharge)}</strong>
              <InfoTip text={UNUSED_RECHARGE_TIP} />
            </p>
          </div>
        </div>

        {data.walletsReconcile ? (
          <p className="flex items-center gap-2 text-xs text-success-600 dark:text-success-500">
            <span aria-hidden>✓</span> Wallets reconcile
          </p>
        ) : (
          <p role="alert" className="rounded-xl border-2 border-warning-500 bg-warning-50 p-4 text-sm font-medium text-warning-800 dark:bg-warning-500/10 dark:text-orange-300">
            {RECONCILE_TEXT}
          </p>
        )}
      </div>
    </SectionCard>
  );
}

export function PayoutsCard({ data }: { data: PayoutsSection }) {
  return (
    <SectionCard title="Payouts">
      <div className="space-y-5">
        <Link to={LINKS.payouts} className="block rounded-xl bg-gray-50 p-4 transition hover:ring-2 hover:ring-brand-300 dark:bg-white/5">
          <p className="text-sm text-gray-500 dark:text-gray-400">Owed to hosts</p>
          <p className="text-title-md font-semibold tabular-nums text-gray-800 dark:text-white/90">{formatRupees(data.owed.amount)}</p>
          <p className="text-sm text-gray-600 dark:text-gray-300">
            for {count(data.owed.hosts)} {data.owed.hosts === 1 ? "host" : "hosts"}, for days up to {formatDate(data.owed.throughDay)}
          </p>
        </Link>
        <div>
          <h3 className="mb-2 text-sm font-medium text-gray-700 dark:text-gray-300">Payouts this month</h3>
          <TileGrid>
            <Tile label="Paid" value={formatRupees(data.thisMonth.paid)} />
            <Tile label="Reversed" value={formatRupees(data.thisMonth.reversed)} tone="grey" />
            <Tile label="Net" value={formatRupees(data.thisMonth.net)} />
          </TileGrid>
        </div>
      </div>
    </SectionCard>
  );
}
