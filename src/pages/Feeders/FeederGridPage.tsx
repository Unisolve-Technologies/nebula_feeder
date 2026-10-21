import { useTranslation } from "react-i18next";
import { useFeeders, type Feeder } from "@/api/feeders";
import ComponentCard from "@/components/common/ComponentCard";
import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import PageMeta from "@/components/common/PageMeta";
import FeederGrid from "@/components/feeder/grid/FeederGrid";
import Button from "@/components/ui/button/Button";

// Stable fallback: a fresh [] each render would invalidate the row model.
const NO_FEEDERS: Feeder[] = [];

// Table sorting, search and paging are client-side over the full cached list,
// so the query key carries no table state.
const ALL = {};

export default function FeederGridPage() {
  const { t } = useTranslation();
  const { data, isPending, isError, isFetching, refetch } = useFeeders(ALL);

  return (
    <>
      <PageMeta
        title="Feeder Grid | Nebula Feeder"
        description="Sortable, searchable feeder data grid."
      />
      <PageBreadcrumb pageTitle={t("feeders.grid.title")} />
      <ComponentCard title={t("feeders.grid.title")} desc={t("feeders.grid.description")}>
        {isPending ? (
          <div className="space-y-3" aria-hidden>
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="h-12 animate-pulse rounded-lg bg-gray-100 dark:bg-white/5" />
            ))}
          </div>
        ) : isError && !data ? (
          <div className="space-y-3 py-10 text-center">
            <p className="text-error-600 dark:text-error-500">{t("feeders.loadError")}</p>
            <Button size="sm" variant="outline" onClick={() => refetch()}>
              {t("feeders.retry")}
            </Button>
          </div>
        ) : data && data.length === 0 ? (
          <p className="py-10 text-center text-gray-500 dark:text-gray-400">{t("feeders.empty")}</p>
        ) : (
          <div className={isFetching ? "opacity-80 transition" : "transition"} aria-busy={isFetching}>
            <FeederGrid feeders={data ?? NO_FEEDERS} />
          </div>
        )}
      </ComponentCard>
    </>
  );
}
