import { axisBottom, axisLeft, axisRight, axisTop, type AxisDomain, type AxisScale } from "d3-axis";
import { select, type Selection } from "d3-selection";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useMessages } from "../../i18n/useMessage";
import { cx } from "../../util";
import { ChartFrame, type ChartDataTable } from "../charts/ChartFrame";
import type { ChartLegendItem } from "../charts/ChartLegend";
import { useChartWidth } from "../charts/scales";
import { useKalaaChartTheme, type KalaaChartPalette } from "./theme";
import { titleToLabel, type D3ChartFrameProps } from "./utils";

export type D3ChartMargin = {
  /** Top plot margin in px. */
  top: number;
  /** Right plot margin in px. */
  right: number;
  /** Bottom plot margin in px. */
  bottom: number;
  /** Left plot margin in px. */
  left: number;
};

export type D3ChartAxisOptions<Domain extends AxisDomain = AxisDomain> = {
  /** Side where the axis is drawn. */
  orient: "bottom" | "left" | "top" | "right";
  /** Any d3 scale compatible with `d3-axis`. */
  scale: AxisScale<Domain>;
  /** Approximate tick count. */
  ticks?: number;
  /** Custom tick label formatter. */
  tickFormat?: (domainValue: Domain, index: number) => string;
  /** Renders thin 1px Kalaa reference gridlines across the plot area (default false). */
  grid?: boolean;
  /** Optional axis title placed beside the axis. */
  label?: string;
  /** Optional extra CSS class added to the axis group. */
  className?: string;
};

export type D3ChartAxisHelper = <Domain extends AxisDomain>(
  target: Selection<SVGGElement, unknown, null, undefined>,
  options: D3ChartAxisOptions<Domain>,
) => Selection<SVGGElement, unknown, null, undefined>;

export type D3ChartRenderContext = {
  /** d3 selection of the root `<svg>` element. */
  svg: Selection<SVGSVGElement, unknown, null, undefined>;
  /** d3 selection of the inner plot `<g>` translated by `(margin.left, margin.top)`. */
  plot: Selection<SVGGElement, unknown, null, undefined>;
  /** Alias for `plot`. */
  g: Selection<SVGGElement, unknown, null, undefined>;
  /** Full responsive SVG width in px. */
  width: number;
  /** Full SVG height in px. */
  height: number;
  /** Inner plot width in px (`width - margin.left - margin.right`). */
  innerWidth: number;
  /** Inner plot height in px (`height - margin.top - margin.bottom`). */
  innerHeight: number;
  /** Resolved plot margins in px. */
  margin: D3ChartMargin;
  /** Resolved Kalaa chart palette and chrome tokens (live on theme/accent switches). */
  palette: KalaaChartPalette;
  /** True when the user prefers reduced motion. */
  reducedMotion: boolean;
  /** Draws a Kalaa-styled d3 axis with tabular numerals and optional 1px gridlines. */
  axis: D3ChartAxisHelper;
};

export type D3ChartProps = Omit<D3ChartFrameProps, "title"> & {
  /** Chart title displayed in the `ChartFrame` header. */
  title: ReactNode;
  /** Imperative d3 render callback receiving the plot selection, dimensions, palette, motion flag and axis helper. May return a cleanup function. */
  render: (ctx: D3ChartRenderContext) => void | (() => void);
  /** Legend element or array of legend items rendered by `ChartFrame`. */
  legend?: ReactNode | ReadonlyArray<ChartLegendItem>;
  /** Structured data for the "Show data" Kalaa Table toggle. */
  dataTable?: ChartDataTable;
  /** Accessible summary announced via `role="img"` and an sr-only description. */
  summary?: string;
  /** Plot SVG height in px (default 280). */
  height?: number;
  /** Partial plot margins overriding `{ top: 20, right: 24, bottom: 36, left: 48 }`. */
  margin?: Partial<D3ChartMargin>;
  /** Optional dependency array that triggers re-rendering when external data changes. */
  deps?: ReadonlyArray<unknown>;
  /** Optional React overlay content (such as a floating `ChartTooltip` or focusable hit targets) positioned over the stage. */
  children?: ReactNode;
};

