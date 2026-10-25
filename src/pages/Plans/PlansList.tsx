import { Link } from "react-router";
import { usePlans, useTogglePlan } from "@/api/plans/hooks";
import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import PageMeta from "@/components/common/PageMeta";
import { OfferStatusBadge, PlanProgress } from "@/components/plans/PlanBits";
import ActiveSwitch from "@/components/reference/ActiveSwitch";
import QueryStatus from "@/components/reference/QueryStatus";
import Badge from "@/components/ui/badge/Badge";
import Button from "@/components/ui/button/Button";
import { useCan } from "@/hooks/useCan";
import { describeError } from "@/lib/errors";
import { formatPlanRupees } from "@/lib/format";

export default function PlansList() {
  const can = useCan();
  const canManage = can("plans.manage");
  const plans = usePlans();
  const toggle = useTogglePlan();

  return (
    <>
      <PageMeta title="Recharge plans | Nebula Admin" description="Recharge plans and offers." />
      <PageBreadcrumb pageTitle="Recharge plans" />
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="max-w-2xl text-sm text-gray-600 dark:text-gray-400">
            In store order. A plan is only sold while at least one of its rules is active and open.
          </p>
          {canManage && (
            <Link to="/plans/new">
              <Button size="sm">New plan</Button>
            </Link>
          )}
        </div>

        {toggle.isError && (
          <p role="alert" className="text-sm text-error-600 dark:text-error-500">
            {describeError(toggle.error, "Could not change the plan.").message}
          </p>
        )}

        <QueryStatus
          isPending={plans.isPending}
          isError={plans.isError}
          error={plans.error}
          isEmpty={plans.data?.length === 0}
          emptyMessage={canManage ? "No plans yet - create your first plan" : "No plans yet"}
          onRetry={() => plans.refetch()}
        >
          <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3" aria-busy={plans.isFetching}>
            {plans.data?.map((plan) => {
              const pending = toggle.isPending && toggle.variables?.id === plan.id;
              return (
                <li
                  key={plan.id}
                  className="flex flex-col gap-3 rounded-2xl border border-gray-200 bg-white p-4 dark:border-gray-800 dark:bg-white/3"
                >
                  <div className="flex gap-3">
                    {plan.imageUrl ? (
                      <img src={plan.imageUrl} alt="" className="h-16 w-24 shrink-0 rounded-lg object-cover" />
                    ) : (
                      <div className="flex h-16 w-24 shrink-0 items-center justify-center rounded-lg bg-gray-100 text-xs text-gray-400 dark:bg-white/5">
                        No picture
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <Link
                        to={`/plans/${plan.id}`}
                        className="block truncate font-semibold text-gray-800 hover:text-brand-500 dark:text-white/90"
                      >
                        {plan.name}
                      </Link>
                      <p className="text-sm text-gray-600 dark:text-gray-400">
                        Pays {formatPlanRupees(plan.planAmount)} → gets {formatPlanRupees(plan.creditAmount)}
                      </p>
                      <div className="mt-1 flex flex-wrap gap-1.5">
                        {plan.isPopular && (
                          <Badge size="sm" color="warning">
                            {plan.popularText || "Popular"}
                          </Badge>
                        )}
                        {plan.isAds && (
                          <Badge size="sm" color="primary">
                            Banner
                          </Badge>
                        )}
                        {!plan.isActive && (
                          <Badge size="sm" color="dark">
                            Off
                          </Badge>
                        )}
                      </div>
                    </div>
                    {canManage && (
                      <ActiveSwitch
                        checked={plan.isActive}
                        label={`${plan.name} switched on`}
                        disabled={pending}
                        onChange={(isActive) => toggle.mutate({ id: plan.id, isActive })}
                      />
                    )}
                  </div>
                  <OfferStatusBadge plan={plan} />
                  <PlanProgress plan={plan} />
                </li>
              );
            })}
          </ul>
        </QueryStatus>
      </div>
    </>
  );
}
