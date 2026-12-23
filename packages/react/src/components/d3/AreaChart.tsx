import { extent, max, min } from "d3-array";
import { scaleLinear, scaleTime } from "d3-scale";
import {
  area as d3Area,
  curveLinear,
  curveMonotoneX,
  curveStepAfter,
  line as d3Line,
  stack as d3Stack,
} from "d3-shape";
import { useId, useRef, useState, type KeyboardEvent } from "react";
import { useMessages } from "../../i18n/useMessage";
import { cx } from "../../util";
import { ChartFrame, type ChartDataTable } from "../charts/ChartFrame";
import { ChartLegend } from "../charts/ChartLegend";
import { ChartTooltip } from "../charts/ChartTooltip";
import {
  CHART_DASH_ARRAYS,
  ChartMarker,
  chartColor,
  formatChartNumber,
  separateVerticalCenters,
  useChartWidth,
} from "../charts/scales";
import {
  MAX_CATEGORICAL_SERIES,
  formatAxisValue,
  resolveAccessor,
  titleToLabel,
  type Accessor,
  type D3ChartFrameProps,
} from "./utils";

export type AreaChartXValue = Date | number;

export type AreaChartCurve = "linear" | "monotone" | "step";

export type AreaChartSeries<T = Record<string, unknown>> = {
  /** Optional stable series identifier. */
  id?: string;
  /** Series display name. */
  label: string;
  /** Ordered data points for this series. */
  data: ReadonlyArray<T>;
  /** Optional colour token; defaults to `--kalaa-chart-N`. */
  color?: string;
};

export type AreaChartProps<T = Record<string, unknown>> = D3ChartFrameProps & {
  /** Single-series data array (shorthand when `series` is omitted). */
  data?: ReadonlyArray<T>;
  /** Multi-series data definitions (takes precedence over `data`). */
  series?: ReadonlyArray<AreaChartSeries<T>>;
  /** Key or function extracting the x value (`Date` or `number`, default `"x"`). */
  x?: Accessor<T, AreaChartXValue>;
  /** Key or function extracting the numeric y value (default `"y"`). */
  y?: Accessor<T, number>;
  /** Stacks series cumulatively using `d3-shape` `stack()` (default false). */
  stacked?: boolean;
  /** Curve interpolation style (default `"monotone"`). */
  curve?: AreaChartCurve;
  /** Plot SVG height in px (default 280). */
  height?: number;
  /** Shows thin 1px reference gridlines (default true). */
  showGrid?: boolean;
  /** Shows the series legend (default true when multiple series are present). */
  showLegend?: boolean;
  /** Shows geometric markers on data points (default true for <= 30 points per series). */
  showPoints?: boolean;
  /** Shows the "Show data" Kalaa Table toggle in the frame header (default true). */
  showDataToggle?: boolean;
  /** Optional explicit minimum y-axis bound. */
  yMin?: number;
  /** Optional explicit maximum y-axis bound. */
  yMax?: number;
  /** Custom x-axis / tooltip x value formatter. */
  formatX?: (value: AreaChartXValue) => string;
  /** Custom y-axis / tooltip y value formatter. */
  formatY?: (value: number) => string;
  /** Optional x-axis column header for the data table. */
  xLabel?: string;
};

type NormalizedPoint = {
  xRaw: AreaChartXValue;
  xNum: number;
  y: number;
  y0: number;
  y1: number;
};

type ActivePoint = {
  key: string;
  xNum: number;
  xRaw: AreaChartXValue;
  xPct: number;
  yPct: number;
};

function getCurveFactory(curve: AreaChartCurve) {
  if (curve === "linear") return curveLinear;
  if (curve === "step") return curveStepAfter;
  return curveMonotoneX;
}

function toNumericX(value: AreaChartXValue): number {
  return value instanceof Date ? value.getTime() : Number(value);
}

/**
 * Responsive D3 area chart supporting single and multi-series data, optional stacking,
 * `linear` / `monotone` / `step` curves, and `Date` or numeric x-axes.
 */
