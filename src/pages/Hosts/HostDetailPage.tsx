import { Link, useParams } from "react-router";
import { useHost } from "@/api/hosts/hooks";
import type { HostDetail } from "@/api/hosts/types";
import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import PageMeta from "@/components/common/PageMeta";
import HostActions from "@/components/hosts/HostActions";
import { HostStatusBadge, SuspendedBadge } from "@/components/hosts/HostBadges";
import KycReviewPanel from "@/components/hosts/KycReviewPanel";
import QueryStatus from "@/components/reference/QueryStatus";
import Button from "@/components/ui/button/Button";
import { useCan } from "@/hooks/useCan";
import { blocksLink } from "@/lib/hostBlocks";
import { ApiError } from "@/lib/http";
import { formatIST } from "@/lib/format";

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="py-2">
      <dt className="text-xs text-gray-500 dark:text-gray-400">{label}</dt>
      <dd className="mt-0.5 text-sm text-gray-800 dark:text-white/90">{children || "—"}</dd>
    </div>
  );
}

function Profile({ host }: { host: HostDetail }) {
  return (
    <section className="rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/3">
      <div className="flex flex-wrap items-start gap-5">
        {host.profilePicUrl ? (
          <img
            src={host.profilePicUrl}
            alt={`${host.nickName} profile`}
            className="size-24 rounded-full object-cover"
          />
        ) : (
          <div className="flex size-24 items-center justify-center rounded-full bg-gray-100 text-gray-400 dark:bg-white/5">
            No photo
          </div>
        )}
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-lg font-semibold text-gray-800 dark:text-white/90">{host.nickName}</h2>
            <HostStatusBadge status={host.status} />
            {host.isSuspended && <SuspendedBadge />}
            {host.online && <span className="text-xs text-success-600 dark:text-success-500">● Online</span>}
          </div>
          <dl className="mt-2 grid gap-x-8 sm:grid-cols-2 lg:grid-cols-3">
            <Field label="Name">{`${host.firstName} ${host.lastName}`}</Field>
            <Field label="Gender">{host.gender}</Field>
            <Field label="State">{host.state.name}</Field>
            <Field label="District">{host.district.name}</Field>
            <Field label="Spoken languages">{host.spokenLanguages.join(", ")}</Field>
            <Field label="Account name">{host.userName}</Field>
            <Field label="Phone">{host.phone}</Field>
            <Field label="Applied">{formatIST(host.appliedAt)}</Field>
            <Field label="Reviewed">{formatIST(host.reviewedAt)}</Field>
          </dl>
          {host.status === "rejected" && host.rejectionReason && (
            <p className="mt-3 rounded-lg bg-error-50 px-4 py-3 text-sm text-error-600 dark:bg-error-500/15 dark:text-error-500">
              <span className="font-medium">Rejection reason: </span>
              {host.rejectionReason}
            </p>
          )}
        </div>
      </div>
    </section>
  );
}

export default function HostDetailPage() {
  const { userId = "" } = useParams();
  const can = useCan();
  const { data: host, isPending, isError, error, refetch, isFetching } = useHost(userId);
  const notFound = error instanceof ApiError && error.status === 404;

  return (
    <>
      <PageMeta title="Host | Nebula Admin" description="Host application and KYC." />
      <PageBreadcrumb pageTitle="Host details" />
      <div className="space-y-6" aria-busy={isFetching}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link to="/hosts" className="text-sm text-brand-500 hover:text-brand-600 dark:text-brand-400">
            ← Back to hosts
          </Link>
          {host && can("calls.view") && (
            <Link to={`/calls?hostId=${host.userId}`} className="text-sm text-brand-500 hover:text-brand-600 dark:text-brand-400">
              View calls
            </Link>
          )}
          {host && can("blocks.view") && (
            <Link to={blocksLink({ hostId: host.userId })} className="text-sm text-brand-500 hover:text-brand-600 dark:text-brand-400">
              Blocked users
            </Link>
          )}
          {host && can("hosts.edit") && (
            <Link to={`/hosts/${host.userId}/edit`}>
              <Button size="sm" variant="outline">
                Edit host
              </Button>
            </Link>
          )}
        </div>

        <QueryStatus
          isPending={isPending}
          isError={isError && !notFound}
          error={error}
          isEmpty={notFound}
          emptyMessage="This host does not exist."
          onRetry={() => refetch()}
        >
          {host && (
            <>
              <Profile host={host} />
              <HostActions host={host} />
              <KycReviewPanel host={host} />
            </>
          )}
        </QueryStatus>
      </div>
    </>
  );
}
