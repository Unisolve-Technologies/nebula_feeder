import type { ApexOptions } from "apexcharts";
import Chart from "react-apexcharts";
import type { DailyTrend } from "@/api/dashboard/extras";
import type { HostsSection } from "@/api/dashboard/types";
import { SectionCard, Skeleton } from "@/components/dashboard/DashboardBits";
import Button from "@/components/ui/button/Button";
import { useTheme } from "@/context/ThemeContext";
import { countText } from "@/lib/dashboard";
import { formatRupees } from "@/lib/format";
import { periodLabel } from "@/lib/revenue";
import { cn } from "@/utils";

// Hex values copied from the @theme palette (the established exception for chart options).
const BRAND = "#465fff"; // brand-500
const SUCCESS = "#12b76a"; // success-500
const WARNING = "#f79009"; // warning-500
const GRAY = "#98a2b3"; // gray-400

interface TrendInput {
  items: DailyTrend["items"] | undefined;
  loading: boolean;
  failed: boolean;
  onRetry: () => void;
}

interface DashboardChartsProps {
  /** Present only when the account has the revenue section: the daily figures come from there. */
  trend?: TrendInput;
  /** Present only when the account has the hosts section. */
  hosts?: HostsSection;
}

function useChartBase(): ApexOptions {
  const dark = useTheme().theme === "dark";
  return {
    chart: { fontFamily: "Outfit, sans-serif", toolbar: { show: false }, animations: { enabled: false }, foreColor: dark ? "#98a2b3" : "#667085", background: "transparent" },
    dataLabels: { enabled: false },
    grid: { borderColor: dark ? "#344054" : "#e4e7ec", yaxis: { lines: { show: true } } },
    legend: { position: "top", horizontalAlign: "left", fontFamily: "Outfit, sans-serif" },
    theme: { mode: dark ? "dark" : "light" },
  };
}

/** Shows a skeleton, an error with retry, or the chart. */
function ChartFrame({ trend, children }: { trend: TrendInput; children: React.ReactNode }) {
  if (trend.failed && !trend.items) {
    return (
      <div className="flex h-64 flex-col items-center justify-center gap-3 text-sm text-gray-600 dark:text-gray-300">
        <p>Couldn’t load this chart.</p>
        <Button type="button" size="sm" variant="outline" onClick={trend.onRetry}>Try again</Button>
      </div>
    );
  }
  if (trend.loading || !trend.items) return <Skeleton className="h-64" />;
  return <>{children}</>;
}

function MoneyTrend({ trend }: { trend: TrendInput }) {
  const base = useChartBase();
  const items = trend.items ?? [];
  const options: ApexOptions = {
    ...base,
    chart: { ...base.chart, type: "line", height: 280 },
    colors: [BRAND, SUCCESS, WARNING],
    stroke: { curve: "straight", width: 2.5 },
    markers: { size: 3 },
    xaxis: { categories: items.map((i) => periodLabel(i.from, i.to)), axisBorder: { show: false }, axisTicks: { show: false }, labels: { rotate: -45, hideOverlappingLabels: true } },
    yaxis: { labels: { formatter: (v: number) => formatRupees(v).replace(/\.00$/, "") } },
    tooltip: { y: { formatter: (v: number) => formatRupees(v) } },
  };
  // Three separate figures, each on its own line. Nothing here adds them together.
  const series = [
    { name: "Cash in", data: items.map((i) => i.cashIn.amount) },
    { name: "Platform earnings", data: items.map((i) => i.calls.platformEarnings) },
    { name: "Host share", data: items.map((i) => i.calls.hostShare) },
  ];
  return (
    <ChartFrame trend={trend}>
      <Chart options={options} series={series} type="line" height={280} />
      {items.some((i) => i.includesToday) && <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">The last day is today and is still in progress.</p>}
    </ChartFrame>
  );
}

function CallsTrend({ trend }: { trend: TrendInput }) {
  const base = useChartBase();
  const items = trend.items ?? [];
  const options: ApexOptions = {
    ...base,
    chart: { ...base.chart, type: "bar", height: 260 },
    colors: [BRAND],
    legend: { show: false },
    plotOptions: { bar: { columnWidth: "55%", borderRadius: 4, borderRadiusApplication: "end" } },
    xaxis: { categories: items.map((i) => periodLabel(i.from, i.to)), axisBorder: { show: false }, axisTicks: { show: false }, labels: { rotate: -45, hideOverlappingLabels: true } },
    yaxis: { labels: { formatter: (v: number) => countText(Math.round(v)) } },
    tooltip: { y: { formatter: (v: number) => `${countText(v)} calls` } },
  };
  return (
    <ChartFrame trend={trend}>
      <Chart options={options} series={[{ name: "Calls", data: items.map((i) => i.calls.calls) }]} type="bar" height={260} />
    </ChartFrame>
  );
}

function HostsNow({ hosts }: { hosts: HostsSection }) {
  const base = useChartBase();
  const labels = ["Online", "Busy", "Offline"];
  const values = [hosts.online, hosts.busy, hosts.offline];
  const options: ApexOptions = {
    ...base,
    chart: { ...base.chart, type: "donut", height: 260 },
    labels,
    colors: [SUCCESS, WARNING, GRAY],
    // Counts are shown as sent: the legend carries each number, and no total is drawn in the middle.
    legend: { position: "bottom", fontFamily: "Outfit, sans-serif", formatter: (name: string, opts?: { seriesIndex?: number }) => `${name}: ${countText(values[opts?.seriesIndex ?? labels.indexOf(name)] ?? 0)}` },
    plotOptions: { pie: { donut: { size: "68%", labels: { show: false } } } },
    stroke: { width: 0 },
    tooltip: { y: { formatter: (v: number) => countText(v) } },
  };
  return <Chart options={options} series={values} type="donut" height={260} />;
}

/** Charts for the dashboard. Loaded on demand because ApexCharts only runs in the browser. */
export default function DashboardCharts({ trend, hosts }: DashboardChartsProps) {
  const cards = [
    trend && { key: "money", wide: true, node: <SectionCard title="Money, last 14 days"><MoneyTrend trend={trend} /></SectionCard> },
    trend && { key: "calls", wide: false, node: <SectionCard title="Calls per day, last 14 days"><CallsTrend trend={trend} /></SectionCard> },
    hosts && { key: "hosts", wide: false, node: <SectionCard title="Hosts right now"><HostsNow hosts={hosts} /></SectionCard> },
  ].filter((c): c is NonNullable<typeof c> => Boolean(c));

  if (cards.length === 0) return null;
  return (
    <div className="grid gap-5 lg:grid-cols-2">
      {cards.map((c) => (
        <div key={c.key} className={cn(c.wide && "lg:col-span-2")}>
          {c.node}
        </div>
      ))}
    </div>
  );
}
