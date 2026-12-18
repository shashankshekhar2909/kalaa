# D3 Charts (`@kalaa/react/d3`)

Kalaa ships two complementary chart families styled with the same `--kalaa-chart-*` design tokens, `ChartFrame`, `ChartLegend`, `ChartTooltip`, i18n catalog, and WCAG 2.2 AA accessibility patterns:

| Package entry     | Dependencies                                                                                                                 | Components                                                                                                                              | Best for                                                                                                                                            |
| ----------------- | ---------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| `@kalaa/react`    | Zero runtime chart deps (plain React + SVG)                                                                                  | `BarChart`, `LineChart`, `DonutChart`, `Heatmap`, `Sparkline`, `StatTrend`, `ProgressRing`, `ChartFrame`, `ChartLegend`, `ChartTooltip` | Standard product dashboards, KPI cards, lightweight bundles where D3 is not needed.                                                                 |
| `@kalaa/react/d3` | Modular D3 (`d3-scale`, `d3-shape`, `d3-hierarchy`, `d3-force`, `d3-zoom`, `d3-selection`, `d3-drag`, `d3-array`, `d3-axis`) | `D3Chart`, `AreaChart`, `ScatterChart`, `Treemap`, `ForceGraph`, `useKalaaChartTheme`, `kalaaPalette`                                   | Time/numeric stacked areas, zoomable scatter/bubble plots, drill-down treemaps, interactive force-directed networks, and bespoke D3 visualisations. |

Apps that only import from `@kalaa/react` pay **zero bytes** for D3 — the main entry never imports any `d3-*` module.

## When to choose `@kalaa/react` vs `@kalaa/react/d3`

- **Use `@kalaa/react` built-in charts** when you need categorical bar charts, basic multi-series line charts, donut breakdowns, activity heatmaps, or inline sparklines with minimal bundle footprint.
- **Use `@kalaa/react/d3`** when you need:
  - Continuous `Date` or numeric x-axes with `linear`, `monotone`, or `step` area interpolation and cumulative stacking (`AreaChart`)
  - Pan/zoom scatter and bubble plots (`ScatterChart`)
  - Hierarchical squarified treemaps with drill-down breadcrumbs (`Treemap`)
  - Force-directed network topologies with dragging, neighbour highlighting, and directed arrows (`ForceGraph`)
  - A custom D3 visualisation that automatically inherits Kalaa's frame, responsive sizing, live theme/accent tokens, reduced-motion handling, and Kalaa-styled axes (`D3Chart`)

## Shared guarantees

Every `@kalaa/react/d3` component:

- Wraps in `ChartFrame`-compatible props (`title`, `description`, `legend`, `actions`, `loading`, `empty`, `error`, `showData`, `defaultShowData`, `onShowDataChange`)
- Resizes responsively via `ResizeObserver` (with window `resize` fallback)
- Reads Kalaa chart tokens (`--kalaa-chart-1..8`, `--kalaa-chart-gridline`, `--kalaa-chart-axis-text`, etc.) so `data-theme`, `data-accent`, and `data-shape` changes restyle live; `AreaChart` and `ScatterChart` automatically group more than 8 categorical series into `"Other"` on `--kalaa-chart-8`
- Requires Ctrl/Cmd + mouse wheel for zoom on `ScatterChart` and `ForceGraph` so plain scrolling always scrolls the page
- Exposes tooltips on both hover and keyboard focus, roving tabindex + arrow-key navigation, an `sr-only` text summary, and a `"Show data"` Kalaa `Table` fallback
- Respects `prefers-reduced-motion` (hides `ForceGraph`'s Pause/Resume control and skips `requestAnimationFrame`) and localises all built-in strings via `KalaaProvider` / `useMessages`

## Recipe: building a custom `D3Chart`

Use `D3Chart` when none of the preset charts fit your visualisation. Your `render(ctx)` callback receives:

- `svg` and `plot` (alias `g`): D3 selections for the root `<svg>` and inner plot `<g>` translated by `margin`
- `width`, `height`, `innerWidth`, `innerHeight`, `margin`
- `palette`: resolved Kalaa chart colours (`series`, `sequential`, `diverging`, `gridline`, `axisText`, `text`, `surface`, `border`, `borderStrong`, `accent`, `onAccent`)
- `reducedMotion`: `true` when `prefers-reduced-motion: reduce` is active
- `axis(target, options)`: draws a Kalaa-styled `d3-axis` with tabular figures and optional 1px gridlines

Return an optional cleanup function from `render` to remove external listeners or timers before re-render or unmount.

```tsx
import { scaleBand, scaleLinear } from "d3-scale";
import { useCallback } from "react";
import { D3Chart, type D3ChartRenderContext } from "@kalaa/react/d3";

const DATA = [
  { stage: "Queued", count: 14 },
  { stage: "Running", count: 29 },
  { stage: "Verified", count: 64 },
  { stage: "Published", count: 52 },
];

export function PipelineStagesChart() {
  const render = useCallback(({ plot, innerWidth, innerHeight, palette, axis }: D3ChartRenderContext) => {
    const x = scaleBand<string>()
      .domain(DATA.map((d) => d.stage))
      .range([0, innerWidth])
      .padding(0.32);
    const y = scaleLinear<number, number>().domain([0, 70]).nice().range([innerHeight, 0]);

    axis(plot.append("g"), { orient: "left", scale: y, ticks: 5, grid: true, label: "Jobs" });
    axis(plot.append("g").attr("transform", `translate(0,${innerHeight})`), {
      orient: "bottom",
      scale: x,
    });

    plot
      .selectAll("rect")
      .data(DATA)
      .join("rect")
      .attr("x", (d) => x(d.stage) ?? 0)
      .attr("y", (d) => y(d.count))
      .attr("width", x.bandwidth())
      .attr("height", (d) => innerHeight - y(d.count))
      .attr("fill", (_, i) => palette.series[i % palette.series.length]);
  }, []);

  return (
    <D3Chart
      title="Pipeline job stages"
      description="Current job counts across processing stages"
      height={260}
      summary="Pipeline job stages: Queued 14, Running 29, Verified 64, Published 52."
      dataTable={{
        caption: "Pipeline job stages data",
        headers: ["Stage", "Jobs"],
        rows: DATA.map((d) => [d.stage, String(d.count)]),
      }}
      render={render}
    />
  );
}
```

## Theme hook and palette helper

For custom React + D3 integrations outside `D3Chart`:

```tsx
import { kalaaPalette, useKalaaChartTheme } from "@kalaa/react/d3";

// CSS custom property tokens (SSR-safe, reactive via CSS variables)
const cssColors = kalaaPalette(4);
// -> ["var(--kalaa-chart-1)", "var(--kalaa-chart-2)", "var(--kalaa-chart-3)", "var(--kalaa-chart-4)"]

// Resolved computed values + live MutationObserver on data-theme / data-accent + reducedMotion
const { palette, mode, accent, reducedMotion } = useKalaaChartTheme();
```