const DEFAULT_MARGIN: D3ChartMargin = { top: 20, right: 24, bottom: 36, left: 48 };

declare const process: { env?: Record<string, string | undefined> } | undefined;

function isDevEnvironment(): boolean {
  return typeof process === "undefined" || process?.env?.NODE_ENV !== "production";
}

function createAxisHelper(innerWidth: number, innerHeight: number): D3ChartAxisHelper {
  return (target, options) => {
    const { orient, scale, ticks, tickFormat, grid = false, label, className } = options;
    const generator =
      orient === "bottom"
        ? axisBottom(scale)
        : orient === "left"
          ? axisLeft(scale)
          : orient === "top"
            ? axisTop(scale)
            : axisRight(scale);

    if (ticks !== undefined) {
      generator.ticks(ticks);
    }
    if (tickFormat) {
      generator.tickFormat(tickFormat);
    }

    if (grid) {
      const span = orient === "left" || orient === "right" ? -innerWidth : -innerHeight;
      generator.tickSizeInner(span).tickSizeOuter(0).tickPadding(8);
    } else {
      generator.tickSizeInner(4).tickSizeOuter(0).tickPadding(6);
    }

    target
      .attr("class", cx("kl-d3__axis", `kl-d3__axis--${orient}`, grid && "kl-d3__axis--grid", className))
      .call(generator);

    target.selectAll<SVGTextElement, unknown>("text").attr("class", "kl-chart__axis-label");
    target
      .selectAll<SVGLineElement, unknown>(".tick line")
      .attr("class", grid ? "kl-chart__gridline" : "kl-d3__tick");
    target
      .selectAll<SVGPathElement, unknown>(".domain")
      .attr("class", grid ? "kl-d3__domain--hidden" : "kl-chart__baseline");

    if (label) {
      target.selectAll(".kl-d3__axis-title").remove();
      const titleEl = target
        .append("text")
        .attr("class", "kl-chart__axis-label kl-d3__axis-title")
        .text(label);
      if (orient === "bottom") {
        titleEl
          .attr("x", innerWidth / 2)
          .attr("y", 32)
          .attr("text-anchor", "middle");
      } else if (orient === "top") {
        titleEl
          .attr("x", innerWidth / 2)
          .attr("y", -24)
          .attr("text-anchor", "middle");
      } else if (orient === "left") {
        titleEl
          .attr("transform", "rotate(-90)")
          .attr("x", -innerHeight / 2)
          .attr("y", -38)
          .attr("text-anchor", "middle");
      } else {
        titleEl
          .attr("transform", "rotate(90)")
          .attr("x", innerHeight / 2)
          .attr("y", -38)
          .attr("text-anchor", "middle");
      }
    }

    return target;
  };
}

/**
 * Easy escape hatch for custom D3 visualisations inside a Kalaa `ChartFrame`.
 * Automatically resizes via `ResizeObserver`, re-renders on live theme/accent switches,
 * exposes resolved Kalaa chart tokens and a Kalaa-styled `axis` helper, and cleans up on unmount.
 */
