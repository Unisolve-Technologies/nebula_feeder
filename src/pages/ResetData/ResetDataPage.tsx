import { useState } from "react";
import { useResetPreview } from "@/api/resetData/hooks";
import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import PageMeta from "@/components/common/PageMeta";
import QueryStatus from "@/components/reference/QueryStatus";
import ResetDialog from "@/components/resetData/ResetDialog";
import { RefreshBar, cardShell, td, th } from "@/components/revenue/RevenueBits";
import Badge from "@/components/ui/badge/Badge";
import Button from "@/components/ui/button/Button";
import {
  NO_RESET_ACCESS,
  PRODUCTION_TEXT,
  REFRESH_REMINDER,
  RESET_WARNING,
  formatCount,
  isProduction,
  moneyText,
  resetButton,
  resetDoneText,
  type ResetFailure,
} from "@/lib/resetData";
import { cn } from "@/utils";

const banner = {
  error: "border-error-300 bg-error-50 text-error-700 dark:border-error-500/40 dark:bg-error-500/10 dark:text-error-400",
  warning: "border-warning-300 bg-warning-50 text-warning-800 dark:border-warning-500/40 dark:bg-warning-500/10 dark:text-orange-300",
  success: "border-success-300 bg-success-50 text-success-700 dark:border-success-500/40 dark:bg-success-500/10 dark:text-success-400",
} as const;

function Bullets({ title, items }: { title: string; items: string[] }) {
  return (
    <section className={cn(cardShell, "p-5")}>
      <h3 className="mb-2 text-base font-semibold text-gray-800 dark:text-white/90">{title}</h3>
      {/* The server writes these sentences, so they are shown exactly as they come. */}
      <ul className="list-disc space-y-1 ps-5 text-sm text-gray-700 dark:text-gray-300">
        {items.map((text) => (
          <li key={text}>{text}</li>
        ))}
      </ul>
    </section>
  );
}

export default function ResetDataPage() {
  const preview = useResetPreview();
  const data = preview.data;
  const [dialogOpen, setDialogOpen] = useState(false);
  const [done, setDone] = useState<string | null>(null);
  // A production refusal arrived after the preview said otherwise: lock the button until a reload.
  const [locked, setLocked] = useState(false);
  const [notice, setNotice] = useState<{ tone: "warning" | "error"; text: string } | null>(null);

  const production = locked || (data ? isProduction(data) : false);
  const button = data ? resetButton(data, locked) : { enabled: false, label: "Reset all data" };

  function refresh() {
    setNotice(null);
    void preview.refetch();
  }

  // Failures the dialog hands over: close it, say what happened, and show the real current state.
  function onFailure(failure: ResetFailure) {
    setDialogOpen(false);
    setDone(null);
    if (failure.kind === "locked") setLocked(true);
    setNotice({ tone: failure.kind === "unknown" ? "warning" : "error", text: failure.message });
    void preview.refetch();
  }

  function onDone(result: { total: number }) {
    setDialogOpen(false);
    setNotice(null);
    setDone(resetDoneText(result.total));
    void preview.refetch();
  }

  return (
    <>
      <PageMeta title="Reset all data | Nebula Admin" description="Give a test environment a fresh start." />
      <PageBreadcrumb pageTitle="Reset all data" />

      <QueryStatus
        isPending={preview.isPending}
        isError={preview.isError && !data}
        error={preview.error}
        isEmpty={false}
        emptyMessage=""
        forbiddenMessage={NO_RESET_ACCESS}
        onRetry={() => preview.refetch()}
      >
        {data && (
          <div className="space-y-5" aria-busy={preview.isFetching}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-300">
                Environment
                <Badge size="md" color={data.environment === "production" ? "error" : "warning"}>
                  {data.environment}
                </Badge>
              </div>
              <RefreshBar updatedAt={preview.dataUpdatedAt} fetching={preview.isFetching} onRefresh={refresh} />
            </div>

            <p role="note" className={cn("rounded-xl border p-4 text-sm font-medium", banner.error)}>
              {RESET_WARNING}
            </p>

            {done && (
              <div role="status" className={cn("rounded-xl border p-4 text-sm font-medium", banner.success)}>
                <p>{done}</p>
                <p className="mt-1 font-normal">{REFRESH_REMINDER}</p>
              </div>
            )}
            {notice && (
              <p role="alert" className={cn("rounded-xl border p-4 text-sm font-medium", banner[notice.tone])}>
                {notice.text}
              </p>
            )}
            {production && (
              <p role="alert" className={cn("rounded-xl border p-4 text-sm font-medium", banner.error)}>
                {PRODUCTION_TEXT}
              </p>
            )}
            {data.warning && !production && (
              <p role="alert" className={cn("rounded-xl border p-4 text-sm font-medium", banner.warning)}>
                {data.warning}
              </p>
            )}

            <section className={cn(cardShell, "py-2")}>
              <h3 className="px-5 pt-3 pb-1 text-base font-semibold text-gray-800 dark:text-white/90">What will be deleted</h3>
              <div className="max-w-full overflow-x-auto">
                <table className="w-full">
                  <caption className="sr-only">Records a reset deletes</caption>
                  <thead className="border-b border-gray-100 dark:border-white/5">
                    <tr>
                      <th scope="col" className={th}>What</th>
                      <th scope="col" className={cn(th, "text-end")}>Count</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 dark:divide-white/5">
                    {data.willDelete.map((row) => (
                      <tr key={row.key}>
                        <td className={cn(td, row.count === 0 && "text-gray-400 dark:text-gray-500")}>{row.label}</td>
                        <td className={cn(td, "text-end tabular-nums", row.count === 0 ? "text-gray-400 dark:text-gray-500" : "font-medium text-gray-800 dark:text-white/90")}>
                          {formatCount(row.count)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot className="border-t border-gray-200 bg-gray-50 font-medium dark:border-white/10 dark:bg-white/5">
                    <tr>
                      <th scope="row" className={cn(td, "text-start")}>Total</th>
                      <td className={cn(td, "text-end tabular-nums", data.total === 0 && "text-gray-400 dark:text-gray-500")}>{formatCount(data.total)}</td>
                    </tr>
                  </tfoot>
                </table>
              </div>
              <p className="px-5 pt-3 pb-3 text-sm text-gray-700 dark:text-gray-300">{moneyText(data.moneyInWallets)}</p>
            </section>

            <div className="grid gap-4 lg:grid-cols-2">
              <Bullets title="What stays" items={data.keeps} />
              <Bullets title="Good to know" items={data.notes} />
            </div>

            <Button type="button" className="!bg-error-500 hover:!bg-error-600 disabled:!bg-error-300" disabled={!button.enabled} onClick={() => setDialogOpen(true)}>
              {button.label}
            </Button>
          </div>
        )}
      </QueryStatus>

      {dialogOpen && data && <ResetDialog preview={data} onClose={() => setDialogOpen(false)} onDone={onDone} onFailure={onFailure} />}
    </>
  );
}
