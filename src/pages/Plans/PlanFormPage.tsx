import { Link, useParams } from "react-router";
import { usePlan } from "@/api/plans/hooks";
import RequirePermission from "@/components/auth/RequirePermission";
import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import PageMeta from "@/components/common/PageMeta";
import PlanForm from "@/components/plans/PlanForm";
import QueryStatus from "@/components/reference/QueryStatus";

/** /plans/new and /plans/:id/edit share this page and the same form. */
export default function PlanFormPage() {
  const { id } = useParams();
  const editing = Boolean(id);
  const plan = usePlan(id ?? "");

  return (
    <RequirePermission permission="plans.manage">
      <PageMeta title={`${editing ? "Edit" : "New"} plan | Nebula Admin`} description="Recharge plan form." />
      <PageBreadcrumb pageTitle={editing ? "Edit plan" : "New plan"} />
      <div className="space-y-6">
        <Link to={editing ? `/plans/${id}` : "/plans"} className="text-sm text-brand-500 hover:text-brand-600 dark:text-brand-400">
          ← Back
        </Link>
        {editing ? (
          <QueryStatus
            isPending={plan.isPending}
            isError={plan.isError}
            error={plan.error}
            isEmpty={false}
            emptyMessage=""
            onRetry={() => plan.refetch()}
          >
            {/* Keyed by id so a different plan never reuses another plan's form state. */}
            {plan.data && <PlanForm key={plan.data.id} plan={plan.data} />}
          </QueryStatus>
        ) : (
          <PlanForm />
        )}
      </div>
    </RequirePermission>
  );
}
