import { useSearchParams } from "react-router";
import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import PageMeta from "@/components/common/PageMeta";
import LanguageTab from "@/components/reference/LanguageTab";
import StateTab from "@/components/reference/StateTab";
import { useAdminSession } from "@/hooks/useAdminSession";
import { cn } from "@/utils";

const TABS = [
  { id: "languages", label: "Languages" },
  { id: "states", label: "States" },
] as const;

type TabId = (typeof TABS)[number]["id"];

export default function ReferenceData() {
  const session = useAdminSession();
  const [params, setParams] = useSearchParams();
  // The active tab lives in the URL so it survives reloads and can be linked.
  const tab: TabId = params.get("tab") === "states" ? "states" : "languages";

  // The API enforces this too; the UI just avoids offering a switch that would 403.
  const canManage =
    session?.admin.role === "super_admin" ||
    Boolean(session?.admin.permissions.includes("reference.manage"));

  const selectTab = (id: TabId) =>
    setParams(id === "languages" ? {} : { tab: id }, { replace: true });

  const onKeyDown = (e: React.KeyboardEvent, index: number) => {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    const dir = (e.currentTarget.closest("[dir=rtl]") ? -1 : 1) * (e.key === "ArrowRight" ? 1 : -1);
    const next = TABS[(index + dir + TABS.length) % TABS.length];
    selectTab(next.id);
    document.getElementById(`tab-${next.id}`)?.focus();
  };

  return (
    <>
      <PageMeta
        title="Reference Data | Nebula Admin"
        description="Enable or disable languages and states."
      />
      <PageBreadcrumb pageTitle="Reference Data" />
      <div className="rounded-2xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-white/3">
        <div
          role="tablist"
          aria-label="Reference data"
          className="flex gap-1 border-b border-gray-200 px-5 pt-3 dark:border-gray-800"
        >
          {TABS.map((t, i) => (
            <button
              key={t.id}
              id={`tab-${t.id}`}
              role="tab"
              type="button"
              aria-selected={tab === t.id}
              aria-controls={`panel-${t.id}`}
              tabIndex={tab === t.id ? 0 : -1}
              onClick={() => selectTab(t.id)}
              onKeyDown={(e) => onKeyDown(e, i)}
              className={cn(
                "-mb-px border-b-2 px-4 py-2.5 text-sm font-medium transition-colors",
                tab === t.id
                  ? "border-brand-500 text-brand-500 dark:border-brand-400 dark:text-brand-400"
                  : "border-transparent text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-300",
              )}
            >
              {t.label}
            </button>
          ))}
        </div>
        <div
          role="tabpanel"
          id={`panel-${tab}`}
          aria-labelledby={`tab-${tab}`}
          className="py-3"
        >
          {tab === "languages" ? (
            <LanguageTab canManage={canManage} />
          ) : (
            <StateTab canManage={canManage} />
          )}
        </div>
      </div>
    </>
  );
}
