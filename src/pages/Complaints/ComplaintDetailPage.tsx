import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { complaintsApi } from "@/api/complaints/api";
import type { ComplaintDetail } from "@/api/complaints/api";
import { useComplaint, useRefreshOpenCount } from "@/api/complaints/hooks";
import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import PageMeta from "@/components/common/PageMeta";
import { CallTypeIcon, ReasonBadge, StatusBadge, TotalComplaints } from "@/components/complaints/ComplaintBits";
import DecisionDialog, { type Decision } from "@/components/complaints/DecisionDialog";
import QueryStatus from "@/components/reference/QueryStatus";
import { cardShell } from "@/components/revenue/RevenueBits";
import Badge from "@/components/ui/badge/Badge";
import Button from "@/components/ui/button/Button";
import { useCan } from "@/hooks/useCan";
import { blocksLink } from "@/lib/hostBlocks";
import { NO_COMPLAINT_ACCESS, NOTIFY_TEXT, SUSPEND_NEEDS_HOSTS, durationText, endReasonText, outcomeLabel, type DecisionFailure } from "@/lib/complaints";
import { formatIstDateTime } from "@/lib/ist";
import { ApiError } from "@/lib/http";
import { toast } from "@/lib/toast";
import { cn } from "@/utils";

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-xs text-gray-500 dark:text-gray-400">{label}</dt>
      <dd className="text-sm text-gray-800 dark:text-white/90">{children}</dd>
    </div>
  );
}

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className={cn(cardShell, "p-5")}>
      <h2 className="mb-3 text-base font-semibold text-gray-800 dark:text-white/90">{title}</h2>
      {children}
    </section>
  );
}