export function D3Chart({
  title,
  description,
  titleLevel = 3,
  legend,
  actions,
  state = "default",
  loading = false,
  empty = false,
  error,
  loadingLabel,
  emptyTitle,
  emptyDescription,
  emptyAction,
  errorTitle,
  dataTable,
  showData,
  defaultShowData = false,
  onShowDataChange,
  provenance,
  label: explicitLabel,
  summary,
  height = 280,
  margin: partialMargin,
  render,
  deps = [],
  children,
  className,
}: D3ChartProps) {
  const message = useMessages();
  const { containerRef, width } = useChartWidth(560);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const theme = useKalaaChartTheme(containerRef);
  const [caughtError, setCaughtError] = useState<{
    message: string;
    deps: ReadonlyArray<unknown>;
  } | null>(null);

  const marginTop = partialMargin?.top ?? DEFAULT_MARGIN.top;
  const marginRight = partialMargin?.right ?? DEFAULT_MARGIN.right;
  const marginBottom = partialMargin?.bottom ?? DEFAULT_MARGIN.bottom;
  const marginLeft = partialMargin?.left ?? DEFAULT_MARGIN.left;

  const renderDeps: ReadonlyArray<unknown> = [render, ...deps];
  const activeRenderError =
    caughtError !== null &&
    caughtError.deps.length === renderDeps.length &&
    caughtError.deps.every((val, idx) => Object.is(val, renderDeps[idx]))
      ? caughtError.message
      : null;

  const effectiveError = error ?? activeRenderError ?? undefined;

  const resolvedState =
    state !== "default"
      ? state
      : effectiveError
        ? "error"
        : loading
          ? "loading"
          : empty
            ? "empty"
            : "default";

  const label = explicitLabel ?? titleToLabel(title, message("d3Chart.label"));
  const resolvedSummary = summary ?? label;

  useEffect(() => {
    if (!isDevEnvironment()) return;
    if (resolvedState !== "default") return;
    if (!summary) {
      console.warn(
        "[Kalaa D3Chart] Missing `summary` prop. Provide a concise text summary for screen-reader users.",
      );
    }
    if (!dataTable) {
      console.warn(
        "[Kalaa D3Chart] Missing `dataTable` prop. Provide tabular data so the chart has an accessible Show data fallback.",
      );
    }
  }, [summary, dataTable, resolvedState]);

  useEffect(() => {
    if (resolvedState !== "default") return;
    const svgEl = svgRef.current;
    if (!svgEl) return;

    const svg = select<SVGSVGElement, unknown>(svgEl);
    svg.selectAll("*").remove();

    const margin: D3ChartMargin = {
      top: marginTop,
      right: marginRight,
      bottom: marginBottom,
      left: marginLeft,
    };
    const innerWidth = Math.max(0, width - margin.left - margin.right);
    const innerHeight = Math.max(0, height - margin.top - margin.bottom);

    let cleanup: void | (() => void);
    try {
      const plot = svg
        .append("g")
        .attr("class", "kl-d3__plot")
        .attr("transform", `translate(${margin.left},${margin.top})`);

      const axis = createAxisHelper(innerWidth, innerHeight);

      cleanup = render({
        svg,
        plot,
        g: plot,
        width,
        height,
        innerWidth,
        innerHeight,
        margin,
        palette: theme.palette,
        reducedMotion: theme.reducedMotion,
        axis,
      });
    } catch (err) {
      const errorText =
        err instanceof Error && err.message
          ? err.message
          : typeof err === "string" && err
            ? err
            : message("chartFrame.error");
      svg.selectAll("*").remove();
      setCaughtError({ message: errorText, deps: [render, ...deps] });
      return;
    }

    return () => {
      if (typeof cleanup === "function") {
        try {
          cleanup();
        } catch {
          // Ignore errors thrown during cleanup on unmount/re-render
        }
      }
      svg.selectAll("*").remove();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    resolvedState,
    width,
    height,
    marginTop,
    marginRight,
    marginBottom,
    marginLeft,
    theme.revision,
    theme.reducedMotion,
    render,
    ...deps,
  ]);

  return (
    <ChartFrame
      title={title}
      description={description}
      titleLevel={titleLevel}
      legend={legend}
      actions={actions}
      state={state}
      loading={loading}
      empty={empty}
      error={effectiveError}
      loadingLabel={loadingLabel}
      emptyTitle={emptyTitle}
      emptyDescription={emptyDescription}
      emptyAction={emptyAction}
      errorTitle={errorTitle}
      dataTable={dataTable}
      showData={showData}
      defaultShowData={defaultShowData}
      onShowDataChange={onShowDataChange}
      provenance={provenance}
      className={cx("kl-d3-chart", className)}
    >
      <div ref={containerRef} className="kl-chart__stage kl-d3__stage">
        <p className="kl-chart__sr-only">{resolvedSummary}</p>
        <svg
          ref={svgRef}
          role="img"
          aria-label={resolvedSummary}
          width={width}
          height={height}
          viewBox={`0 0 ${width} ${height}`}
          className="kl-chart__svg kl-d3__svg"
        />
        {children}
      </div>
    </ChartFrame>
  );
}