export function AreaChart<T = Record<string, unknown>>({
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
  series,
  x,
  y,
  stacked = false,
  curve = "monotone",
  height = 280,
  showGrid = true,
  showLegend,
  showPoints,
  showDataToggle = true,
  yMin,
  yMax,
  formatX = formatAxisValue,
  formatY = formatChartNumber,
  xLabel: explicitXLabel,
  className,
}: AreaChartProps<T>) {
  const message = useMessages();
  const { containerRef, width } = useChartWidth(560);
  const [active, setActive] = useState<ActivePoint | null>(null);
  const [pinnedKey, setPinnedKey] = useState<string | null>(null);
  const [focusedIndex, setFocusedIndex] = useState(0);
  const hitRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const uid = useId().replace(/:/g, "");
  const tooltipId = `${uid}-tooltip`;
  const instructionsId = `${uid}-instructions`;

  const defaultLabel = message("areaChart.label");
  const label = explicitLabel ?? titleToLabel(title, defaultLabel);
  const resolvedTitle = title ?? label;
  const xLabel = explicitXLabel ?? message("areaChart.x");

  const getX = resolveAccessor<T, AreaChartXValue>(x, "x");
  const getY = resolveAccessor<T, number>(y, "y");

  const rawSeries: ReadonlyArray<AreaChartSeries<T>> =
    series && series.length > 0 ? series : data && data.length > 0 ? [{ id: "series-0", label, data }] : [];

  const rawParsedSeries = rawSeries.map((s, sIdx) => {
    const pts: Array<{ xRaw: AreaChartXValue; xNum: number; y: number }> = [];
    s.data.forEach((datum, idx) => {
      const xRaw = getX(datum, idx);
      const yVal = getY(datum, idx);
      const xNum = toNumericX(xRaw);
      if (Number.isFinite(xNum) && typeof yVal === "number" && Number.isFinite(yVal)) {
        pts.push({ xRaw, xNum, y: yVal });
      }
    });
    pts.sort((a, b) => a.xNum - b.xNum);
    return {
      id: s.id ?? `series-${sIdx}`,
      label: s.label,
      color: s.color ?? chartColor(sIdx),
      points: pts,
    };
  });

  const parsedSeries =
    rawParsedSeries.length > MAX_CATEGORICAL_SERIES
      ? (() => {
          const primary = rawParsedSeries.slice(0, MAX_CATEGORICAL_SERIES - 1);
          const excess = rawParsedSeries.slice(MAX_CATEGORICAL_SERIES - 1);
          const otherByX = new Map<number, { xRaw: AreaChartXValue; y: number }>();
          for (const s of excess) {
            for (const pt of s.points) {
              const existing = otherByX.get(pt.xNum);
              if (existing) {
                existing.y += pt.y;
              } else {
                otherByX.set(pt.xNum, { xRaw: pt.xRaw, y: pt.y });
              }
            }
          }
          const otherPoints = Array.from(otherByX.entries())
            .sort(([a], [b]) => a - b)
            .map(([xNum, val]) => ({ xRaw: val.xRaw, xNum, y: val.y }));
          return [
            ...primary,
            {
              id: "__other__",
              label: message("chart.other"),
              color: chartColor(MAX_CATEGORICAL_SERIES - 1),
              points: otherPoints,
            },
          ];
        })()
      : rawParsedSeries;

  const allPoints = parsedSeries.flatMap((s) => s.points);
  const isDataEmpty = allPoints.length === 0;
  const isTime = allPoints.some((p) => p.xRaw instanceof Date);

  // Build aligned x index for stacked layout and data table
  const uniqueXMap = new Map<number, AreaChartXValue>();
  for (const pt of allPoints) {
    if (!uniqueXMap.has(pt.xNum)) {
      uniqueXMap.set(pt.xNum, pt.xRaw);
    }
  }
  const sortedXNums = Array.from(uniqueXMap.keys()).sort((a, b) => a - b);

  // Lookup value by (seriesIdx, xNum)
  const valueMaps = parsedSeries.map((s) => {
    const map = new Map<number, number>();
    for (const pt of s.points) {
      map.set(pt.xNum, pt.y);
    }
    return map;
  });

  let seriesPoints: NormalizedPoint[][] = [];
  if (stacked && parsedSeries.length > 0 && sortedXNums.length > 0) {
    const rows = sortedXNums.map((xNum) => {
      const row: Record<string, number> = { __x: xNum };
      parsedSeries.forEach((s, idx) => {
        row[s.id] = valueMaps[idx].get(xNum) ?? 0;
      });
      return row;
    });
    const stackedData = d3Stack<Record<string, number>>().keys(parsedSeries.map((s) => s.id))(rows);
    seriesPoints = stackedData.map((layer, sIdx) =>
      layer.map((seg, idx) => {
        const xNum = sortedXNums[idx];
        const xRaw = uniqueXMap.get(xNum) ?? xNum;
        return {
          xRaw,
          xNum,
          y: valueMaps[sIdx].get(xNum) ?? 0,
          y0: seg[0],
          y1: seg[1],
        };
      }),
    );
  } else {
    seriesPoints = parsedSeries.map((s) =>
      s.points.map((pt) => ({
        xRaw: pt.xRaw,
        xNum: pt.xNum,
        y: pt.y,
        y0: 0,
        y1: pt.y,
      })),
    );
  }

  const allY0 = seriesPoints.flatMap((pts) => pts.map((p) => p.y0));
  const allY1 = seriesPoints.flatMap((pts) => pts.map((p) => p.y1));
  const dataYMin = min([...allY0, ...allY1]) ?? 0;
  const dataYMax = max([...allY0, ...allY1]) ?? 1;
  const domainYMin = yMin !== undefined ? yMin : Math.min(0, dataYMin);
  const rawYMax = yMax !== undefined ? yMax : Math.max(1, dataYMax);
  const domainYMax = rawYMax > domainYMin ? rawYMax : domainYMin + 1;

  const pad = { top: 20, right: 20, bottom: 36, left: 60 };
  const plotW = Math.max(80, width - pad.left - pad.right);
  const plotH = Math.max(80, height - pad.top - pad.bottom);

  const [xMinRaw, xMaxRaw] = extent(sortedXNums);
  const xMinNum = xMinRaw ?? 0;
  const xMaxNum = xMaxRaw !== undefined && xMaxRaw > xMinNum ? xMaxRaw : xMinNum + 1;

  const xTimeScale = isTime
    ? scaleTime<number, number>()
        .domain([new Date(xMinNum), new Date(xMaxNum)])
        .range([pad.left, pad.left + plotW])
    : null;
  const xLinearScale = isTime
    ? null
    : scaleLinear<number, number>()
        .domain([xMinNum, xMaxNum])
        .range([pad.left, pad.left + plotW]);

  const yScale = scaleLinear<number, number>()
    .domain([domainYMin, domainYMax])
    .nice(5)
    .range([pad.top + plotH, pad.top]);

  const xPos = (xRaw: AreaChartXValue, xNum: number): number =>
    xTimeScale ? xTimeScale(xRaw instanceof Date ? xRaw : new Date(xNum)) : xLinearScale!(xNum);

  const yTicks = yScale.ticks(5);
  const xTickCount = Math.max(2, Math.min(6, Math.floor(plotW / 85)));
  const xTicks: AreaChartXValue[] = xTimeScale
    ? xTimeScale.ticks(xTickCount)
    : xLinearScale!.ticks(xTickCount);

  const curveFactory = getCurveFactory(curve);
  const areaGen = d3Area<NormalizedPoint>()
    .x((d) => xPos(d.xRaw, d.xNum))
    .y0((d) => yScale(d.y0))
    .y1((d) => yScale(d.y1))
    .curve(curveFactory);

  const lineGen = d3Line<NormalizedPoint>()
    .x((d) => xPos(d.xRaw, d.xNum))
    .y((d) => yScale(d.y1))
    .curve(curveFactory);

  const maxPointsInSeries = max(seriesPoints, (pts) => pts.length) ?? 0;
  const shouldShowPoints = showPoints ?? maxPointsInSeries <= 30;
  const shouldShowLegend = showLegend ?? parsedSeries.length > 1;

  // Build non-overlapping keyboard/hover hit targets per x column
  type HitTarget = {
    key: string;
    sIdx: number;
    xNum: number;
    xRaw: AreaChartXValue;
    seriesLabel: string;
    value: number;
    x: number;
    y: number;
    hitY: number;
  };

  const hitTargets: HitTarget[] = [];
  for (const xNum of sortedXNums) {
    const colItems: Array<{
      sIdx: number;
      pt: NormalizedPoint;
      yCoord: number;
    }> = [];
    seriesPoints.forEach((pts, sIdx) => {
      const pt = pts.find((item) => item.xNum === xNum);
      if (pt) {
        colItems.push({ sIdx, pt, yCoord: yScale(pt.y1) });
      }
    });
    const separated = separateVerticalCenters(
      colItems.map((c) => c.yCoord),
      25,
      14,
      height - 14,
    );
    colItems.forEach((c, idx) => {
      hitTargets.push({
        key: `${c.sIdx}-${xNum}`,
        sIdx: c.sIdx,
        xNum,
        xRaw: c.pt.xRaw,
        seriesLabel: parsedSeries[c.sIdx].label,
        value: c.pt.y,
        x: xPos(c.pt.xRaw, c.pt.xNum),
        y: c.yCoord,
        hitY: separated[idx] ?? c.yCoord,
      });
    });
  }

  const activeFocusIndex = hitTargets.length > 0 ? Math.min(focusedIndex, hitTargets.length - 1) : 0;

  function handleKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    if (event.key === "Escape") {
      setPinnedKey(null);
      setActive(null);
      return;
    }
    if (hitTargets.length === 0) return;
    if (event.key === "ArrowRight" || event.key === "ArrowDown") {
      event.preventDefault();
      const next = (index + 1) % hitTargets.length;
      setFocusedIndex(next);
      hitRefs.current[next]?.focus();
    } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
      event.preventDefault();
      const prev = (index - 1 + hitTargets.length) % hitTargets.length;
      setFocusedIndex(prev);
      hitRefs.current[prev]?.focus();
    } else if (event.key === "Home") {
      event.preventDefault();
      setFocusedIndex(0);
      hitRefs.current[0]?.focus();
    } else if (event.key === "End") {
      event.preventDefault();
      const last = hitTargets.length - 1;
      setFocusedIndex(last);
      hitRefs.current[last]?.focus();
    }
  }

  const firstXText = sortedXNums.length > 0 ? formatX(uniqueXMap.get(sortedXNums[0])!) : "—";
  const lastXText =
    sortedXNums.length > 0 ? formatX(uniqueXMap.get(sortedXNums[sortedXNums.length - 1])!) : "—";

  const seriesSummaries = parsedSeries.map((s) => {
    const vals = s.points.map((p) => p.y);
    if (vals.length === 0) return `${s.label} (${message("chart.noData")})`;
    return message("areaChart.series", {
      series: s.label,
      first: formatY(vals[0]),
      last: formatY(vals[vals.length - 1]),
      min: formatY(min(vals) ?? 0),
      max: formatY(max(vals) ?? 0),
    });
  });

  const summary = isDataEmpty
    ? label
    : message("areaChart.summary", {
        label,
        mode: message(stacked ? "areaChart.stacked" : "areaChart.overlapping"),
        seriesCount: parsedSeries.length,
        pointCount: sortedXNums.length,
        first: firstXText,
        last: lastXText,
        series: seriesSummaries.join("; "),
      });

  const dataTable: ChartDataTable | undefined =
    showDataToggle && !isDataEmpty
      ? {
          caption: message("chart.data", { label }),
          headers: [
            xLabel,
            ...parsedSeries.map((s) => s.label),
            ...(stacked && parsedSeries.length > 1 ? [message("areaChart.total")] : []),
          ],
          rows: sortedXNums.map((xNum) => {
            const xRaw = uniqueXMap.get(xNum)!;
            const vals = parsedSeries.map((_, sIdx) => valueMaps[sIdx].get(xNum));
            const total = vals.reduce<number>((sum, v) => sum + (v ?? 0), 0);
            return [
              formatX(xRaw),
              ...vals.map((v) => (v !== undefined ? formatY(v) : message("chart.noData"))),
              ...(stacked && parsedSeries.length > 1 ? [formatY(total)] : []),
            ];
          }),
        }
      : undefined;

  const legend =
    shouldShowLegend && !isDataEmpty ? (
      <ChartLegend
        symbol="marker"
        items={parsedSeries.map((s, idx) => ({
          id: s.id,
          label: s.label,
          color: s.color,
          seriesIndex: idx,
        }))}
      />
    ) : undefined;

  const tooltipItems =
    active !== null
      ? [
          ...parsedSeries.map((s, sIdx) => {
            const val = valueMaps[sIdx].get(active.xNum);
            return {
              label: s.label,
              value: val !== undefined ? formatY(val) : message("chart.noData"),
              color: s.color,
              seriesIndex: sIdx,
            };
          }),
          ...(stacked && parsedSeries.length > 1
            ? [
                {
                  label: message("areaChart.total"),
                  value: formatY(
                    parsedSeries.reduce((sum, _, sIdx) => sum + (valueMaps[sIdx].get(active.xNum) ?? 0), 0),
                  ),
                  color: "var(--kalaa-text)",
                  seriesIndex: 0,
                },
              ]
            : []),
        ]
      : [];

  return (
    <ChartFrame
      title={resolvedTitle}
      description={description}
      titleLevel={titleLevel}
      legend={legend}
      actions={actions}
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
      className={cx("kl-d3-area-chart", className)}
    >
      <div ref={containerRef} className="kl-chart__stage kl-d3__stage">
        <p className="kl-chart__sr-only">{summary}</p>
        <span id={instructionsId} className="kl-chart__sr-only">
          {message("areaChart.instructions")}
        </span>
        <svg
          role="img"
          aria-label={summary}
          width={width}
          height={height}
          viewBox={`0 0 ${width} ${height}`}
          className="kl-chart__svg kl-d3__svg"
        >
          {showGrid &&
            yTicks.map((tick, idx) => {
              const yCoord = yScale(tick);
              return (
                <g key={tick}>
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

          {xTicks.map((tick, idx) => {
            const xVal = tick as AreaChartXValue;
            const xCoord = xPos(xVal, toNumericX(xVal));
            return (
              <text
                key={`${toNumericX(xVal)}-${idx}`}
                x={xCoord}
                y={pad.top + plotH + 20}
                textAnchor="middle"
                className="kl-chart__axis-label"
              >
                {formatX(xVal)}
              </text>
            );
          })}

          {parsedSeries.map((s, sIdx) => {
            const pts = seriesPoints[sIdx] ?? [];
            const areaPath = areaGen(pts) ?? undefined;
            const linePath = lineGen(pts) ?? undefined;
            const dash = CHART_DASH_ARRAYS[sIdx % CHART_DASH_ARRAYS.length];
            return (
              <g key={s.id}>
                {areaPath && (
                  <path
                    d={areaPath}
                    fill={s.color}
                    fillOpacity={stacked ? 0.24 : 0.14}
                    className="kl-d3-area__fill"
                  />
                )}
                {linePath && (
                  <path d={linePath} stroke={s.color} strokeDasharray={dash} className="kl-d3-area__line" />
                )}
                {shouldShowPoints &&
                  pts.map((pt) => (
                    <ChartMarker
                      key={pt.xNum}
                      seriesIndex={sIdx}
                      cx={xPos(pt.xRaw, pt.xNum)}
                      cy={yScale(pt.y1)}
                      size={3.5}
                      color={s.color}
                    />
                  ))}
              </g>
            );
          })}
        </svg>

        <div className="kl-chart__overlay" role="group" aria-label={message("chart.points", { label })}>
          {hitTargets.map((pt, idx) => {
            const xPct = (pt.x / width) * 100;
            const yPct = (pt.hitY / height) * 100;
            const isThisActive = active?.key === pt.key;
            const isThisPinned = pinnedKey === pt.key;
            const activate = () =>
              setActive({
                key: pt.key,
                xNum: pt.xNum,
                xRaw: pt.xRaw,
                xPct,
                yPct: (pt.y / height) * 100,
              });

            return (
              <button
                key={pt.key}
                ref={(el) => {
                  hitRefs.current[idx] = el;
                }}
                type="button"
                tabIndex={idx === activeFocusIndex ? 0 : -1}
                aria-pressed={isThisPinned}
                aria-describedby={isThisActive ? `${tooltipId} ${instructionsId}` : instructionsId}
                className="kl-chart__hit kl-chart__hit--point"
                aria-label={message("chart.point", {
                  category: formatX(pt.xRaw),
                  series: pt.seriesLabel,
                  value: formatY(pt.value),
                })}
                style={{ left: `${xPct}%`, top: `${yPct}%` }}
                onFocus={() => {
                  setFocusedIndex(idx);
                  if (pinnedKey !== null && pinnedKey !== pt.key) {
                    setPinnedKey(null);
                  }
                  activate();
                }}
                onBlur={() => {
                  if (pinnedKey !== pt.key) {
                    setActive(null);
                  }
                }}
                onMouseEnter={() => {
                  if (pinnedKey === null) {
                    activate();
                  }
                }}
                onMouseLeave={() => {
                  if (pinnedKey === null) {
                    setActive(null);
                  }
                }}
                onClick={() => {
                  setFocusedIndex(idx);
                  if (isThisActive && isThisPinned) {
                    setPinnedKey(null);
                    setActive(null);
                  } else {
                    setPinnedKey(pt.key);
                    activate();
                  }
                }}
                onKeyDown={(e) => handleKeyDown(e, idx)}
              />
            );
          })}
        </div>

        {active !== null && (
          <ChartTooltip
            id={tooltipId}
            floating
            x={active.xPct}
            y={active.yPct}
            label={formatX(active.xRaw)}
            items={tooltipItems}
          />
        )}
      </div>
    </ChartFrame>
  );
}
