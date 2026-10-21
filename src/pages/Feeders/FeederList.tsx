import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useFeeders, type FeederStatus } from "@/api/feeders";
import ComponentCard from "@/components/common/ComponentCard";
import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import PageMeta from "@/components/common/PageMeta";
import FeederAddForm from "@/components/feeder/FeederAddForm";
import FeederTable from "@/components/feeder/FeederTable";
import Input from "@/components/form/input/InputField";
import Button from "@/components/ui/button/Button";

const STATUSES: FeederStatus[] = ["online", "offline", "maintenance"];

const selectClass =
  "h-11 rounded-lg border border-gray-300 bg-transparent px-4 text-sm text-gray-800 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90";

export default function FeederList() {
  const { t } = useTranslation();
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<FeederStatus | "">("");

  // Filters live in the query key, so each combination is cached separately.
  const filters = {
    ...(search && { search }),
    ...(status && { status }),
  };
  const {
    data,
    isPending,
    isError,
    isFetching,
    isPlaceholderData,
    isStale,
    refetch,
  } = useFeeders(filters);

  const hasFilters = Boolean(search || status);
  // Fetching on top of data we already show (refetch or filter change).
  const isBackgroundRefetch = isFetching && !isPending;

  return (
    <>
      <PageMeta
        title="Feeders | Nebula Feeder"
        description="Monitor and manage feeders."
      />
      <PageBreadcrumb pageTitle={t("feeders.title")} />
      <div className="space-y-6">
        <ComponentCard title={t("feeders.add")}>
          <FeederAddForm />
        </ComponentCard>

        <ComponentCard title={t("feeders.title")} desc={t("feeders.description")}>
          <div className="flex flex-wrap items-center gap-3">
            <div className="min-w-48 flex-1">
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t("feeders.searchPlaceholder")}
              />
            </div>
            <select
              className={selectClass}
              value={status}
              onChange={(e) => setStatus(e.target.value as FeederStatus | "")}
            >
              <option value="">{t("feeders.allStatuses")}</option>
              {STATUSES.map((s) => (
                <option key={s} value={s}>
                  {t(`feeders.status.${s}`)}
                </option>
              ))}
            </select>
            <span
              role="status"
              aria-live="polite"
              className="min-w-24 text-theme-xs text-gray-500 dark:text-gray-400"
            >
              {isBackgroundRefetch
                ? t("feeders.refreshing")
                : isStale && data
                  ? t("feeders.stale")
                  : ""}
            </span>
          </div>

          {isPending ? (
            <ListSkeleton />
          ) : isError && !data ? (
            <div className="space-y-3 py-10 text-center">
              <p className="text-error-600 dark:text-error-500">
                {t("feeders.loadError")}
              </p>
              <Button size="sm" variant="outline" onClick={() => refetch()}>
                {t("feeders.retry")}
              </Button>
            </div>
          ) : data && data.length === 0 ? (
            <p className="py-10 text-center text-gray-500 dark:text-gray-400">
              {hasFilters ? t("feeders.emptyFiltered") : t("feeders.empty")}
            </p>
          ) : (
            <div
              className={isPlaceholderData ? "opacity-60 transition" : "transition"}
            >
              {/* A failed background refetch keeps stale rows and says so. */}
              {isError && (
                <p className="px-5 py-2 text-theme-sm text-warning-600 dark:text-orange-400">
                  {t("feeders.refetchError")}
                </p>
              )}
              <FeederTable feeders={data ?? []} />
            </div>
          )}
        </ComponentCard>
      </div>
    </>
  );
}

function ListSkeleton() {
  return (
    <div className="space-y-3" aria-hidden>
      {[0, 1, 2, 3].map((i) => (
        <div
          key={i}
          className="h-12 animate-pulse rounded-lg bg-gray-100 dark:bg-white/5"
        />
      ))}
    </div>
  );
}
