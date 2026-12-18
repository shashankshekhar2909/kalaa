import { scaleBand, scaleLinear } from "d3-scale";
import { useCallback } from "react";
import { D3Chart, type D3ChartProps, type D3ChartRenderContext } from "./D3Chart";

const LATENCY_BUCKETS = [
  { bucket: "0–50ms", p50: 42, p99: 68 },
  { bucket: "50–100ms", p50: 84, p99: 112 },
  { bucket: "100–250ms", p50: 61, p99: 94 },
  { bucket: "250–500ms", p50: 29, p99: 48 },
  { bucket: "500ms+", p50: 11, p99: 21 },
];

type StoryArgs = Omit<D3ChartProps, "render"> & {
  showGrid?: boolean;
};

export default {
  title: "Charts/D3/D3Chart",
  component: D3Chart,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          'Responsive D3 escape hatch wrapped in a Kalaa `ChartFrame`. Provides a d3 selection for the root `<svg>` and inner `<g>` plot area, live `ResizeObserver` dimensions, resolved Kalaa chart tokens (`palette`), `reducedMotion`, and a Kalaa-styled `axis` helper.\n\n**Do:** read colours from `ctx.palette` (or `kalaaPalette()`) and pass a `dataTable` for screen-reader and tabular parity. **Don\'t:** hard-code hex colours or ignore `ctx.reducedMotion`.\n\n**Usage**\n\n```tsx\nimport { scaleBand, scaleLinear } from "d3-scale";\nimport { D3Chart } from "@kalaa/react/d3";\n\n<D3Chart\n  title="API latency distribution"\n  height={260}\n  render={({ plot, innerWidth, innerHeight, palette, axis }) => {\n    const x = scaleBand().domain(["0–50ms", "50–100ms"]).range([0, innerWidth]).padding(0.3);\n    const y = scaleLinear().domain([0, 100]).range([innerHeight, 0]);\n    axis(plot.append("g"), { orient: "left", scale: y, grid: true, ticks: 5 });\n    axis(plot.append("g").attr("transform", `translate(0,${innerHeight})`), { orient: "bottom", scale: x });\n  }}\n/>\n```',
      },
    },
  },
  args: {
    title: "API latency distribution",
    description: "Custom lollipop chart built with D3Chart, d3-scale and Kalaa chart tokens",
    height: 280,
    showGrid: true,
    loading: false,
    empty: false,
    error: "",
  },
  argTypes: {
    title: { control: "text" },
    description: { control: "text" },
    height: { control: { type: "range", min: 180, max: 420, step: 20 } },
    showGrid: { control: "boolean" },
    loading: { control: "boolean" },
    empty: { control: "boolean" },
    error: { control: "text" },
    render: { control: false },
    dataTable: { control: false },
    legend: { control: false },
    deps: { control: false },
  },
  render: ({ showGrid = true, error, ...args }: StoryArgs) => {
    const draw = useCallback(
      ({ plot, innerWidth, innerHeight, palette, axis }: D3ChartRenderContext) => {
        const x = scaleBand<string>()
          .domain(LATENCY_BUCKETS.map((d) => d.bucket))
          .range([0, innerWidth])
          .padding(0.35);

        const y = scaleLinear<number, number>().domain([0, 120]).nice().range([innerHeight, 0]);

        axis(plot.append("g"), {
          orient: "left",
          scale: y,
          ticks: 5,
          grid: showGrid,
          label: "Requests (k)",
        });

        axis(plot.append("g").attr("transform", `translate(0,${innerHeight})`), {
          orient: "bottom",
          scale: x,
        });

        const bw = x.bandwidth();
        for (const row of LATENCY_BUCKETS) {
          const cxCoord = (x(row.bucket) ?? 0) + bw / 2;
          const y50 = y(row.p50);
          const y99 = y(row.p99);

          plot
            .append("line")
            .attr("x1", cxCoord)
            .attr("x2", cxCoord)
            .attr("y1", y50)
            .attr("y2", y99)
            .attr("stroke", palette.borderStrong)
            .attr("stroke-width", 2);

          plot
            .append("circle")
            .attr("cx", cxCoord)
            .attr("cy", y50)
            .attr("r", 5)
            .attr("fill", palette.series[0])
            .attr("stroke", palette.surface)
            .attr("stroke-width", 1.5);

          plot
            .append("rect")
            .attr("x", cxCoord - 5)
            .attr("y", y99 - 5)
            .attr("width", 10)
            .attr("height", 10)
            .attr("fill", palette.series[1])
            .attr("stroke", palette.surface)
            .attr("stroke-width", 1.5);
        }
      },
      [showGrid],
    );

    return (
      <div style={{ maxInlineSize: "720px", padding: "16px" }}>
        <D3Chart
          {...args}
          error={error || undefined}
          legend={[
            { id: "p50", label: "Median (p50)", seriesIndex: 0 },
            { id: "p99", label: "Tail (p99)", seriesIndex: 1 },
          ]}
          summary="API latency distribution across five latency buckets from 0-50ms to 500ms+, comparing p50 and p99 request volume."
          dataTable={{
            caption: "API latency distribution data",
            headers: ["Bucket", "p50 (k req)", "p99 (k req)"],
            rows: LATENCY_BUCKETS.map((r) => [r.bucket, String(r.p50), String(r.p99)]),
          }}
          render={draw}
        />
      </div>
    );
  },
};

export const CustomLollipop = {};

export const EmptyState = {
  args: { empty: true },
};
