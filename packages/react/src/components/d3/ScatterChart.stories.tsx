import { ScatterChart, type ScatterChartProps } from "./ScatterChart";

type ServiceMetric = {
  id: string;
  name: string;
  latencyMs: number;
  errorRate: number;
  rps: number;
  tier: string;
};

const SERVICE_METRICS: ServiceMetric[] = [
  { id: "auth", name: "Auth gateway", latencyMs: 18, errorRate: 0.12, rps: 1450, tier: "Edge" },
  { id: "cdn", name: "Asset router", latencyMs: 11, errorRate: 0.05, rps: 2900, tier: "Edge" },
  { id: "rate", name: "Rate limiter", latencyMs: 14, errorRate: 0.08, rps: 2100, tier: "Edge" },
  { id: "catalog", name: "Catalog API", latencyMs: 44, errorRate: 0.34, rps: 980, tier: "Core" },
  { id: "pricing", name: "Pricing engine", latencyMs: 62, errorRate: 0.41, rps: 740, tier: "Core" },
  { id: "search", name: "Search index", latencyMs: 51, errorRate: 0.22, rps: 1620, tier: "Core" },
  { id: "import", name: "CSV importer", latencyMs: 128, errorRate: 0.92, rps: 240, tier: "Batch" },
  { id: "audit", name: "Audit archiver", latencyMs: 96, errorRate: 0.48, rps: 310, tier: "Batch" },
  { id: "digest", name: "Email digest", latencyMs: 142, errorRate: 0.78, rps: 180, tier: "Batch" },
];

type StoryArgs = ScatterChartProps<ServiceMetric> & { bubbles?: boolean };

export default {
  title: "Charts/D3/ScatterChart",
  component: ScatterChart,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          'Responsive D3 scatter and bubble chart (`d3-scale`, `d3-zoom`) wrapped in a Kalaa `ChartFrame`. Supports optional bubble sizing, categorical series with colour + distinct geometric markers, pan/zoom with a Reset button, keyboard zoom (`+`, `-`, `0`, `Shift+Arrow`), tooltips, and a "Show data" Kalaa Table toggle.\n\n**Do:** label both axes with units and keep zoom enabled when dense clusters overlap. **Don\'t:** encode more than 4 variables without clear legends.\n\n**Usage**\n\n```tsx\nimport { ScatterChart } from "@kalaa/react/d3";\n\n<ScatterChart\n  title="Latency vs error rate"\n  data={[{ id: "api", label: "Catalog API", x: 44, y: 0.34, size: 980, series: "Core" }]}\n  x="x"\n  y="y"\n  size="size"\n  series="series"\n/>\n```',
      },
    },
  },
  args: {
    title: "Service latency vs error rate",
    description: "Bubble size reflects throughput (req/s); drag or press +/- to zoom",
    data: SERVICE_METRICS,
    x: "latencyMs",
    y: "errorRate",
    series: "tier",
    pointLabel: "name",
    xLabel: "p95 latency (ms)",
    yLabel: "Error rate (%)",
    sizeLabel: "Throughput (req/s)",
    bubbles: true,
    zoomable: true,
    height: 310,
    showGrid: true,
    showLegend: true,
    showDataToggle: true,
    loading: false,
    empty: false,
  },
  argTypes: {
    bubbles: { control: "boolean" },
    zoomable: { control: "boolean" },
    height: { control: { type: "range", min: 200, max: 460, step: 20 } },
    showGrid: { control: "boolean" },
    showLegend: { control: "boolean" },
    showDataToggle: { control: "boolean" },
    loading: { control: "boolean" },
    empty: { control: "boolean" },
    data: { control: false },
    x: { control: false },
    y: { control: false },
    size: { control: false },
    series: { control: false },
    pointLabel: { control: false },
  },
  render: ({ bubbles = true, ...args }: StoryArgs) => (
    <div style={{ maxInlineSize: "720px", padding: "16px" }}>
      <ScatterChart
        {...args}
        size={bubbles ? "rps" : undefined}
        formatX={(v) => `${v}ms`}
        formatY={(v) => `${v.toFixed(2)}%`}
        formatSize={(v) => `${v} rps`}
      />
    </div>
  ),
};

export const ServiceLatencyBubbles = {
  args: { bubbles: true, zoomable: true },
};

export const PlainScatter = {
  args: {
    title: "Service latency vs error rate (scatter)",
    description: "Distinct geometric markers distinguish tiers without bubble sizing",
    bubbles: false,
    zoomable: true,
  },
};
