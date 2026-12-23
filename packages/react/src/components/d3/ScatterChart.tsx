import { extent } from "d3-array";
import { scaleLinear, scaleSqrt } from "d3-scale";
import { select } from "d3-selection";
import { zoom, zoomIdentity, type ZoomBehavior, type ZoomTransform } from "d3-zoom";
import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import { useMessages } from "../../i18n/useMessage";
import { cx } from "../../util";
import { ChartFrame, type ChartDataTable } from "../charts/ChartFrame";
import { ChartLegend } from "../charts/ChartLegend";
import { ChartTooltip } from "../charts/ChartTooltip";
import { ChartMarker, chartColor, formatChartNumber, useChartWidth } from "../charts/scales";
import {
  MAX_CATEGORICAL_SERIES,
  d3ZoomFilter,
  resolveAccessor,
  titleToLabel,
  type Accessor,
  type D3ChartFrameProps,
} from "./utils";

export type ScatterChartDatum = {
  id?: string;
  label?: string;
  x: number;
  y: number;
  size?: number;
  series?: string;
};

export type ScatterChartProps<T = ScatterChartDatum> = D3ChartFrameProps & {
  /** Data points to plot. */
  data: ReadonlyArray<T>;
  /** Key or function extracting the numeric x value (default `"x"`). */
  x?: Accessor<T, number>;
  /** Key or function extracting the numeric y value (default `"y"`). */
  y?: Accessor<T, number>;
  /** Optional key or function extracting a bubble size value (renders a bubble plot when set). */
  size?: Accessor<T, number>;
  /** Optional key or function extracting a series/group name for colour + marker encoding. */
  series?: Accessor<T, string>;
  /** Optional key or function extracting a stable point id (default `"id"`). */
  id?: Accessor<T, string>;
  /** Optional key or function extracting a display label for each point (default `"label"`). */
  pointLabel?: Accessor<T, string>;
  /** Axis and tooltip label for the x dimension. */
  xLabel?: string;
  /** Axis and tooltip label for the y dimension. */
  yLabel?: string;
  /** Tooltip and table header label for the bubble size dimension. */
  sizeLabel?: string;
  /** Enables d3-zoom pan/zoom, toolbar zoom controls and keyboard zoom (default true). */
  zoomable?: boolean;
  /** Minimum zoom scale factor (default 0.5). */
  minZoom?: number;
  /** Maximum zoom scale factor (default 8). */
  maxZoom?: number;
  /** Plot SVG height in px (default 300). */
  height?: number;
  /** Shows thin 1px reference gridlines (default true). */
  showGrid?: boolean;
  /** Shows the series legend (default true when `series` is provided). */
  showLegend?: boolean;
  /** Shows the "Show data" Kalaa Table toggle (default true). */
  showDataToggle?: boolean;
  /** Custom x value formatter. */
  formatX?: (value: number) => string;
  /** Custom y value formatter. */
  formatY?: (value: number) => string;
  /** Custom size value formatter. */
  formatSize?: (value: number) => string;
  /** Callback invoked when a point is clicked or activated via Enter/Space. */
  onPointClick?: (datum: T, index: number) => void;
};

type ParsedPoint<T> = {
  id: string;
  label: string;
  index: number;
  datum: T;
  x: number;
  y: number;
  size?: number;
  seriesName: string;
  seriesIndex: number;
  color: string;
};

/**
 * Responsive D3 scatter and bubble chart with series colour + geometric shape encoding,
 * `d3-zoom` pan/zoom, toolbar reset/zoom controls, keyboard zoom, tooltips and a Kalaa data table.
 */
