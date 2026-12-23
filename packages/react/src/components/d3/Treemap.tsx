import {
  hierarchy,
  treemap as d3Treemap,
  treemapSquarify,
  type HierarchyRectangularNode,
} from "d3-hierarchy";
import { useId, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { useMessages } from "../../i18n/useMessage";
import { cx } from "../../util";
import { ChartFrame, type ChartDataTable } from "../charts/ChartFrame";
import { ChartLegend } from "../charts/ChartLegend";
import { ChartTooltip } from "../charts/ChartTooltip";
import { chartColor, formatChartNumber, useChartWidth } from "../charts/scales";
import { resolveAccessor, titleToLabel, truncateLabel, type Accessor, type D3ChartFrameProps } from "./utils";

export type TreemapNode<T = Record<string, unknown>> = T & {
  /** Optional stable identifier for zooming and keys. */
  id?: string;
  /** Display label for this node. */
  name?: string;
  /** Numeric leaf value (summed automatically for parent nodes). */
  value?: number;
  /** Child nodes for hierarchical groups. */
  children?: ReadonlyArray<TreemapNode<T>>;
};

export type TreemapProps<T = Record<string, unknown>> = D3ChartFrameProps & {
  /** Hierarchical root node to lay out with `d3-hierarchy` squarify. */
  data: TreemapNode<T> | null | undefined;
  /** Key or function extracting a stable node id (default `"id"`). */
  id?: Accessor<TreemapNode<T>, string>;
  /** Key or function extracting the node display label (default `"name"`). */
  name?: Accessor<TreemapNode<T>, string>;
  /** Key or function extracting the numeric leaf value (default `"value"`). */
  value?: Accessor<TreemapNode<T>, number>;
  /** Plot SVG height in px (default 320). */
  height?: number;
  /** Inner gap between tiles in px (default 2). */
  padding?: number;
  /** Shows the top-level category legend (default true). */
  showLegend?: boolean;
  /** Shows the "Show data" Kalaa Table toggle (default true). */
  showDataToggle?: boolean;
  /** Custom numeric value formatter. */
  formatValue?: (value: number) => string;
  /** Callback invoked when a tile is clicked or activated via Enter/Space. */
  onNodeClick?: (node: TreemapNode<T>) => void;
};

type IndexedNode<T> = {
  id: string;
  name: string;
  value: number;
  raw: TreemapNode<T>;
  topCategoryId: string;
  topCategoryIndex: number;
  children?: IndexedNode<T>[];
};

type TileDescriptor<T> = {
  id: string;
  name: string;
  groupName: string;
  value: number;
  percent: number;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  color: string;
  seriesIndex: number;
  raw: TreemapNode<T>;
  zoomTargetId: string | null;
  zoomTargetRaw: TreemapNode<T> | null;
};

function indexTree<T>(
  node: TreemapNode<T>,
  getId: (d: TreemapNode<T>, i: number) => string | undefined,
  getName: (d: TreemapNode<T>, i: number) => string | undefined,
  getValue: (d: TreemapNode<T>, i: number) => number | undefined,
  pathPrefix: string,
  index: number,
  depth: number,
  topCategoryId: string,
  topCategoryIndex: number,
): IndexedNode<T> {
  const rawName = getName(node, index);
  const rawId = getId(node, index);
  const fallbackName =
    rawName !== undefined && String(rawName) !== "" ? String(rawName) : `Node ${index + 1}`;
  const id =
    rawId !== undefined && String(rawId) !== "" ? String(rawId) : `${pathPrefix}/${fallbackName}-${index}`;
  const nextTopId = depth === 1 ? id : topCategoryId;
  const nextTopIdx = depth === 1 ? index : topCategoryIndex;
  const rawVal = getValue(node, index);
  const numVal = typeof rawVal === "number" && Number.isFinite(rawVal) ? Math.max(0, rawVal) : 0;
  const children =
    node.children && node.children.length > 0
      ? node.children.map((child, cIdx) =>
          indexTree(child, getId, getName, getValue, id, cIdx, depth + 1, nextTopId, nextTopIdx),
        )
      : undefined;

  return {
    id,
    name: fallbackName,
    value: children ? 0 : numVal,
    raw: node,
    topCategoryId: nextTopId || id,
    topCategoryIndex: nextTopIdx,
    children,
  };
}

function findPathById<T>(root: IndexedNode<T>, targetId: string): IndexedNode<T>[] | null {
  if (root.id === targetId) return [root];
  if (!root.children) return null;
  for (const child of root.children) {
    const sub = findPathById(child, targetId);
    if (sub) return [root, ...sub];
  }
  return null;
}

/**
 * Responsive D3 squarified treemap for hierarchical data with click-to-zoom,
 * breadcrumb navigation back up the tree, smart label fitting, keyboard navigation and a Kalaa data table.
 */
export function Treemap<T = Record<string, unknown>>({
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
  id,
  name,
  value,
  height = 320,
  padding = 2,
  showLegend = true,
  showDataToggle = true,
  formatValue = formatChartNumber,
  onNodeClick,
  className,
}: TreemapProps<T>) {
  const message = useMessages();
  const { containerRef, width } = useChartWidth(560);
  const [zoomedId, setZoomedId] = useState<string | null>(null);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [pinnedId, setPinnedId] = useState<string | null>(null);
  const [focusedIndex, setFocusedIndex] = useState(0);
  const hitRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const uid = useId().replace(/:/g, "");
  const tooltipId = `${uid}-tooltip`;
  const instructionsId = `${uid}-instructions`;

  const defaultLabel = message("treemap.label");
  const label = explicitLabel ?? titleToLabel(title, defaultLabel);
  const resolvedTitle = title ?? label;

  const indexedRoot = useMemo(() => {
    if (!data) return null;
    const getId = resolveAccessor<TreemapNode<T>, string | undefined>(id, "id");
    const getName = resolveAccessor<TreemapNode<T>, string | undefined>(name, "name");
    const getValue = resolveAccessor<TreemapNode<T>, number | undefined>(value, "value");
    return indexTree(data, getId, getName, getValue, "root", 0, 0, "", 0);
  }, [data, id, name, value]);

  const breadcrumbNodes = useMemo(() => {
    if (!indexedRoot) return [];
    if (zoomedId) {
      const found = findPathById(indexedRoot, zoomedId);
      if (found && found.length > 0 && found[found.length - 1].children?.length) {
        return found;
      }
    }
    return [indexedRoot];
  }, [indexedRoot, zoomedId]);

  const currentRoot = breadcrumbNodes[breadcrumbNodes.length - 1] ?? null;

  const { tiles, groupBoxes, totalValue, legendItems } = useMemo(() => {
    if (!currentRoot || !indexedRoot) {
      return {
        tiles: [] as TileDescriptor<T>[],
        groupBoxes: [] as Array<{
          id: string;
          name: string;
          x0: number;
          y0: number;
          x1: number;
          y1: number;
        }>,
        totalValue: 0,
        legendItems: [] as Array<{
          id: string;
          label: string;
          value: string;
          color: string;
          seriesIndex: number;
        }>,
      };
    }

    const rootHierarchy = hierarchy(currentRoot)
      .sum((d) => (d.children && d.children.length > 0 ? 0 : d.value))
      .sort((a, b) => (b.value ?? 0) - (a.value ?? 0));

    const total = rootHierarchy.value ?? 0;
    if (total <= 0) {
      return { tiles: [], groupBoxes: [], totalValue: 0, legendItems: [] };
    }

    const hasNestedGroups = (rootHierarchy.children ?? []).some(
      (child) => child.children && child.children.length > 0,
    );

    const layout = d3Treemap<IndexedNode<T>>()
      .tile(treemapSquarify)
      .size([width, height])
      .paddingOuter(padding)
      .paddingInner(padding)
      .paddingTop(hasNestedGroups ? 22 : padding)
      .round(true);

    const laidOut = layout(rootHierarchy);

    const boxes: Array<{ id: string; name: string; x0: number; y0: number; x1: number; y1: number }> = [];
    if (hasNestedGroups && laidOut.children) {
      for (const grp of laidOut.children) {
        if (grp.children && grp.children.length > 0) {
          boxes.push({
            id: grp.data.id,
            name: grp.data.name,
            x0: grp.x0,
            y0: grp.y0,
            x1: grp.x1,
            y1: grp.y1,
          });
        }
      }
    }

    const leaves: HierarchyRectangularNode<IndexedNode<T>>[] = laidOut.leaves();
    const mappedTiles: TileDescriptor<T>[] = leaves
      .filter((leaf) => leaf.x1 - leaf.x0 > 0 && leaf.y1 - leaf.y0 > 0)
      .map((leaf) => {
        const val = leaf.value ?? 0;
        const pct = total > 0 ? Math.round((val / total) * 1000) / 10 : 0;
        // Find immediate child of currentRoot on the path to this leaf for zoom-in
        let immediateBranch: HierarchyRectangularNode<IndexedNode<T>> | null = leaf;
        while (immediateBranch && immediateBranch.depth > 1) {
          immediateBranch = immediateBranch.parent;
        }
        const canZoomBranch =
          immediateBranch !== null &&
          immediateBranch.depth === 1 &&
          Boolean(immediateBranch.children && immediateBranch.children.length > 0);

        const parentName = leaf.parent && leaf.parent !== laidOut ? leaf.parent.data.name : currentRoot.name;

        const seriesIdx = leaf.data.topCategoryIndex;
        return {
          id: leaf.data.id,
          name: leaf.data.name,
          groupName: parentName,
          value: val,
          percent: pct,
          x0: leaf.x0,
          y0: leaf.y0,
          x1: leaf.x1,
          y1: leaf.y1,
          color: chartColor(seriesIdx),
          seriesIndex: seriesIdx,
          raw: leaf.data.raw,
          zoomTargetId: canZoomBranch ? immediateBranch!.data.id : null,
          zoomTargetRaw: canZoomBranch ? immediateBranch!.data.raw : null,
        };
      });

    // Legend uses immediate children of the full root so colours stay consistent while zooming
    const fullRootHierarchy = hierarchy(indexedRoot).sum((d) =>
      d.children && d.children.length > 0 ? 0 : d.value,
    );
    const legendList = (fullRootHierarchy.children ?? []).map((child, idx) => ({
      id: child.data.id,
      label: child.data.name,
      value: formatValue(child.value ?? 0),
      color: chartColor(idx),
      seriesIndex: idx,
    }));

    return { tiles: mappedTiles, groupBoxes: boxes, totalValue: total, legendItems: legendList };
  }, [currentRoot, indexedRoot, width, height, padding, formatValue]);

  const isDataEmpty = tiles.length === 0 || totalValue <= 0;
  const isZoomed = breadcrumbNodes.length > 1;
  const activeTile = tiles.find((t) => t.id === activeId) ?? null;
  const activeFocusIndex = tiles.length > 0 ? Math.min(focusedIndex, tiles.length - 1) : 0;

  function zoomTo(targetId: string | null) {
    setZoomedId(targetId);
    setActiveId(null);
    setPinnedId(null);
    setFocusedIndex(0);
  }

  function zoomUpOneLevel() {
    if (breadcrumbNodes.length <= 1) return;
    const parentNode = breadcrumbNodes[breadcrumbNodes.length - 2];
    zoomTo(parentNode.id === indexedRoot?.id ? null : parentNode.id);
  }

  function activateTile(tile: TileDescriptor<T>) {
    if (tile.zoomTargetId && tile.zoomTargetRaw) {
      onNodeClick?.(tile.zoomTargetRaw);
      zoomTo(tile.zoomTargetId);
      return;
    }
    onNodeClick?.(tile.raw);
    if (pinnedId === tile.id) {
      setPinnedId(null);
      setActiveId(null);
    } else {
      setPinnedId(tile.id);
      setActiveId(tile.id);
    }
  }

  function handleTileKeyDown(
    event: KeyboardEvent<HTMLButtonElement>,
    index: number,
    tile: TileDescriptor<T>,
  ) {
    if (event.key === "Escape") {
      setPinnedId(null);
      setActiveId(null);
      return;
    }
    if (event.key === "Backspace" && isZoomed) {
      event.preventDefault();
      zoomUpOneLevel();
      return;
    }
    if (tiles.length === 0) return;
    if (event.key === "ArrowRight" || event.key === "ArrowDown") {
      event.preventDefault();
      const next = (index + 1) % tiles.length;
      setFocusedIndex(next);
      hitRefs.current[next]?.focus();
    } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
      event.preventDefault();
      const prev = (index - 1 + tiles.length) % tiles.length;
      setFocusedIndex(prev);
      hitRefs.current[prev]?.focus();
    } else if (event.key === "Home") {
      event.preventDefault();
      setFocusedIndex(0);
      hitRefs.current[0]?.focus();
    } else if (event.key === "End") {
      event.preventDefault();
      const last = tiles.length - 1;
      setFocusedIndex(last);
      hitRefs.current[last]?.focus();
    } else if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      activateTile(tile);
    }
  }

  const topSummary = tiles
    .slice(0, 4)
    .map((t) => `${t.name} ${formatValue(t.value)} (${t.percent}%)`)
    .join(", ");

  const summary =
    isDataEmpty || !currentRoot
      ? label
      : message("treemap.summary", {
          label,
          root: currentRoot.name,
          count: tiles.length,
          total: formatValue(totalValue),
          top: topSummary,
        });

  const dataTable: ChartDataTable | undefined =
    showDataToggle && !isDataEmpty
      ? {
          caption: message("chart.data", { label }),
          headers: [
            message("treemap.item"),
            message("treemap.group"),
            message("chart.value"),
            message("treemap.share"),
          ],
          rows: tiles.map((t) => [t.name, t.groupName, formatValue(t.value), `${t.percent}%`]),
        }
      : undefined;

  const legend =
    showLegend && !isDataEmpty && legendItems.length > 1 ? (
      <ChartLegend symbol="swatch" items={legendItems} />
    ) : undefined;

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
      className={cx("kl-d3-treemap", className)}
    >
      <div ref={containerRef} className="kl-d3-treemap__wrap">
        {breadcrumbNodes.length > 0 && (
          <div className="kl-d3-treemap__nav">
            <nav aria-label={message("treemap.breadcrumbs")}>
              <ol className="kl-d3-treemap__breadcrumbs">
                {breadcrumbNodes.map((crumb, idx) => {
                  const isCurrent = idx === breadcrumbNodes.length - 1;
                  return (
                    <li key={crumb.id} className="kl-d3-treemap__crumb-item">
                      {idx > 0 && (
                        <span aria-hidden="true" className="kl-d3-treemap__crumb-sep">
                          /
                        </span>
                      )}
                      {isCurrent ? (
                        <span className="kl-d3-treemap__crumb-current" aria-current="location">
                          {crumb.name}
                        </span>
                      ) : (
                        <button
                          type="button"
                          className="kl-d3-treemap__crumb-btn"
                          onClick={() => zoomTo(idx === 0 ? null : crumb.id)}
                        >
                          {crumb.name}
                        </button>
                      )}
                    </li>
                  );
                })}
              </ol>
            </nav>

            {isZoomed && (
              <button type="button" className="kl-d3__control-btn" onClick={zoomUpOneLevel}>
                {message("treemap.back")}
              </button>
            )}
          </div>
        )}

        <div className="kl-chart__stage kl-d3__stage">
          <p className="kl-chart__sr-only">{summary}</p>
          <span id={instructionsId} className="kl-chart__sr-only">
            {message("treemap.instructions")}
          </span>

          <svg
            role="img"
            aria-label={summary}
            width={width}
            height={height}
            viewBox={`0 0 ${width} ${height}`}
            className="kl-chart__svg kl-d3__svg"
          >
            <defs>
              {tiles.map((tile, idx) => (
                <clipPath key={tile.id} id={`${uid}-tile-${idx}`}>
                  <rect
                    x={tile.x0 + 2}
                    y={tile.y0 + 2}
                    width={Math.max(0, tile.x1 - tile.x0 - 4)}
                    height={Math.max(0, tile.y1 - tile.y0 - 4)}
                  />
                </clipPath>
              ))}
            </defs>

            {groupBoxes.map((box) => {
              const boxW = box.x1 - box.x0;
              const maxChars = Math.floor((boxW - 12) / 7);
              return (
                <g key={box.id}>
                  <rect
                    x={box.x0}
                    y={box.y0}
                    width={Math.max(0, boxW)}
                    height={Math.max(0, box.y1 - box.y0)}
                    className="kl-d3-treemap__group-box"
                  />
                  {maxChars >= 3 && (
                    <text x={box.x0 + 6} y={box.y0 + 15} className="kl-d3-treemap__group-label">
                      {truncateLabel(box.name, maxChars)}
                    </text>
                  )}
                </g>
              );
            })}

            {tiles.map((tile, idx) => {
              const tileW = tile.x1 - tile.x0;
              const tileH = tile.y1 - tile.y0;
              const isThisActive = activeTile?.id === tile.id;
              const canFitTitle = tileW >= 54 && tileH >= 26;
              const canFitValue = tileW >= 64 && tileH >= 44;
              const maxTitleChars = Math.floor((tileW - 14) / 7.2);
              const fittedTitle = canFitTitle ? truncateLabel(tile.name, maxTitleChars) : "";

              return (
                <g key={tile.id}>
                  <rect
                    x={tile.x0}
                    y={tile.y0}
                    width={tileW}
                    height={tileH}
                    fill={tile.color}
                    className={cx(
                      "kl-d3-treemap__tile-rect",
                      isThisActive && "kl-d3-treemap__tile-rect--active",
                    )}
                  />
                  {fittedTitle && (
                    <g clipPath={`url(#${uid}-tile-${idx})`}>
                      <text x={tile.x0 + 7} y={tile.y0 + 17} className="kl-d3-treemap__tile-label">
                        {fittedTitle}
                      </text>
                      {canFitValue && (
                        <text x={tile.x0 + 7} y={tile.y0 + 34} className="kl-d3-treemap__tile-value">
                          {formatValue(tile.value)}
                        </text>
                      )}
                    </g>
                  )}
                </g>
              );
            })}
          </svg>

          <div className="kl-chart__overlay" role="group" aria-label={message("treemap.tiles", { label })}>
            {tiles.map((tile, idx) => {
              const isThisActive = activeTile?.id === tile.id;
              const isThisPinned = pinnedId === tile.id;
              const ariaLabel = tile.zoomTargetId
                ? message("treemap.tileZoomable", {
                    name: `${tile.groupName} — ${tile.name}`,
                    value: formatValue(tile.value),
                    percent: tile.percent,
                  })
                : message("treemap.tile", {
                    name: tile.name,
                    value: formatValue(tile.value),
                    percent: tile.percent,
                  });

              return (
                <button
                  key={tile.id}
                  ref={(el) => {
                    hitRefs.current[idx] = el;
                  }}
                  type="button"
                  tabIndex={idx === activeFocusIndex ? 0 : -1}
                  aria-pressed={!tile.zoomTargetId ? isThisPinned : undefined}
                  aria-describedby={isThisActive ? `${tooltipId} ${instructionsId}` : instructionsId}
                  className="kl-d3-treemap__hit"
                  aria-label={ariaLabel}
                  style={{
                    left: `${(tile.x0 / width) * 100}%`,
                    top: `${(tile.y0 / height) * 100}%`,
                    width: `${((tile.x1 - tile.x0) / width) * 100}%`,
                    height: `${((tile.y1 - tile.y0) / height) * 100}%`,
                  }}
                  onFocus={() => {
                    setFocusedIndex(idx);
                    if (pinnedId !== null && pinnedId !== tile.id) {
                      setPinnedId(null);
                    }
                    setActiveId(tile.id);
                  }}
                  onBlur={() => {
                    if (pinnedId !== tile.id) {
                      setActiveId(null);
                    }
                  }}
                  onMouseEnter={() => {
                    if (pinnedId === null) {
                      setActiveId(tile.id);
                    }
                  }}
                  onMouseLeave={() => {
                    if (pinnedId === null) {
                      setActiveId(null);
                    }
                  }}
                  onClick={() => {
                    setFocusedIndex(idx);
                    activateTile(tile);
                  }}
                  onKeyDown={(e) => handleTileKeyDown(e, idx, tile)}
                />
              );
            })}
          </div>

          {activeTile !== null && (
            <ChartTooltip
              id={tooltipId}
              floating
              x={((activeTile.x0 + activeTile.x1) / 2 / width) * 100}
              y={(activeTile.y0 / height) * 100}
              label={activeTile.name}
              items={[
                {
                  label: message("treemap.group"),
                  value: activeTile.groupName,
                  color: activeTile.color,
                  seriesIndex: activeTile.seriesIndex,
                },
                {
                  label: message("chart.value"),
                  value: formatValue(activeTile.value),
                  color: activeTile.color,
                  seriesIndex: activeTile.seriesIndex,
                },
                {
                  label: message("treemap.share"),
                  value: `${activeTile.percent}%`,
                  color: activeTile.color,
                  seriesIndex: activeTile.seriesIndex,
                },
              ]}
            />
          )}
        </div>
      </div>
    </ChartFrame>
  );
}
