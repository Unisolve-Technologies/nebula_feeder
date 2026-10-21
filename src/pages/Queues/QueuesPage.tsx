import { useMutation } from "@tanstack/react-query";
import { adminAuthApi } from "@/api/adminAuth/api";
import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import PageMeta from "@/components/common/PageMeta";
import Button from "@/components/ui/button/Button";
import { describeError } from "@/lib/errors";

export default function QueuesPage() {
  const open = useMutation({
    mutationFn: adminAuthApi.queuesSession,
    onSuccess: (session) => {
      // The server set an HttpOnly cookie scoped to the dashboard; now open it.
      window.open(session.url, "_blank", "noopener");
    },
  });

  return (
    <>
      <PageMeta title="Queues | Nebula Admin" description="Background job dashboard." />
      <PageBreadcrumb pageTitle="Queues" />
      <div className="rounded-2xl border border-gray-200 bg-white p-6 dark:border-gray-800 dark:bg-white/3">
        <p className="mb-4 max-w-xl text-sm text-gray-600 dark:text-gray-400">
          Opens the Bull Board queue dashboard in a new tab. The session lasts about an hour; come back
          here to open another.
        </p>
        <Button size="sm" disabled={open.isPending} onClick={() => open.mutate()}>
          {open.isPending ? "Opening…" : "Open queue dashboard"}
        </Button>
        {open.isError && (
          <p role="alert" className="mt-3 text-sm text-error-600 dark:text-error-500">
            {describeError(open.error, "Could not open the dashboard.").message}
          </p>
        )}
      </div>
    </>
  );
}