export function ScatterChart<T = ScatterChartDatum>({
  title,
  description,
  titleLevel = 3,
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
  showData,
  defaultShowData = false,
  onShowDataChange,
  provenance,
  label: explicitLabel,
  data,
  x,
  y,
  size,
  series,
  id,
  pointLabel,
  xLabel: explicitXLabel,
  yLabel: explicitYLabel,
  sizeLabel: explicitSizeLabel,
  zoomable = true,
  minZoom = 0.5,
  maxZoom = 8,
  height = 300,
  showGrid = true,
  showLegend,
  showDataToggle = true,
  formatX = formatChartNumber,
  formatY = formatChartNumber,
  formatSize = formatChartNumber,
  onPointClick,
  className,
}: ScatterChartProps<T>) {
  const message = useMessages();
  const { containerRef, width } = useChartWidth(560);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const zoomBehaviorRef = useRef<ZoomBehavior<SVGSVGElement, unknown> | null>(null);
  const [transform, setTransform] = useState<ZoomTransform>(() => zoomIdentity);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [pinnedId, setPinnedId] = useState<string | null>(null);
  const [focusedIndex, setFocusedIndex] = useState(0);
  const [zoomAnnouncement, setZoomAnnouncement] = useState("");
  const hitRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const overlayRef = useRef<HTMLDivElement | null>(null);
  const keepOverlayFocusRef = useRef(false);
  const uid = useId().replace(/:/g, "");
  const clipId = `${uid}-clip`;
  const tooltipId = `${uid}-tooltip`;
  const instructionsId = `${uid}-instructions`;

  const defaultLabel = message("scatterChart.label");
  const label = explicitLabel ?? titleToLabel(title, defaultLabel);
  const resolvedTitle = title ?? label;
  const xLabel = explicitXLabel ?? message("scatterChart.x");
  const yLabel = explicitYLabel ?? message("scatterChart.y");
  const sizeLabel = explicitSizeLabel ?? message("scatterChart.size");

  const otherLabel = message("chart.other");

  const { points, seriesList } = useMemo(() => {
    const getX = resolveAccessor<T, number>(x, "x");
    const getY = resolveAccessor<T, number>(y, "y");
    const getSize = size ? resolveAccessor<T, number>(size, "size") : null;
    const getSeries = series ? resolveAccessor<T, string>(series, "series") : null;
    const getId = resolveAccessor<T, string | undefined>(id, "id");
    const getPointLabel = resolveAccessor<T, string | undefined>(pointLabel, "label");

    const rawSeriesOrder: string[] = [];
    const rawSeriesSet = new Set<string>();
    const rawEntries: Array<{
      index: number;
      datum: T;
      xVal: number;
      yVal: number;
      validSize?: number;
      seriesName: string;
    }> = [];

    data.forEach((datum, index) => {
      const xVal = getX(datum, index);
      const yVal = getY(datum, index);
      if (
        typeof xVal !== "number" ||
        !Number.isFinite(xVal) ||
        typeof yVal !== "number" ||
        !Number.isFinite(yVal)
      ) {
        return;
      }
      const rawSize = getSize ? getSize(datum, index) : undefined;
      const validSize =
        typeof rawSize === "number" && Number.isFinite(rawSize) ? Math.max(0, rawSize) : undefined;
      const seriesName = getSeries ? String(getSeries(datum, index) ?? label) : label;
      if (!rawSeriesSet.has(seriesName)) {
        rawSeriesSet.add(seriesName);
        rawSeriesOrder.push(seriesName);
      }
      rawEntries.push({ index, datum, xVal, yVal, validSize, seriesName });
    });

    const isGrouped = rawSeriesOrder.length > MAX_CATEGORICAL_SERIES;
    const primarySeries = isGrouped ? rawSeriesOrder.slice(0, MAX_CATEGORICAL_SERIES - 1) : rawSeriesOrder;
    const primaryIndexMap = new Map(primarySeries.map((name, idx) => [name, idx]));
    const legendSeries = isGrouped ? [...primarySeries, otherLabel] : primarySeries;

    const parsed: ParsedPoint<T>[] = rawEntries.map(({ index, datum, xVal, yVal, validSize, seriesName }) => {
      const primaryIdx = primaryIndexMap.get(seriesName);
      const sIdx = primaryIdx !== undefined ? primaryIdx : MAX_CATEGORICAL_SERIES - 1;
      const rawId = getId(datum, index);
      const rawLabel = getPointLabel(datum, index);
      const pointId = rawId !== undefined && String(rawId) !== "" ? String(rawId) : `pt-${index}`;
      const displayLabel =
        rawLabel !== undefined && String(rawLabel) !== ""
          ? String(rawLabel)
          : rawId !== undefined && String(rawId) !== ""
            ? String(rawId)
            : `${seriesName} #${index + 1}`;
      return {
        id: pointId,
        label: displayLabel,
        index,
        datum,
        x: xVal,
        y: yVal,
        size: validSize,
        seriesName,
        seriesIndex: sIdx,
        color: chartColor(sIdx),
      };
    });

    return { points: parsed, seriesList: legendSeries };
  }, [data, x, y, size, series, id, pointLabel, label, otherLabel]);

  const isDataEmpty = points.length === 0;
  const hasBubbles = Boolean(size) && points.some((p) => p.size !== undefined);

  const pad = { top: 20, right: 24, bottom: 44, left: 70 };
  const plotW = Math.max(80, width - pad.left - pad.right);
  const plotH = Math.max(80, height - pad.top - pad.bottom);

  const [rawXMin, rawXMax] = extent(points, (p) => p.x);
  const [rawYMin, rawYMax] = extent(points, (p) => p.y);
  const xSpan = (rawXMax ?? 1) - (rawXMin ?? 0) || 1;
  const ySpan = (rawYMax ?? 1) - (rawYMin ?? 0) || 1;

  const baseXScale = useMemo(
    () =>
      scaleLinear()
        .domain([(rawXMin ?? 0) - xSpan * 0.06, (rawXMax ?? 1) + xSpan * 0.06])
        .nice(5)
        .range([pad.left, pad.left + plotW]),
    [rawXMin, rawXMax, xSpan, pad.left, plotW],
  );

  const baseYScale = useMemo(
    () =>
      scaleLinear()
        .domain([(rawYMin ?? 0) - ySpan * 0.06, (rawYMax ?? 1) + ySpan * 0.06])
        .nice(5)
        .range([pad.top + plotH, pad.top]),
    [rawYMin, rawYMax, ySpan, pad.top, plotH],
  );

  const sizeScale = useMemo(() => {
    if (!hasBubbles) return null;
    const [sMin, sMax] = extent(points, (p) => p.size ?? 0);
    const hi = sMax !== undefined && sMax > (sMin ?? 0) ? sMax : (sMin ?? 0) + 1;
    return scaleSqrt()
      .domain([Math.max(0, sMin ?? 0), hi])
      .range([5, 18]);
  }, [hasBubbles, points]);

  useEffect(() => {
    const svgEl = svgRef.current;
    if (!svgEl || !zoomable || isDataEmpty) {
      zoomBehaviorRef.current = null;
      return;
    }

    const behavior = zoom<SVGSVGElement, unknown>()
      .filter(d3ZoomFilter)
      .scaleExtent([minZoom, maxZoom])
      .extent([
        [pad.left, pad.top],
        [pad.left + plotW, pad.top + plotH],
      ])
      .on("zoom", (event) => {
        setTransform(event.transform);
      });

    zoomBehaviorRef.current = behavior;
    const svgSel = select(svgEl);
    svgSel.call(behavior);

    return () => {
      svgSel.on(".zoom", null);
      zoomBehaviorRef.current = null;
    };
  }, [zoomable, isDataEmpty, minZoom, maxZoom, pad.left, pad.top, plotW, plotH]);

  const applyZoomFactor = useCallback(
    (factor: number) => {
      const svgEl = svgRef.current;
      const behavior = zoomBehaviorRef.current;
      if (!svgEl || !behavior) return;
      const nextK = Math.max(minZoom, Math.min(maxZoom, transform.k * factor));
      select(svgEl).call(behavior.scaleBy, factor);
      setZoomAnnouncement(message("scatterChart.zoomLevel", { percent: Math.round(nextK * 100) }));
    },
    [maxZoom, message, minZoom, transform.k],
  );

  const applyPan = useCallback((dx: number, dy: number) => {
    const svgEl = svgRef.current;
    const behavior = zoomBehaviorRef.current;
    if (!svgEl || !behavior) return;
    select(svgEl).call(behavior.translateBy, dx, dy);
  }, []);

  const resetZoom = useCallback(() => {
    const svgEl = svgRef.current;
    const behavior = zoomBehaviorRef.current;
    if (svgEl && behavior) {
      select(svgEl).call(behavior.transform, zoomIdentity);
    } else {
      setTransform(zoomIdentity);
    }
    setZoomAnnouncement(message("scatterChart.zoomLevel", { percent: 100 }));
  }, [message]);

  const xScale = transform.rescaleX(baseXScale);
  const yScale = transform.rescaleY(baseYScale);

  const xTicks = xScale.ticks(Math.max(3, Math.min(6, Math.floor(plotW / 80))));
  const yTicks = yScale.ticks(5);

  const isZoomed = transform.k !== 1 || transform.x !== 0 || transform.y !== 0;

  const visiblePoints = points
    .map((pt) => {
      const cxCoord = xScale(pt.x);
      const cyCoord = yScale(pt.y);
      const r = sizeScale && pt.size !== undefined ? sizeScale(pt.size) : 5;
      const inView =
        cxCoord >= pad.left - r &&
        cxCoord <= pad.left + plotW + r &&
        cyCoord >= pad.top - r &&
        cyCoord <= pad.top + plotH + r;
      return { ...pt, cx: cxCoord, cy: cyCoord, r, inView };
    })
    .filter((p) => p.inView);

  const activePoint = visiblePoints.find((p) => p.id === activeId) ?? null;
  const activeFocusIndex = visiblePoints.length > 0 ? Math.min(focusedIndex, visiblePoints.length - 1) : 0;

  useLayoutEffect(() => {
    if (!keepOverlayFocusRef.current) return;
    keepOverlayFocusRef.current = false;
    const overlay = overlayRef.current;
    if (!overlay || typeof document === "undefined") return;
    if (!overlay.contains(document.activeElement)) {
      hitRefs.current[activeFocusIndex]?.focus();
    }
  }, [transform, visiblePoints.length, activeFocusIndex]);

  function handlePointKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number, point: ParsedPoint<T>) {
    if (event.key === "Escape") {
      setPinnedId(null);
      setActiveId(null);
      return;
    }
    if (zoomable && (event.key === "+" || event.key === "=")) {
      event.preventDefault();
      keepOverlayFocusRef.current = true;
      applyZoomFactor(1.25);
      return;
    }
    if (zoomable && (event.key === "-" || event.key === "_")) {
      event.preventDefault();
      keepOverlayFocusRef.current = true;
      applyZoomFactor(0.8);
      return;
    }
    if (zoomable && event.key === "0") {
      event.preventDefault();
      keepOverlayFocusRef.current = true;
      resetZoom();
      return;
    }
    if (zoomable && event.shiftKey) {
      if (event.key === "ArrowLeft") {
        event.preventDefault();
        applyPan(32, 0);
        return;
      }
      if (event.key === "ArrowRight") {
        event.preventDefault();
        applyPan(-32, 0);
        return;
      }
      if (event.key === "ArrowUp") {
        event.preventDefault();
        applyPan(0, 32);
        return;
      }
      if (event.key === "ArrowDown") {
        event.preventDefault();
        applyPan(0, -32);
        return;
      }
    }
    if (visiblePoints.length === 0) return;
    if (event.key === "ArrowRight" || event.key === "ArrowDown") {
      event.preventDefault();
      const next = (index + 1) % visiblePoints.length;
      setFocusedIndex(next);
      hitRefs.current[next]?.focus();
    } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
      event.preventDefault();
      const prev = (index - 1 + visiblePoints.length) % visiblePoints.length;
      setFocusedIndex(prev);
      hitRefs.current[prev]?.focus();
    } else if (event.key === "Home") {
      event.preventDefault();
      setFocusedIndex(0);
      hitRefs.current[0]?.focus();
    } else if (event.key === "End") {
      event.preventDefault();
      const last = visiblePoints.length - 1;
      setFocusedIndex(last);
      hitRefs.current[last]?.focus();
    } else if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      if (pinnedId === point.id) {
        setPinnedId(null);
      } else {
        setPinnedId(point.id);
        setActiveId(point.id);
      }
      onPointClick?.(point.datum, point.index);
    }
  }

  const summary = isDataEmpty
    ? label
    : message("scatterChart.summary", {
        label,
        count: points.length,
        seriesCount: seriesList.length,
        xLabel,
        xMin: formatX(rawXMin ?? 0),
        xMax: formatX(rawXMax ?? 0),
        yLabel,
        yMin: formatY(rawYMin ?? 0),
        yMax: formatY(rawYMax ?? 0),
      });

  const dataTable: ChartDataTable | undefined =
    showDataToggle && !isDataEmpty
      ? {
          caption: message("chart.data", { label }),
          headers: [
            message("scatterChart.pointColumn"),
            ...(series ? [message("scatterChart.series")] : []),
            xLabel,
            yLabel,
            ...(hasBubbles ? [sizeLabel] : []),
          ],
          rows: points.map((pt) => [
            pt.label,
            ...(series ? [pt.seriesName] : []),
            formatX(pt.x),
            formatY(pt.y),
            ...(hasBubbles ? [pt.size !== undefined ? formatSize(pt.size) : message("chart.noData")] : []),
          ]),
        }
      : undefined;

  const shouldShowLegend = showLegend ?? seriesList.length > 1;
  const legend =
    shouldShowLegend && !isDataEmpty ? (
      <ChartLegend
        symbol="marker"
        items={seriesList.map((name, idx) => ({
          id: name,
          label: name,
          color: chartColor(idx),
          seriesIndex: idx,
        }))}
      />
    ) : undefined;

  const zoomControls =
    zoomable && !isDataEmpty ? (
      <div className="kl-d3__controls">
        <button
          type="button"
          className="kl-d3__control-btn"
          aria-label={message("scatterChart.zoomIn")}
          onClick={() => applyZoomFactor(1.35)}
          disabled={transform.k >= maxZoom}
        >
          +
        </button>
        <button
          type="button"
          className="kl-d3__control-btn"
          aria-label={message("scatterChart.zoomOut")}
          onClick={() => applyZoomFactor(1 / 1.35)}
          disabled={transform.k <= minZoom}
        >
          −
        </button>
        <button type="button" className="kl-d3__control-btn" onClick={resetZoom} disabled={!isZoomed}>
          {message("scatterChart.resetZoom")}
        </button>
      </div>
    ) : null;

  return (
    <ChartFrame
      title={resolvedTitle}
      description={description}
      titleLevel={titleLevel}
      legend={legend}
      actions={
        zoomControls || actions ? (
          <>
            {zoomControls}
            {actions}
          </>
        ) : undefined
      }
      state={state}
      loading={loading}
      empty={empty || isDataEmpty}
      error={error}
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
      className={cx("kl-d3-scatter-chart", className)}
    >
      <div ref={containerRef} className="kl-chart__stage kl-d3__stage">
        <p className="kl-chart__sr-only">{summary}</p>
        <span id={instructionsId} className="kl-chart__sr-only">
          {message("scatterChart.instructions")}
        </span>
        <span className="kl-chart__sr-only" aria-live="polite">
          {zoomAnnouncement}
        </span>

        <svg
          ref={svgRef}
          role="img"
          aria-label={summary}
          width={width}
          height={height}
          viewBox={`0 0 ${width} ${height}`}
          className={cx("kl-chart__svg kl-d3__svg", zoomable && "kl-d3__svg--zoomable")}
        >
          <defs>
            <clipPath id={clipId}>
              <rect x={pad.left} y={pad.top} width={plotW} height={plotH} />
            </clipPath>
          </defs>

          {showGrid &&
            yTicks.map((tick, idx) => {
              const yCoord = yScale(tick);
              return (
                <g key={`y-${tick}`}>
                  <line
                    x1={pad.left}
                    y1={yCoord}
                    x2={pad.left + plotW}
                    y2={yCoord}
                    className={idx === 0 ? "kl-chart__baseline" : "kl-chart__gridline"}
                  />
                  <text
                    x={pad.left - 8}
                    y={yCoord}
                    textAnchor="end"
                    dominantBaseline="central"
                    className="kl-chart__axis-label"
                  >
                    {formatY(tick)}
                  </text>
                </g>
              );
            })}

          {showGrid &&
            xTicks.map((tick) => {
              const xCoord = xScale(tick);
              return (
                <g key={`x-${tick}`}>
                  <line
                    x1={xCoord}
                    y1={pad.top}
                    x2={xCoord}
                    y2={pad.top + plotH}
                    className="kl-chart__gridline"
                  />
                  <text
                    x={xCoord}
                    y={pad.top + plotH + 18}
                    textAnchor="middle"
                    className="kl-chart__axis-label"
                  >
                    {formatX(tick)}
                  </text>
                </g>
              );
            })}

          <text
            x={pad.left + plotW / 2}
            y={height - 6}
            textAnchor="middle"
            className="kl-chart__axis-label kl-d3__axis-title"
          >
            {xLabel}
          </text>
          <text
            transform={`translate(14, ${pad.top + plotH / 2}) rotate(-90)`}
            textAnchor="middle"
            className="kl-chart__axis-label kl-d3__axis-title"
          >
            {yLabel}
          </text>

          <g clipPath={`url(#${clipId})`}>
            {activePoint && (
              <>
                <line
                  x1={activePoint.cx}
                  y1={pad.top}
                  x2={activePoint.cx}
                  y2={pad.top + plotH}
                  className="kl-d3-scatter__crosshair"
                />
                <line
                  x1={pad.left}
                  y1={activePoint.cy}
                  x2={pad.left + plotW}
                  y2={activePoint.cy}
                  className="kl-d3-scatter__crosshair"
                />
              </>
            )}

            {visiblePoints.map((pt) => {
              const isThisActive = activePoint?.id === pt.id;
              if (hasBubbles) {
                return (
                  <g key={pt.id} className="kl-d3-scatter__point">
                    <circle
                      cx={pt.cx}
                      cy={pt.cy}
                      r={pt.r}
                      fill={pt.color}
                      stroke={pt.color}
                      className={cx("kl-d3-scatter__bubble", isThisActive && "kl-d3-scatter__bubble--active")}
                    />
                    <ChartMarker
                      seriesIndex={pt.seriesIndex}
                      cx={pt.cx}
                      cy={pt.cy}
                      size={3}
                      color={pt.color}
                    />
                  </g>
                );
              }
              return (
                <g key={pt.id} className="kl-d3-scatter__point">
                  <ChartMarker
                    seriesIndex={pt.seriesIndex}
                    cx={pt.cx}
                    cy={pt.cy}
                    size={isThisActive ? 6 : 4.5}
                    color={pt.color}
                  />
                </g>
              );
            })}
          </g>
        </svg>

        <div
          ref={overlayRef}
          className="kl-chart__overlay"
          role="group"
          aria-label={message("chart.points", { label })}
        >
          {visiblePoints.map((pt, idx) => {
            const xPct = (pt.cx / width) * 100;
            const yPct = (pt.cy / height) * 100;
            const isThisActive = activePoint?.id === pt.id;
            const isThisPinned = pinnedId === pt.id;
            const ariaLabel =
              hasBubbles && pt.size !== undefined
                ? message("scatterChart.pointWithSize", {
                    name: pt.label,
                    xLabel,
                    x: formatX(pt.x),
                    yLabel,
                    y: formatY(pt.y),
                    sizeLabel,
                    size: formatSize(pt.size),
                  })
                : message("scatterChart.point", {
                    name: pt.label,
                    xLabel,
                    x: formatX(pt.x),
                    yLabel,
                    y: formatY(pt.y),
                  });

            return (
              <button
                key={pt.id}
                ref={(el) => {
                  hitRefs.current[idx] = el;
                }}
                type="button"
                tabIndex={idx === activeFocusIndex ? 0 : -1}
                aria-pressed={isThisPinned}
                aria-describedby={isThisActive ? `${tooltipId} ${instructionsId}` : instructionsId}
                className="kl-chart__hit kl-chart__hit--point"
                aria-label={ariaLabel}
                style={{ left: `${xPct}%`, top: `${yPct}%` }}
                onFocus={() => {
                  setFocusedIndex(idx);
                  if (pinnedId !== null && pinnedId !== pt.id) {
                    setPinnedId(null);
                  }
                  setActiveId(pt.id);
                }}
                onBlur={() => {
                  if (pinnedId !== pt.id) {
                    setActiveId(null);
                  }
                }}
                onMouseEnter={() => {
                  if (pinnedId === null) {
                    setActiveId(pt.id);
                  }
                }}
                onMouseLeave={() => {
                  if (pinnedId === null) {
                    setActiveId(null);
                  }
                }}
                onClick={() => {
                  setFocusedIndex(idx);
                  if (isThisActive && isThisPinned) {
                    setPinnedId(null);
                    setActiveId(null);
                  } else {
                    setPinnedId(pt.id);
                    setActiveId(pt.id);
                  }
                  onPointClick?.(pt.datum, pt.index);
                }}
                onKeyDown={(e) => handlePointKeyDown(e, idx, pt)}
              />
            );
          })}
        </div>

        {activePoint !== null && (
          <ChartTooltip
            id={tooltipId}
            floating
            x={(activePoint.cx / width) * 100}
            y={(activePoint.cy / height) * 100}
            label={activePoint.label}
            items={[
              ...(series
                ? [
                    {
                      label: message("scatterChart.series"),
                      value: activePoint.seriesName,
                      color: activePoint.color,
                      seriesIndex: activePoint.seriesIndex,
                    },
                  ]
                : []),
              {
                label: xLabel,
                value: formatX(activePoint.x),
                color: activePoint.color,
                seriesIndex: activePoint.seriesIndex,
              },
              {
                label: yLabel,
                value: formatY(activePoint.y),
                color: activePoint.color,
                seriesIndex: activePoint.seriesIndex,
              },
              ...(hasBubbles && activePoint.size !== undefined
                ? [
                    {
                      label: sizeLabel,
                      value: formatSize(activePoint.size),
                      color: activePoint.color,
                      seriesIndex: activePoint.seriesIndex,
                    },
                  ]
                : []),
            ]}
          />
        )}
      </div>
    </ChartFrame>
  );
}
