import type { ApexOptions } from "apexcharts";
import Chart from "react-apexcharts";
import type { TrendItem } from "@/api/revenue/types";
import { formatRupees } from "@/lib/format";
import { periodLabel, type GroupBy, type Metric } from "@/lib/revenue";

// Hex values copied from the @theme palette (the established exception for chart options).
const BRAND = "#465fff"; // brand-500
const BRAND_LIGHT = "#9cb9ff"; // brand-300

const count = new Intl.NumberFormat("en-IN");

interface TrendChartProps {
  items: TrendItem[];
  metric: Metric;
  groupBy: GroupBy;
}

/**
 * One metric at a time. A line for days, bars for weeks and months. The backend already
 * returns empty periods as zeros, so nothing is filled in here. A period that includes
 * today is drawn dashed (line) or lighter (bars) and says so in its tooltip.
 */
export default function TrendChart({ items, metric, groupBy }: TrendChartProps) {
  const labels = items.map((i) => periodLabel(i.from, i.to));
  const values = items.map((i) => metric.pick(i));
  const partial = items.map((i) => i.includesToday);
  const show = (v: number) => (metric.money ? formatRupees(v) : count.format(v));

  const common: ApexOptions = {
    chart: { fontFamily: "Outfit, sans-serif", toolbar: { show: false }, animations: { enabled: false } },
    dataLabels: { enabled: false },
    xaxis: { categories: labels, axisBorder: { show: false }, axisTicks: { show: false }, labels: { rotate: -45, hideOverlappingLabels: true } },
    yaxis: { labels: { formatter: (v: number) => (metric.money ? formatRupees(v).replace(/\.00$/, "") : count.format(v)) } },
    grid: { yaxis: { lines: { show: true } } },
    legend: { show: false },
    tooltip: {
      y: {
        formatter: (val: number, opts?: { dataPointIndex?: number }) => {
          const text = val == null ? "" : show(val);
          return opts?.dataPointIndex !== undefined && partial[opts.dataPointIndex] ? `${text} · Today is still in progress` : text;
        },
      },
    },
  };

  if (groupBy === "day") {
    // The finished days are solid; the day in progress joins the last finished day with a dashed segment.
    const done = values.map((v, i) => (partial[i] ? null : v));
    const live = values.map((v, i) => (partial[i] || partial[i + 1] ? v : null));
    const hasLive = partial.some(Boolean);
    const options: ApexOptions = {
      ...common,
      chart: { ...common.chart, type: "line", height: 320 },
      colors: [BRAND, BRAND],
      stroke: { curve: "straight", width: 2.5, dashArray: [0, 5] },
      markers: { size: items.length > 45 ? 0 : 3 },
    };
    const series = hasLive
      ? [{ name: metric.label, data: done }, { name: `${metric.label} (in progress)`, data: live }]
      : [{ name: metric.label, data: values }];
    return <Chart options={options} series={series} type="line" height={320} />;
  }

  const options: ApexOptions = {
    ...common,
    chart: { ...common.chart, type: "bar", height: 320 },
    colors: [({ dataPointIndex }: { dataPointIndex: number }) => (partial[dataPointIndex] ? BRAND_LIGHT : BRAND)],
    plotOptions: { bar: { columnWidth: "55%", borderRadius: 5, borderRadiusApplication: "end", distributed: false } },
    stroke: { show: true, width: 2, colors: ["transparent"], dashArray: 0 },
    fill: { opacity: 1 },
  };
  return <Chart options={options} series={[{ name: metric.label, data: values }]} type="bar" height={320} />;
}
