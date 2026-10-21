import { Link, useParams } from "react-router";
import { useHost } from "@/api/hosts/hooks";
import RequirePermission from "@/components/auth/RequirePermission";
import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import PageMeta from "@/components/common/PageMeta";
import HostEditForm from "@/components/hosts/HostEditForm";
import QueryStatus from "@/components/reference/QueryStatus";

export default function HostEditPage() {
  const { userId = "" } = useParams();
  const { data: host, isPending, isError, error, refetch } = useHost(userId);

  return (
    <RequirePermission permission="hosts.edit">
      <PageMeta title="Edit host | Nebula Admin" description="Edit host details." />
      <PageBreadcrumb pageTitle="Edit host" />
      <div className="space-y-6">
        <Link to={`/hosts/${userId}`} className="text-sm text-brand-500 hover:text-brand-600 dark:text-brand-400">
          ← Back to host
        </Link>
        <QueryStatus
          isPending={isPending}
          isError={isError}
          error={error}
          isEmpty={false}
          emptyMessage=""
          onRetry={() => refetch()}
        >
          {/* Keyed by userId so switching hosts never reuses another host's form state. */}
          {host && <HostEditForm key={host.userId} host={host} />}
        </QueryStatus>
      </div>
    </RequirePermission>
  );
}
