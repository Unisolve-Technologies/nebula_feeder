import { useSearchParams } from "react-router";
import { isNotConfigured, useActivePricing, usePricingHistory } from "@/api/pricing/hooks";
import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import PageMeta from "@/components/common/PageMeta";
import PriceSummary from "@/components/pricing/PriceSummary";
import PricingForm from "@/components/pricing/PricingForm";
import QueryStatus from "@/components/reference/QueryStatus";
import ReferenceTable, { cellClass } from "@/components/reference/ReferenceTable";
import { TableCell, TableRow } from "@/components/ui/table";
import { useCan } from "@/hooks/useCan";
import { formatIST, formatRupees } from "@/lib/format";
import { cn } from "@/utils";

const TABS = [
  { id: "prices", label: "Prices" },
  { id: "history", label: "History" },
] as const;

function History() {
  const history = usePricingHistory();
  return (
    <QueryStatus
      isPending={history.isPending}
      isError={history.isError}
      error={history.error}
      isEmpty={history.data?.length === 0}
      emptyMessage="No price lists yet."
      onRetry={() => history.refetch()}
    >
      <ReferenceTable headers={["Set on (IST)", "Audio day / night", "Video day / night", "Night hours", "Note", "By"]}>
        {history.data?.map((p) => (
          <TableRow key={p.id}>
            <TableCell className={cellClass}>
              {formatIST(p.createdAt)}
              {p.isActive && <span className="ms-2 text-xs text-success-600 dark:text-success-500">Active</span>}
            </TableCell>
            <TableCell className={cellClass}>{formatRupees(p.audio.day.total)} / {formatRupees(p.audio.night.total)}</TableCell>
            <TableCell className={cellClass}>{formatRupees(p.video.day.total)} / {formatRupees(p.video.night.total)}</TableCell>
            <TableCell className={cellClass}>{p.night.start}–{p.night.end}</TableCell>
            <TableCell className={cellClass}>{p.note ?? "—"}</TableCell>
            <TableCell className={cellClass} >{p.createdBy ? p.createdBy.slice(0, 8) : "—"}</TableCell>
          </TableRow>
        ))}
      </ReferenceTable>
    </QueryStatus>
  );
}

export default function PricingPage() {
  const can = useCan();
  const [params, setParams] = useSearchParams();
  const tab = params.get("tab") === "history" ? "history" : "prices";
  const active = useActivePricing();
  const notConfigured = isNotConfigured(active.error);

  return (
    <>
      <PageMeta title="Call pricing | Nebula Admin" description="Set and review call prices." />
      <PageBreadcrumb pageTitle="Call pricing" />
      <div className="rounded-2xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-white/3">
        <div role="tablist" aria-label="Pricing" className="flex gap-1 border-b border-gray-200 px-5 pt-3 dark:border-gray-800">
          {TABS.map((t) => (
            <button
              key={t.id}
              role="tab"
              type="button"
              aria-selected={tab === t.id}
              onClick={() => setParams(t.id === "prices" ? {} : { tab: t.id }, { replace: true })}
              className={cn(
                "-mb-px border-b-2 px-4 py-2.5 text-sm font-medium transition-colors",
                tab === t.id
                  ? "border-brand-500 text-brand-500 dark:border-brand-400 dark:text-brand-400"
                  : "border-transparent text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-300",
              )}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="p-5" role="tabpanel">
          {tab === "history" ? (
            <History />
          ) : notConfigured ? (
            <div className="space-y-5">
              <p className="rounded-lg bg-warning-50 px-4 py-3 text-sm text-warning-600 dark:bg-warning-500/15 dark:text-orange-400">
                No call prices are set yet. {can("pricing.manage") ? "Set the first prices below." : "Ask an admin to set them."}
              </p>
              {can("pricing.manage") && <PricingForm active={undefined} />}
            </div>
          ) : (
            <QueryStatus
              isPending={active.isPending}
              isError={active.isError}
              error={active.error}
              isEmpty={false}
              emptyMessage=""
              onRetry={() => active.refetch()}
            >
              {active.data && (
                <div className="space-y-8">
                  <section>
                    <h3 className="mb-3 text-base font-semibold text-gray-800 dark:text-white/90">Active prices</h3>
                    <PriceSummary prices={active.data} />
                  </section>
                  {can("pricing.manage") && (
                    <section className="border-t border-gray-100 pt-6 dark:border-white/5">
                      <h3 className="mb-3 text-base font-semibold text-gray-800 dark:text-white/90">Set new prices</h3>
                      {/* Re-keyed on the active list so the form resets to the saved values. */}
                      <PricingForm key={active.data.id} active={active.data} />
                    </section>
                  )}
                </div>
              )}
            </QueryStatus>
          )}
        </div>
      </div>
    </>
  );
}