export default function ComplaintDetailPage() {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const can = useCan();
  const canManage = can("complaints.manage");
  const canSuspend = can("hosts.manage");
  const complaint = useComplaint(id);
  const refreshBadge = useRefreshOpenCount();
  const c: ComplaintDetail | undefined = complaint.data;

  const [dialog, setDialog] = useState<Decision | null>(null);
  const [notice, setNotice] = useState<{ tone: "info" | "warning"; text: string } | null>(null);
  const [justDecided, setJustDecided] = useState(false);
  const [loadingNext, setLoadingNext] = useState(false);

  const notFound = complaint.error instanceof ApiError && complaint.error.status === 404;

  // The decision dialog hands over failures it cannot handle itself.
  function onFailure(failure: DecisionFailure) {
    setDialog(null);
    if (failure.kind === "notFound") {
      toast(failure.message, "error");
      navigate("/complaints");
      return;
    }
    // Decided by someone else, or no answer: show what the server says now, and say why.
    setNotice({ tone: failure.kind === "reviewed" ? "info" : "warning", text: failure.message });
    void complaint.refetch();
    refreshBadge();
  }

  function onDone(_detail: ComplaintDetail, kind: Decision) {
    setDialog(null);
    setNotice(null);
    setJustDecided(true);
    toast(kind === "dismiss" ? "Complaint dismissed" : "Host suspended and complaint closed");
    refreshBadge();
  }

  async function nextOpen() {
    setLoadingNext(true);
    try {
      const page = await complaintsApi.list({ status: "open" }, undefined, 1);
      const next = page.items[0];
      if (next) navigate(`/complaints/${next.id}`);
      else {
        toast("No more open complaints");
        navigate("/complaints");
      }
    } catch {
      toast("Couldn’t load the next complaint. Open the queue instead.", "error");
    } finally {
      setLoadingNext(false);
    }
  }

  return (
    <>
      <PageMeta title="Complaint | Nebula Admin" description="Review a complaint about a host." />
      <PageBreadcrumb pageTitle="Complaint" />
      <div className="space-y-5" aria-busy={complaint.isFetching}>
        <Link to="/complaints" className="text-sm text-brand-500 hover:text-brand-600 dark:text-brand-400">
          ← Back to complaints
        </Link>

        {notFound ? (
          <div className={cn(cardShell, "py-12 text-center")}>
            <p className="text-gray-800 dark:text-white/90">Complaint not found.</p>
          </div>
        ) : (
          <QueryStatus
            isPending={complaint.isPending}
            isError={complaint.isError && !c}
            error={complaint.error}
            isEmpty={false}
            emptyMessage=""
            forbiddenMessage={NO_COMPLAINT_ACCESS}
            onRetry={() => complaint.refetch()}
          >
            {c && (
              <>
                {notice && (
                  <p
                    role="alert"
                    className={cn(
                      "rounded-xl border p-4 text-sm font-medium",
                      notice.tone === "info"
                        ? "border-brand-200 bg-brand-50 text-brand-700 dark:border-brand-500/30 dark:bg-brand-500/10 dark:text-brand-300"
                        : "border-warning-300 bg-warning-50 text-warning-800 dark:border-warning-500/40 dark:bg-warning-500/10 dark:text-orange-300",
                    )}
                  >
                    {notice.text}
                  </p>
                )}

                <header className="flex flex-wrap items-center gap-3">
                  <h2 className="text-lg font-semibold text-gray-800 dark:text-white/90">{c.reasonLabel}</h2>
                  <StatusBadge status={c.status} outcome={c.outcome ?? null} />
                  <span className="text-sm text-gray-500 dark:text-gray-400">Received {formatIstDateTime(c.createdAt)}</span>
                </header>

                <Card title="What the user said">
                  {c.details ? (
                    <blockquote className="border-s-4 border-gray-300 ps-4 text-sm whitespace-pre-line text-gray-700 italic dark:border-gray-600 dark:text-gray-300">{c.details}</blockquote>
                  ) : (
                    <p className="text-sm text-gray-500 dark:text-gray-400">No description given</p>
                  )}
                </Card>

                <Card title="The call">
                  <dl className="grid gap-4 sm:grid-cols-3 lg:grid-cols-6">
                    <Fact label="Type">
                      <span className="inline-flex items-center gap-2 capitalize">
                        <CallTypeIcon type={c.call.type} />
                        {c.call.type}
                      </span>
                    </Fact>
                    <Fact label="Status"><span className="capitalize">{c.call.status}</span></Fact>
                    <Fact label="Duration"><span className="tabular-nums">{durationText(c.call.billedSeconds)}</span></Fact>
                    <Fact label="How it ended">{endReasonText(c.call.endReason)}</Fact>
                    <Fact label="Started">{c.call.startedAt ? formatIstDateTime(c.call.startedAt) : "—"}</Fact>
                    <Fact label="Ended">{c.call.endedAt ? formatIstDateTime(c.call.endedAt) : "—"}</Fact>
                  </dl>
                  <Link to={`/calls?call=${c.call.id}`} className="mt-3 inline-block text-sm text-brand-500 hover:text-brand-600 dark:text-brand-400">
                    Open this call
                  </Link>
                </Card>

                <div className="grid gap-5 lg:grid-cols-2">
                  <Card title="The host">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <Link to={`/hosts/${c.host.id}`} className="text-base font-semibold text-brand-500 hover:text-brand-600 dark:text-brand-400">
                            {c.host.nickName ?? c.host.name}
                          </Link>
                          {c.host.isSuspended && <Badge size="sm" color="error">Suspended</Badge>}
                          {!c.host.isApproved && <Badge size="sm" color="dark">Not an active host</Badge>}
                        </div>
                        {c.host.nickName && <p className="text-sm text-gray-500 dark:text-gray-400">{c.host.name}</p>}
                        <p className="text-sm text-gray-600 dark:text-gray-300">{c.host.phone}</p>
                      </div>
                      <div className="text-end">
                        <TotalComplaints total={c.host.totalComplaints} large />
                        <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">{c.host.totalComplaints === 1 ? "complaint in all" : "complaints in all"}</p>
                      </div>
                    </div>
                  </Card>

                  <Card title="The person who complained">
                    <p className="text-base font-semibold text-gray-800 dark:text-white/90">{c.complainant.name ?? "No name"}</p>
                    <p className="text-sm text-gray-600 dark:text-gray-300">
                      {c.complainant.customerCode} · {c.complainant.phone}
                    </p>
                    <div className="mt-3 flex flex-wrap gap-4 text-sm">
                      <Link to={`/users?q=${encodeURIComponent(c.complainant.customerCode)}`} className="text-brand-500 hover:text-brand-600 dark:text-brand-400">
                        See in Users
                      </Link>
                      <Link to={`/complaints?status=all&complainantId=${c.complainant.id}`} className="text-brand-500 hover:text-brand-600 dark:text-brand-400">
                        Other complaints by this person
                      </Link>
                      {can("blocks.view") && (
                        <Link to={blocksLink({ hostId: c.host.id, userId: c.complainant.id })} className="text-brand-500 hover:text-brand-600 dark:text-brand-400">
                          Has this host blocked them?
                        </Link>
                      )}
                    </div>
                  </Card>
                </div>

                <Card title="Other complaints about this host">
                  {c.otherComplaintsAboutHost.length === 0 ? (
                    <p className="text-sm text-gray-500 dark:text-gray-400">No other complaints about this host.</p>
                  ) : (
                    <ul className="divide-y divide-gray-100 dark:divide-white/5">
                      {c.otherComplaintsAboutHost.map((o) => (
                        <li key={o.id}>
                          <Link to={`/complaints/${o.id}`} className="flex flex-wrap items-center gap-3 py-2.5 hover:bg-gray-50 dark:hover:bg-white/3">
                            <ReasonBadge reason={o.reason} label={o.reasonLabel} />
                            <span className="text-sm text-gray-600 dark:text-gray-300">{formatIstDateTime(o.createdAt)}</span>
                            <span className="ms-auto">
                              <StatusBadge status={o.status} outcome={o.outcome} />
                            </span>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  )}
                </Card>

                <Card title="Decision">
                  {c.status === "reviewed" ? (
                    <div className="rounded-xl bg-gray-50 p-4 text-sm dark:bg-white/5">
                      <p className="font-medium text-gray-800 dark:text-white/90">
                        Decided {c.reviewedAt ? formatIstDateTime(c.reviewedAt) : ""}: {outcomeLabel(c.outcome ?? null)}
                      </p>
                      <p className="mt-2 whitespace-pre-line text-gray-700 dark:text-gray-300">{c.adminNote ?? "No note."}</p>
                    </div>
                  ) : canManage ? (
                    <div className="space-y-3">
                      <div className="flex flex-wrap gap-3">
                        <Button type="button" size="sm" variant="outline" onClick={() => setDialog("dismiss")}>
                          Dismiss
                        </Button>
                        <span title={canSuspend ? undefined : SUSPEND_NEEDS_HOSTS} className="inline-flex">
                          <Button type="button" size="sm" className="!bg-error-500 hover:!bg-error-600 disabled:!bg-error-300" disabled={!canSuspend} onClick={() => setDialog("suspend")}>
                            Suspend host
                          </Button>
                        </span>
                      </div>
                      <p className="text-xs text-gray-500 dark:text-gray-400">{NOTIFY_TEXT}</p>
                    </div>
                  ) : (
                    <p className="text-sm text-gray-500 dark:text-gray-400">This complaint is waiting for a decision. You can view it but not decide it.</p>
                  )}
                  {justDecided && (
                    <div className="mt-4">
                      <Button type="button" size="sm" disabled={loadingNext} onClick={() => void nextOpen()}>
                        {loadingNext ? "Loading…" : "Next open complaint"}
                      </Button>
                    </div>
                  )}
                </Card>
              </>
            )}
          </QueryStatus>
        )}
      </div>

      {dialog && c && (
        <DecisionDialog key={dialog} kind={dialog} complaint={c} onSwitchToDismiss={() => setDialog("dismiss")} onClose={() => setDialog(null)} onDone={onDone} onFailure={onFailure} />
      )}
    </>
  );
}
