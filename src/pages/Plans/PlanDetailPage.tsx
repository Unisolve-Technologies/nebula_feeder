import { useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router";
import { useDeletePlan, usePlan, useUpdateRule } from "@/api/plans/hooks";
import type { Plan, PlanRule } from "@/api/plans/types";
import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import PageMeta from "@/components/common/PageMeta";
import ConfirmDialog from "@/components/common/ConfirmDialog";
import ClaimsTab from "@/components/plans/ClaimsTab";
import { OfferStatusBadge, PlanProgress } from "@/components/plans/PlanBits";
import RuleDialog from "@/components/plans/RuleDialog";
import QueryStatus from "@/components/reference/QueryStatus";
import Badge from "@/components/ui/badge/Badge";
import Button from "@/components/ui/button/Button";
import { useCan } from "@/hooks/useCan";
import { describePlanError } from "@/lib/planErrors";
import { formatCoins, formatPlanRupees } from "@/lib/format";
import { formatIstDateTime } from "@/lib/ist";
import { describeRule } from "@/lib/planOffer";
import { ApiError } from "@/lib/http";
import { cn } from "@/utils";

const TABS = [
  { id: "overview", label: "Overview and rules", permission: "plans.view" },
  { id: "buyers", label: "Who bought this", permission: "plans.view" },
] as const;

function Summary({ plan }: { plan: Plan }) {
  const items: [string, React.ReactNode][] = [
    ["User pays", formatPlanRupees(plan.planAmount)],
    ["User receives, worth", `${formatPlanRupees(plan.creditAmount)} (${formatCoins(plan.creditAmount)})`],
    ["Sort order", plan.sortOrder],
    ["Created", formatIstDateTime(plan.createdAt)],
    ["Last changed", formatIstDateTime(plan.updatedAt)],
  ];
  return (
    <section className="space-y-4 rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/3">
      <div className="flex flex-wrap items-start gap-4">
        {plan.imageUrl && <img src={plan.imageUrl} alt="" className="h-24 w-40 rounded-lg object-cover" />}
        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-lg font-semibold text-gray-800 dark:text-white/90">{plan.name}</h2>
            {plan.isPopular && <Badge size="sm" color="warning">{plan.popularText || "Popular"}</Badge>}
            {plan.isAds && <Badge size="sm" color="primary">Banner</Badge>}
          </div>
          <OfferStatusBadge plan={plan} />
          <dl className="grid gap-x-8 gap-y-2 sm:grid-cols-2 lg:grid-cols-3">
            {items.map(([k, v]) => (
              <div key={k}>
                <dt className="text-xs text-gray-500 dark:text-gray-400">{k}</dt>
                <dd className="text-sm text-gray-800 dark:text-white/90">{v}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
      <div className="max-w-xl">
        <PlanProgress plan={plan} />
        <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
          “Sold” = users who paid. “Being paid” = orders waiting for payment that hold a place.
        </p>
      </div>
    </section>
  );
}

function Rules({ plan, canManage }: { plan: Plan; canManage: boolean }) {
  const [dialog, setDialog] = useState<{ rule?: PlanRule } | null>(null);
  const toggle = useUpdateRule(plan.id);
  const error = toggle.isError ? describePlanError(toggle.error, "Could not change the rule.").message : null;

  return (
    <section className="rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/3">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-semibold text-gray-800 dark:text-white/90">When is it offered?</h3>
          <p className="text-sm text-gray-500 dark:text-gray-400">
            On sale while <strong>any</strong> active rule is open. With no active rule it is not sold at all.
          </p>
        </div>
        {canManage && (
          <Button size="sm" variant="outline" onClick={() => setDialog({})}>
            Add rule
          </Button>
        )}
      </div>
      {error && (
        <p role="alert" className="mb-2 text-sm text-error-600 dark:text-error-500">
          {error}
        </p>
      )}
      {plan.rules.length === 0 ? (
        <p className="py-6 text-center text-sm text-warning-600 dark:text-orange-400">
          No rules. This plan is not sold until you add one.
        </p>
      ) : (
        <ul className="divide-y divide-gray-100 dark:divide-white/5">
          {plan.rules.map((rule) => (
            <li key={rule.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
              <div className="min-w-0">
                <p className={cn("text-sm text-gray-800 dark:text-white/90", !rule.isActive && "text-gray-400 line-through dark:text-gray-500")}>
                  {describeRule(rule)}
                </p>
                {!rule.isActive && <span className="text-xs text-gray-500">Switched off</span>}
              </div>
              {canManage && (
                <div className="flex gap-2">
                  <Button size="sm" variant="outline" className="!px-3 !py-1.5" onClick={() => setDialog({ rule })}>
                    Edit
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    className="!px-3 !py-1.5"
                    disabled={toggle.isPending}
                    onClick={() => toggle.mutate({ ruleId: rule.id, body: { isActive: !rule.isActive } })}
                  >
                    {rule.isActive ? "Switch off" : "Switch on"}
                  </Button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
      {/* Keyed so the dialog's form state starts fresh for each rule. */}
      {dialog && <RuleDialog key={dialog.rule?.id ?? "new"} plan={plan} rule={dialog.rule} onClose={() => setDialog(null)} />}
    </section>
  );
}

export default function PlanDetailPage() {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const can = useCan();
  const canManage = can("plans.manage");
  const [params, setParams] = useSearchParams();
  const tab = params.get("tab") === "buyers" ? "buyers" : "overview";

  const plan = usePlan(id);
  const remove = useDeletePlan(id);
  const [deleting, setDeleting] = useState(false);
  const gone = plan.error instanceof ApiError && plan.error.status === 404;

  return (
    <>
      <PageMeta title="Plan | Nebula Admin" description="Recharge plan details." />
      <PageBreadcrumb pageTitle="Plan details" />
      <div className="space-y-6" aria-busy={plan.isFetching}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link to="/plans" className="text-sm text-brand-500 hover:text-brand-600 dark:text-brand-400">
            ← Back to plans
          </Link>
          {plan.data && canManage && (
            <div className="flex gap-2">
              <Link to={`/plans/${plan.data.id}/edit`}>
                <Button size="sm" variant="outline">Edit</Button>
              </Link>
              <Button size="sm" variant="outline" onClick={() => setDeleting(true)}>
                Delete
              </Button>
            </div>
          )}
        </div>

        <QueryStatus
          isPending={plan.isPending}
          isError={plan.isError && !gone}
          error={plan.error}
          isEmpty={gone}
          emptyMessage="This plan no longer exists."
          onRetry={() => plan.refetch()}
        >
          {plan.data && (
            <>
              <Summary plan={plan.data} />
              <div className="rounded-2xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-white/3">
                <div role="tablist" aria-label="Plan" className="flex gap-1 border-b border-gray-200 px-5 pt-3 dark:border-gray-800">
                  {TABS.filter((t) => can(t.permission)).map((t) => (
                    <button
                      key={t.id}
                      role="tab"
                      type="button"
                      aria-selected={tab === t.id}
                      onClick={() => setParams(t.id === "overview" ? {} : { tab: t.id }, { replace: true })}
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
                <div role="tabpanel" className="py-4">
                  {tab === "buyers" ? <ClaimsTab planId={plan.data.id} /> : <div className="px-5"><Rules plan={plan.data} canManage={canManage} /></div>}
                </div>
              </div>
            </>
          )}
        </QueryStatus>
      </div>

      <ConfirmDialog
        isOpen={deleting}
        title="Delete this plan?"
        description="The plan disappears from the app and can no longer be bought. Past orders and the list of buyers are kept."
        confirmLabel="Delete plan"
        destructive
        loading={remove.isPending}
        error={remove.isError ? describePlanError(remove.error, "Could not delete the plan.").message : null}
        onCancel={() => {
          setDeleting(false);
          remove.reset();
        }}
        onConfirm={() => remove.mutate(undefined, { onSuccess: () => navigate("/plans", { replace: true }) })}
      />
    </>
  );
}
