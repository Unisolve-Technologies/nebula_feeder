import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { useHostBlock, useRefreshBlocks } from "@/api/hostBlocks/hooks";
import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import PageMeta from "@/components/common/PageMeta";
import { ToneBadge } from "@/components/directory/DirectoryBits";
import LiftDialog from "@/components/hostBlocks/LiftDialog";
import QueryStatus from "@/components/reference/QueryStatus";
import { cardShell } from "@/components/revenue/RevenueBits";
import Button from "@/components/ui/button/Button";
import { useCan } from "@/hooks/useCan";
import { ApiError } from "@/lib/http";
import { NO_BLOCKS_ACCESS, hostLabel, liftedBy, stateBadge, type LiftFailure } from "@/lib/hostBlocks";
import { formatIstDateTime } from "@/lib/ist";
import { toast } from "@/lib/toast";
import { cn } from "@/utils";

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className={cn(cardShell, "p-5")}>
      <h2 className="mb-3 text-base font-semibold text-gray-800 dark:text-white/90">{title}</h2>
      {children}
    </section>
  );
}

export default function HostBlockDetailPage() {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const canManage = useCan()("blocks.manage");
  const block = useHostBlock(id);
  const refresh = useRefreshBlocks();
  const b = block.data;
  const [lifting, setLifting] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const notFound = block.error instanceof ApiError && block.error.status === 404;

  function onFailure(failure: LiftFailure) {
    setLifting(false);
    if (failure.kind === "notFound") {
      toast(failure.message, "error");
      refresh();
      navigate("/host-blocks");
      return;
    }
    // Already lifted: show what the block says now.
    setNotice(failure.message);
    refresh(id);
  }

  return (
    <>
      <PageMeta title="Host block | Nebula Admin" description="One block a host made." />
      <PageBreadcrumb pageTitle="Host block" />
      <div className="space-y-5" aria-busy={block.isFetching}>
        <Link to="/host-blocks" className="text-sm text-brand-500 hover:text-brand-600 dark:text-brand-400">
          ← Back to host blocks
        </Link>

        {notFound ? (
          <div className={cn(cardShell, "py-12 text-center")}>
            <p className="text-gray-800 dark:text-white/90">Block not found</p>
          </div>
        ) : (
          <QueryStatus
            isPending={block.isPending}
            isError={block.isError && !b}
            error={block.error}
            isEmpty={false}
            emptyMessage=""
            forbiddenMessage={NO_BLOCKS_ACCESS}
            onRetry={() => block.refetch()}
          >
            {b && (
              <>
                {notice && (
                  <p role="alert" className="rounded-xl border border-brand-200 bg-brand-50 p-4 text-sm font-medium text-brand-700 dark:border-brand-500/30 dark:bg-brand-500/10 dark:text-brand-300">
                    {notice}
                  </p>
                )}

                <header className="flex flex-wrap items-center gap-3">
                  <h2 className="text-lg font-semibold text-gray-800 dark:text-white/90">
                    {hostLabel(b.host)} blocked {b.user.name ?? b.user.customerCode}
                  </h2>
                  <ToneBadge spec={stateBadge(b.state)} />
                  <span className="text-sm text-gray-500 dark:text-gray-400">Blocked on {formatIstDateTime(b.createdAt)}</span>
                </header>

                <div className="grid gap-5 lg:grid-cols-2">
                  <Card title="The host">
                    <Link to={`/hosts/${b.host.id}`} className="text-base font-semibold text-brand-500 hover:text-brand-600 dark:text-brand-400">
                      {hostLabel(b.host)}
                    </Link>
                    {b.host.nickName && <p className="text-sm text-gray-500 dark:text-gray-400">{b.host.name}</p>}
                    <p className="text-sm text-gray-600 dark:text-gray-300">
                      {b.host.customerCode} · {b.host.phone}
                    </p>
                  </Card>

                  <Card title="The blocked user">
                    {/* There is no page for one ordinary user, so this opens the Users list on their customer code. */}
                    <Link to={`/users?q=${encodeURIComponent(b.user.customerCode)}`} className="text-base font-semibold text-brand-500 hover:text-brand-600 dark:text-brand-400">
                      {b.user.name ?? "No name"}
                    </Link>
                    <p className="text-sm text-gray-600 dark:text-gray-300">
                      {b.user.customerCode} · {b.user.phone}
                    </p>
                  </Card>
                </div>

                <Card title="The call">
                  <Link to={`/calls?call=${b.callId}`} className="text-sm text-brand-500 hover:text-brand-600 dark:text-brand-400">
                    Blocked from this call
                  </Link>
                </Card>

                <Card title="State">
                  {b.removal ? (
                    <div className="rounded-xl bg-gray-50 p-4 text-sm dark:bg-white/5">
                      <p className="font-medium text-gray-800 dark:text-white/90">
                        Lifted {liftedBy(b.removal)}
                        {b.removal.at ? ` on ${formatIstDateTime(b.removal.at)}` : ""}
                      </p>
                      {b.removal.by === "admin" && (
                        <>
                          <p className="mt-1 text-gray-600 dark:text-gray-300" title={b.removal.adminId ?? undefined}>
                            Admin: {b.removal.adminId ? `${b.removal.adminId.slice(0, 8)}…` : "unknown"}
                          </p>
                          <p className="mt-2 whitespace-pre-line text-gray-700 dark:text-gray-300">{b.removal.note ?? "No note."}</p>
                        </>
                      )}
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <p className="text-sm text-gray-700 dark:text-gray-300">This block is active. {b.user.name ?? "The user"} cannot see or call {hostLabel(b.host)}.</p>
                      {canManage && (
                        <Button type="button" size="sm" onClick={() => setLifting(true)}>
                          Lift block
                        </Button>
                      )}
                    </div>
                  )}
                </Card>
              </>
            )}
          </QueryStatus>
        )}
      </div>

      {lifting && b && (
        <LiftDialog
          block={b}
          onClose={() => setLifting(false)}
          onLifted={() => {
            setLifting(false);
            setNotice(null);
            toast("Block lifted");
          }}
          onFailure={onFailure}
        />
      )}
    </>
  );
}
