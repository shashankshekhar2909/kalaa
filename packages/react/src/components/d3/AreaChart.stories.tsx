import { AreaChart, type AreaChartProps } from "./AreaChart";

type TrafficPoint = {
  date: Date;
  requests: number;
};

const DATES = [
  new Date("2026-10-01T00:00:00Z"),
  new Date("2026-10-08T00:00:00Z"),
  new Date("2026-10-15T00:00:00Z"),
  new Date("2026-10-22T00:00:00Z"),
  new Date("2026-10-29T00:00:00Z"),
  new Date("2026-11-05T00:00:00Z"),
  new Date("2026-11-12T00:00:00Z"),
];

const TRAFFIC_SERIES = [
  {
    id: "catalog",
    label: "Catalog sync",
    data: DATES.map((date, i) => ({ date, requests: [120, 145, 138, 172, 190, 210, 228][i] })),
  },
  {
    id: "search",
    label: "Search queries",
    data: DATES.map((date, i) => ({ date, requests: [85, 92, 108, 115, 126, 134, 149][i] })),
  },
  {
    id: "webhooks",
    label: "Webhooks",
    data: DATES.map((date, i) => ({ date, requests: [34, 41, 39, 52, 48, 63, 71][i] })),
  },
];

const THROUGHPUT_NUMERIC = [
  { concurrency: 1, rps: 180 },
  { concurrency: 2, rps: 340 },
  { concurrency: 4, rps: 610 },
  { concurrency: 8, rps: 980 },
  { concurrency: 16, rps: 1240 },
  { concurrency: 32, rps: 1310 },
];

type StoryArgs = AreaChartProps<TrafficPoint> & { seriesCount?: number };

export default {
  title: "Charts/D3/AreaChart",
  component: AreaChart,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          'Responsive D3 area chart (`d3-scale`, `d3-shape`) wrapped in a Kalaa `ChartFrame`. Supports single or multi-series data, cumulative stacking, `linear` / `monotone` / `step` curves, `Date` or numeric x-axes, hover and keyboard tooltips, and a "Show data" Kalaa Table toggle.\n\n**Do:** use stacked areas for part-to-whole totals over time, and keep series counts to 4 or fewer. **Don\'t:** stack series with different units or negative values.\n\n**Usage**\n\n```tsx\nimport { AreaChart } from "@kalaa/react/d3";\n\n<AreaChart\n  title="Weekly ingestion volume"\n  series={[\n    { id: "catalog", label: "Catalog sync", data: [{ x: 1, y: 120 }, { x: 2, y: 145 }] },\n  ]}\n  curve="monotone"\n  stacked\n/>\n```',
      },
    },
  },
  args: {
    title: "Weekly platform traffic",
    description: "Thousands of handled requests per week across ingestion pipelines",
    series: TRAFFIC_SERIES,
    seriesCount: 3,
    x: "date",
    y: "requests",
    xLabel: "Week",
    stacked: true,
    curve: "monotone",
    height: 280,
    showGrid: true,
    showLegend: true,
    showPoints: true,
    showDataToggle: true,
    loading: false,
    empty: false,
  },
  argTypes: {
    seriesCount: { control: { type: "range", min: 1, max: 3, step: 1 } },
    stacked: { control: "boolean" },
    curve: { control: "select", options: ["monotone", "linear", "step"] },
    height: { control: { type: "range", min: 180, max: 420, step: 20 } },
    showGrid: { control: "boolean" },
    showLegend: { control: "boolean" },
    showPoints: { control: "boolean" },
    showDataToggle: { control: "boolean" },
    loading: { control: "boolean" },
    empty: { control: "boolean" },
    series: { control: false },
    data: { control: false },
    x: { control: false },
    y: { control: false },
  },
  render: ({ seriesCount = 3, series, ...args }: StoryArgs) => (
    <div style={{ maxInlineSize: "720px", padding: "16px" }}>
      <AreaChart {...args} series={(series ?? TRAFFIC_SERIES).slice(0, seriesCount)} />
    </div>
  ),
};

export const StackedTimeSeries = {
  args: { stacked: true, curve: "monotone", seriesCount: 3 },
};

export const StepNumericSeries = {
  render: () => (
    <div style={{ maxInlineSize: "720px", padding: "16px" }}>
      <AreaChart
        title="Worker throughput by concurrency"
        description="Single-series step area chart with numeric x-axis"
        data={THROUGHPUT_NUMERIC}
        x="concurrency"
        y="rps"
        xLabel="Workers"
        curve="step"
        formatX={(v) => `${v}x`}
        formatY={(v) => `${v} rps`}
      />
    </div>
  ),
};
