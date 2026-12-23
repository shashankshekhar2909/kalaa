import { extent } from "d3-array";
import { drag } from "d3-drag";
import {
  forceCenter,
  forceCollide,
  forceLink,
  forceManyBody,
  forceSimulation,
  type Simulation,
  type SimulationLinkDatum,
  type SimulationNodeDatum,
} from "d3-force";
import { scaleSqrt } from "d3-scale";
import { select } from "d3-selection";
import { zoom, zoomIdentity, type ZoomBehavior, type ZoomTransform } from "d3-zoom";
import { useCallback, useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { useMessages } from "../../i18n/useMessage";
import { cx } from "../../util";
import { ChartFrame, type ChartDataTable } from "../charts/ChartFrame";
import { ChartLegend } from "../charts/ChartLegend";
import { ChartTooltip } from "../charts/ChartTooltip";
import { ChartMarker, chartColor, useChartWidth } from "../charts/scales";
import { useKalaaChartTheme } from "./theme";
import { d3ZoomFilter, resolveAccessor, titleToLabel, type Accessor, type D3ChartFrameProps } from "./utils";

export type ForceGraphNode = {
  id: string;
  label?: string;
  group?: string;
  value?: number;
};

export type ForceGraphLink = {
  source: string;
  target: string;
  weight?: number;
  label?: string;
};

export type ForceGraphProps<N = ForceGraphNode, L = ForceGraphLink> = D3ChartFrameProps & {
  /** Graph nodes. */
  nodes: ReadonlyArray<N>;
  /** Links connecting nodes by id. */
  links: ReadonlyArray<L>;
  /** Key or function extracting a unique string node id (default `"id"`). */
  id?: Accessor<N, string>;
  /** Key or function extracting a node display label (default `"label"`). */
  nodeLabel?: Accessor<N, string>;
  /** Key or function extracting a node group name for colour encoding (default `"group"`). */
  group?: Accessor<N, string>;
  /** Key or function extracting a numeric node weight for sizing (default `"value"`). */
  value?: Accessor<N, number>;
  /** Key or function extracting the link source node id (default `"source"`). */
  source?: Accessor<L, string>;
  /** Key or function extracting the link target node id (default `"target"`). */
  target?: Accessor<L, string>;
  /** Draws arrowheads on directed links (default false). */
  directed?: boolean;
  /** Enables dragging individual nodes with `d3-drag` (default true). */
  draggable?: boolean;
  /** Enables `d3-zoom` pan/zoom and zoom controls (default true). */
  zoomable?: boolean;
  /** Shows node labels next to each node (default true). */
  showLabels?: boolean;
  /** Shows the group legend (default true when groups are present). */
  showLegend?: boolean;
  /** Shows the "Show data" Kalaa Table toggle (default true). */
  showDataToggle?: boolean;
  /** Plot SVG height in px (default 360). */
  height?: number;
  /** Repulsion force strength (default -240). */
  chargeStrength?: number;
  /** Target link distance in px (default 84). */
  linkDistance?: number;
  /** Callback invoked when a node is clicked or activated with Enter/Space. */
  onNodeClick?: (node: N) => void;
};

type SimNode<N> = SimulationNodeDatum & {
  id: string;
  label: string;
  group: string;
  groupIndex: number;
  color: string;
  radius: number;
  raw: N;
  x: number;
  y: number;
};

type SimLink<N> = SimulationLinkDatum<SimNode<N>> & {
  id: string;
  sourceId: string;
  targetId: string;
  weight: number;
};

type NodeCoord = { x: number; y: number };

const INITIAL_SETTLE_TICKS = 180;

/**
 * Responsive D3 force-directed network graph with group colours + markers, node dragging,
 * pan/zoom with reset, neighbour highlighting on hover/focus, optional directed arrowheads,
 * deterministic reduced-motion settled layout, Tab + Enter keyboard navigation and a Kalaa data table.
 */
export function ForceGraph<N = ForceGraphNode, L = ForceGraphLink>({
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
  nodes,
  links,
  id,
  nodeLabel,
  group,
  value,
  source,
  target,
  directed = false,
  draggable = true,
  zoomable = true,
  showLabels = true,
  showLegend,
  showDataToggle = true,
  height = 360,
  chargeStrength = -240,
  linkDistance = 84,
  onNodeClick,
  className,
}: ForceGraphProps<N, L>) {
  const message = useMessages();
  const { containerRef, width } = useChartWidth(560);
  const theme = useKalaaChartTheme(containerRef);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const zoomBehaviorRef = useRef<ZoomBehavior<SVGSVGElement, unknown> | null>(null);
  const simRef = useRef<Simulation<SimNode<N>, SimLink<N>> | null>(null);
  const simNodesRef = useRef<SimNode<N>[]>([]);
  const nodeGroupRefs = useRef<Map<string, SVGGElement>>(new Map());
  const linkRefs = useRef<Map<string, SVGLineElement>>(new Map());
  const positionsRef = useRef<Map<string, NodeCoord>>(new Map());
  const rafIdRef = useRef<number | null>(null);
  const wasDraggedRef = useRef(false);

  const [transform, setTransform] = useState<ZoomTransform>(() => zoomIdentity);
  const [isPaused, setIsPaused] = useState(false);
  const [focusedIndex, setFocusedIndex] = useState(0);
  const [activeNodeId, setActiveNodeId] = useState<string | null>(null);
  const [pinnedNodeId, setPinnedNodeId] = useState<string | null>(null);
  const [statusAnnouncement, setStatusAnnouncement] = useState("");
  const isPausedRef = useRef(isPaused);
  isPausedRef.current = isPaused;
  const reducedMotionRef = useRef(theme.reducedMotion);
  reducedMotionRef.current = theme.reducedMotion;
  const uid = useId().replace(/:/g, "");
  const tooltipId = `${uid}-tooltip`;
  const instructionsId = `${uid}-instructions`;
  const arrowId = `${uid}-arrow`;
  const arrowActiveId = `${uid}-arrow-active`;

  const defaultLabel = message("forceGraph.label");
  const label = explicitLabel ?? titleToLabel(title, defaultLabel);
  const resolvedTitle = title ?? label;

  const graphModel = useMemo(() => {
    const getId = resolveAccessor<N, string>(id, "id");
    const getLabel = resolveAccessor<N, string | undefined>(nodeLabel, "label");
    const getGroup = resolveAccessor<N, string | undefined>(group, "group");
    const getValue = resolveAccessor<N, number | undefined>(value, "value");
    const getSource = resolveAccessor<L, string>(source, "source");
    const getTarget = resolveAccessor<L, string>(target, "target");

    const groupIndexMap = new Map<string, number>();
    const groupNames: string[] = [];
    const rawValues: number[] = [];

    nodes.forEach((n, idx) => {
      const v = getValue(n, idx);
      if (typeof v === "number" && Number.isFinite(v)) {
        rawValues.push(Math.max(0, v));
      }
    });

    const [vMin, vMax] = extent(rawValues);
    const radiusScale =
      rawValues.length > 0 && vMax !== undefined && vMax > (vMin ?? 0)
        ? scaleSqrt()
            .domain([vMin ?? 0, vMax])
            .range([8, 16])
        : null;

    const parsedNodes: SimNode<N>[] = nodes.map((n, idx) => {
      const nodeId = String(getId(n, idx));
      const rawLbl = getLabel(n, idx);
      const displayLabel = rawLbl !== undefined && String(rawLbl) !== "" ? String(rawLbl) : nodeId;
      const rawGrp = getGroup(n, idx);
      const groupName = rawGrp !== undefined && String(rawGrp) !== "" ? String(rawGrp) : "";
      let gIdx = 0;
      if (groupName) {
        const existing = groupIndexMap.get(groupName);
        if (existing === undefined) {
          gIdx = groupNames.length;
          groupIndexMap.set(groupName, gIdx);
          groupNames.push(groupName);
        } else {
          gIdx = existing;
        }
      }
      const rawVal = getValue(n, idx);
      const radius =
        radiusScale && typeof rawVal === "number" && Number.isFinite(rawVal)
          ? radiusScale(Math.max(0, rawVal))
          : 10;

      // Deterministic golden-angle seed around the canvas centre
      const angle = idx * 2.399963229728653;
      const seedR = 14 * Math.sqrt(idx + 1);
      return {
        id: nodeId,
        label: displayLabel,
        group: groupName,
        groupIndex: gIdx,
        color: chartColor(gIdx),
        radius,
        raw: n,
        x: width / 2 + Math.cos(angle) * seedR,
        y: height / 2 + Math.sin(angle) * seedR,
      };
    });

    const nodeById = new Map(parsedNodes.map((n) => [n.id, n]));
    const parsedLinks: SimLink<N>[] = [];
    const adjacency = new Map<string, Set<string>>();
    for (const n of parsedNodes) {
      adjacency.set(n.id, new Set());
    }

    links.forEach((l, idx) => {
      const sId = String(getSource(l, idx));
      const tId = String(getTarget(l, idx));
      if (!nodeById.has(sId) || !nodeById.has(tId)) return;
      const weightRaw = (l as { weight?: unknown }).weight;
      const weight = typeof weightRaw === "number" && Number.isFinite(weightRaw) ? Math.max(1, weightRaw) : 1;
      parsedLinks.push({
        id: `${sId}->${tId}-${idx}`,
        source: sId,
        target: tId,
        sourceId: sId,
        targetId: tId,
        weight,
      });
      adjacency.get(sId)?.add(tId);
      adjacency.get(tId)?.add(sId);
    });

    // Compute deterministic pre-settled initial layout synchronously
    const simNodes = parsedNodes.map((n) => ({ ...n }));
    const simLinks = parsedLinks.map((l) => ({ ...l }));

    const sim = forceSimulation<SimNode<N>>(simNodes)
      .force(
        "link",
        forceLink<SimNode<N>, SimLink<N>>(simLinks)
          .id((d) => d.id)
          .distance(linkDistance),
      )
      .force("charge", forceManyBody().strength(chargeStrength))
      .force("center", forceCenter(width / 2, height / 2))
      .force(
        "collide",
        forceCollide<SimNode<N>>().radius((d) => d.radius + 14),
      )
      .stop();

    for (let i = 0; i < INITIAL_SETTLE_TICKS; i++) {
      sim.tick();
    }

    // Clamp settled positions cleanly inside the viewport padding
    const padX = 48;
    const padY = 34;
    const settled = new Map<string, NodeCoord>();
    for (const sn of simNodes) {
      sn.x = Math.max(padX, Math.min(width - padX, sn.x));
      sn.y = Math.max(padY, Math.min(height - padY, sn.y));
      settled.set(sn.id, { x: sn.x, y: sn.y });
    }

    const nodeIndexMap = new Map(parsedNodes.map((n, idx) => [n.id, idx]));

    return {
      nodes: parsedNodes,
      simNodes,
      simLinks,
      links: parsedLinks,
      nodeById,
      nodeIndexMap,
      groupNames,
      adjacency,
      settledPositions: settled,
    };
  }, [
    nodes,
    links,
    id,
    nodeLabel,
    group,
    value,
    source,
    target,
    width,
    height,
    chargeStrength,
    linkDistance,
  ]);

  const isDataEmpty = graphModel.nodes.length === 0;

  // Keep positionsRef populated synchronously with deterministic settled positions when graphModel changes
  const lastGraphModelRef = useRef<typeof graphModel | null>(null);
  if (lastGraphModelRef.current !== graphModel) {
    lastGraphModelRef.current = graphModel;
    positionsRef.current = new Map(graphModel.settledPositions);
  }

  const cancelScheduledFrame = useCallback(() => {
    if (
      rafIdRef.current !== null &&
      typeof window !== "undefined" &&
      typeof window.cancelAnimationFrame === "function"
    ) {
      window.cancelAnimationFrame(rafIdRef.current);
      rafIdRef.current = null;
    }
  }, []);

  const syncDomPositions = useCallback(() => {
    const posMap = positionsRef.current;
    for (const node of graphModel.nodes) {
      const el = nodeGroupRefs.current.get(node.id);
      const coord = posMap.get(node.id);
      if (el && coord) {
        el.setAttribute("transform", `translate(${coord.x},${coord.y})`);
      }
    }
    for (const link of graphModel.links) {
      const lineEl = linkRefs.current.get(link.id);
      const srcPos = posMap.get(link.sourceId);
      const tgtPos = posMap.get(link.targetId);
      if (!lineEl || !srcPos || !tgtPos) continue;
      let x2 = tgtPos.x;
      let y2 = tgtPos.y;
      if (directed) {
        const tgtNode = graphModel.nodeById.get(link.targetId);
        if (tgtNode) {
          const dx = tgtPos.x - srcPos.x;
          const dy = tgtPos.y - srcPos.y;
          const dist = Math.hypot(dx, dy);
          const offset = tgtNode.radius + 4;
          if (dist > offset) {
            x2 = tgtPos.x - (dx / dist) * offset;
            y2 = tgtPos.y - (dy / dist) * offset;
          }
        }
      }
      lineEl.setAttribute("x1", String(srcPos.x));
      lineEl.setAttribute("y1", String(srcPos.y));
      lineEl.setAttribute("x2", String(x2));
      lineEl.setAttribute("y2", String(y2));
    }
  }, [graphModel, directed]);

  // Keep live simulation stopped under reducedMotion or pause; render tick updates via refs + rAF
  useEffect(() => {
    if (isDataEmpty) {
      simRef.current?.stop();
      simRef.current = null;
      simNodesRef.current = [];
      cancelScheduledFrame();
      return;
    }

    const simNodes = graphModel.simNodes.map((n) => ({ ...n }));
    const simLinks = graphModel.simLinks.map((l) => ({ ...l }));
    simNodesRef.current = simNodes;
    positionsRef.current = new Map(graphModel.settledPositions);
    syncDomPositions();

    const sim = forceSimulation<SimNode<N>>(simNodes)
      .force(
        "link",
        forceLink<SimNode<N>, SimLink<N>>(simLinks)
          .id((d) => d.id)
          .distance(linkDistance),
      )
      .force("charge", forceManyBody().strength(chargeStrength))
      .force("center", forceCenter(width / 2, height / 2))
      .force(
        "collide",
        forceCollide<SimNode<N>>().radius((d) => d.radius + 14),
      )
      .stop();

    sim.on("tick", () => {
      const posMap = positionsRef.current;
      for (const sn of simNodes) {
        posMap.set(sn.id, { x: sn.x, y: sn.y });
      }
      if (reducedMotionRef.current || isPausedRef.current) return;
      if (
        rafIdRef.current === null &&
        typeof window !== "undefined" &&
        typeof window.requestAnimationFrame === "function"
      ) {
        rafIdRef.current = window.requestAnimationFrame(() => {
          rafIdRef.current = null;
          syncDomPositions();
        });
      }
    });

    simRef.current = sim;

    return () => {
      sim.stop();
      simRef.current = null;
      cancelScheduledFrame();
    };
  }, [
    graphModel,
    isDataEmpty,
    width,
    height,
    chargeStrength,
    linkDistance,
    syncDomPositions,
    cancelScheduledFrame,
  ]);

  // Stop any running simulation and pending frames immediately if reducedMotion or pause activates
  useEffect(() => {
    if (theme.reducedMotion || isPaused) {
      simRef.current?.stop();
      cancelScheduledFrame();
    }
  }, [theme.reducedMotion, isPaused, cancelScheduledFrame]);

  // Attach d3-zoom to the SVG (wheel zooms only with Ctrl/Cmd so plain wheel scrolls the page)
  useEffect(() => {
    const svgEl = svgRef.current;
    if (!svgEl || !zoomable || isDataEmpty) {
      zoomBehaviorRef.current = null;
      return;
    }

    const behavior = zoom<SVGSVGElement, unknown>()
      .filter(d3ZoomFilter)
      .scaleExtent([0.4, 4])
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
  }, [zoomable, isDataEmpty]);

  // Attach d3-drag to each rendered node group
  useEffect(() => {
    if (!draggable || isDataEmpty) return;

    const cleanups: Array<() => void> = [];
    for (const node of graphModel.nodes) {
      const el = nodeGroupRefs.current.get(node.id);
      if (!el) continue;

      const dragBehavior = drag<SVGGElement, unknown>()
        .on("start", (event) => {
          wasDraggedRef.current = false;
          const simNode = simNodesRef.current.find((sn) => sn.id === node.id);
          if (!simNode) return;
          simNode.fx = simNode.x;
          simNode.fy = simNode.y;
          if (!reducedMotionRef.current && !isPausedRef.current && !event.active) {
            simRef.current?.alphaTarget(0.3).restart();
          }
        })
        .on("drag", (event) => {
          wasDraggedRef.current = true;
          const simNode = simNodesRef.current.find((sn) => sn.id === node.id);
          if (!simNode) return;
          simNode.fx = event.x;
          simNode.fy = event.y;
          simNode.x = event.x;
          simNode.y = event.y;
          positionsRef.current.set(node.id, { x: event.x, y: event.y });
          if (reducedMotionRef.current || isPausedRef.current) {
            syncDomPositions();
          }
        })
        .on("end", (event) => {
          const simNode = simNodesRef.current.find((sn) => sn.id === node.id);
          if (!simNode) return;
          simNode.fx = null;
          simNode.fy = null;
          if (!reducedMotionRef.current && !isPausedRef.current && !event.active) {
            simRef.current?.alphaTarget(0);
          }
        });

      const nodeSel = select(el);
      nodeSel.call(dragBehavior);
      cleanups.push(() => {
        nodeSel.on(".drag", null);
      });
    }

    return () => {
      for (const cleanup of cleanups) cleanup();
    };
  }, [draggable, isDataEmpty, graphModel.nodes, syncDomPositions]);

  const applyZoomFactor = useCallback(
    (factor: number) => {
      const svgEl = svgRef.current;
      const behavior = zoomBehaviorRef.current;
      if (!svgEl || !behavior) return;
      const nextK = Math.max(0.4, Math.min(4, transform.k * factor));
      select(svgEl).call(behavior.scaleBy, factor);
      setStatusAnnouncement(message("scatterChart.zoomLevel", { percent: Math.round(nextK * 100) }));
    },
    [message, transform.k],
  );

  const resetZoom = useCallback(() => {
    const svgEl = svgRef.current;
    const behavior = zoomBehaviorRef.current;
    if (svgEl && behavior) {
      select(svgEl).call(behavior.transform, zoomIdentity);
    } else {
      setTransform(zoomIdentity);
    }
    setStatusAnnouncement(message("scatterChart.zoomLevel", { percent: 100 }));
  }, [message]);

  const togglePause = useCallback(() => {
    if (reducedMotionRef.current) return;
    setIsPaused((prev) => {
      const next = !prev;
      isPausedRef.current = next;
      if (next) {
        simRef.current?.stop();
        cancelScheduledFrame();
        setStatusAnnouncement(message("forceGraph.paused"));
      } else {
        simRef.current?.alpha(0.3).restart();
        setStatusAnnouncement(message("forceGraph.resumed"));
      }
      return next;
    });
  }, [cancelScheduledFrame, message]);

  const activeNeighbours = useMemo(() => {
    if (!activeNodeId) return null;
    const set = new Set<string>([activeNodeId]);
    const neighbours = graphModel.adjacency.get(activeNodeId);
    if (neighbours) {
      for (const nId of neighbours) set.add(nId);
    }
    return set;
  }, [activeNodeId, graphModel.adjacency]);

  const activeNode = activeNodeId ? (graphModel.nodeById.get(activeNodeId) ?? null) : null;
  const activeCoord = activeNodeId
    ? (positionsRef.current.get(activeNodeId) ?? graphModel.settledPositions.get(activeNodeId) ?? null)
    : null;

  const isZoomed = transform.k !== 1 || transform.x !== 0 || transform.y !== 0;
  const activeFocusIndex =
    graphModel.nodes.length > 0 ? Math.min(focusedIndex, graphModel.nodes.length - 1) : 0;

  function focusNodeAtIndex(nextIdx: number) {
    const targetNode = graphModel.nodes[nextIdx];
    if (!targetNode) return;
    setFocusedIndex(nextIdx);
    nodeGroupRefs.current.get(targetNode.id)?.focus();
  }

  function handleNodeKeyDown(event: KeyboardEvent<SVGGElement>, index: number, node: SimNode<N>) {
    if (event.key === "Escape") {
      setPinnedNodeId(null);
      setActiveNodeId(null);
      return;
    }
    if (zoomable && (event.key === "+" || event.key === "=")) {
      event.preventDefault();
      applyZoomFactor(1.25);
      return;
    }
    if (zoomable && (event.key === "-" || event.key === "_")) {
      event.preventDefault();
      applyZoomFactor(0.8);
      return;
    }
    if (zoomable && event.key === "0") {
      event.preventDefault();
      resetZoom();
      return;
    }
    const total = graphModel.nodes.length;
    if (total > 0) {
      if (event.key === "ArrowRight") {
        event.preventDefault();
        const neighbourIndices = Array.from(graphModel.adjacency.get(node.id) ?? [])
          .map((nid) => graphModel.nodeIndexMap.get(nid))
          .filter((i): i is number => i !== undefined)
          .sort((a, b) => a - b);
        const nextNeighbour = neighbourIndices.find((i) => i > index);
        focusNodeAtIndex(nextNeighbour !== undefined ? nextNeighbour : (index + 1) % total);
        return;
      }
      if (event.key === "ArrowLeft") {
        event.preventDefault();
        const neighbourIndices = Array.from(graphModel.adjacency.get(node.id) ?? [])
          .map((nid) => graphModel.nodeIndexMap.get(nid))
          .filter((i): i is number => i !== undefined)
          .sort((a, b) => a - b);
        const prevNeighbour = [...neighbourIndices].reverse().find((i) => i < index);
        focusNodeAtIndex(prevNeighbour !== undefined ? prevNeighbour : (index - 1 + total) % total);
        return;
      }
      if (event.key === "ArrowDown") {
        event.preventDefault();
        focusNodeAtIndex((index + 1) % total);
        return;
      }
      if (event.key === "ArrowUp") {
        event.preventDefault();
        focusNodeAtIndex((index - 1 + total) % total);
        return;
      }
      if (event.key === "Home") {
        event.preventDefault();
        focusNodeAtIndex(0);
        return;
      }
      if (event.key === "End") {
        event.preventDefault();
        focusNodeAtIndex(total - 1);
        return;
      }
    }
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      onNodeClick?.(node.raw);
      if (pinnedNodeId === node.id) {
        setPinnedNodeId(null);
      } else {
        setPinnedNodeId(node.id);
        setActiveNodeId(node.id);
      }
    }
  }

  const summary = isDataEmpty
    ? label
    : message("forceGraph.summary", {
        label,
        nodeCount: graphModel.nodes.length,
        linkCount: graphModel.links.length,
        groupCount: Math.max(1, graphModel.groupNames.length),
      });

  const dataTable: ChartDataTable | undefined =
    showDataToggle && !isDataEmpty
      ? {
          caption: message("chart.data", { label }),
          headers: [
            message("forceGraph.nodeColumn"),
            ...(graphModel.groupNames.length > 0 ? [message("forceGraph.groupColumn")] : []),
            message("forceGraph.connections"),
            message("forceGraph.connectedTo"),
          ],
          rows: graphModel.nodes.map((n) => {
            const neighbours = Array.from(graphModel.adjacency.get(n.id) ?? []).map(
              (nid) => graphModel.nodeById.get(nid)?.label ?? nid,
            );
            return [
              n.label,
              ...(graphModel.groupNames.length > 0 ? [n.group || "—"] : []),
              String(neighbours.length),
              neighbours.length > 0 ? neighbours.join(", ") : message("forceGraph.none"),
            ];
          }),
        }
      : undefined;

  const shouldShowLegend = showLegend ?? graphModel.groupNames.length > 1;
  const legend =
    shouldShowLegend && !isDataEmpty && graphModel.groupNames.length > 0 ? (
      <ChartLegend
        symbol="marker"
        items={graphModel.groupNames.map((gName, idx) => ({
          id: gName,
          label: gName,
          color: chartColor(idx),
          seriesIndex: idx,
        }))}
      />
    ) : undefined;

  const graphControls =
    !isDataEmpty && (zoomable || !theme.reducedMotion) ? (
      <div className="kl-d3__controls">
        {!theme.reducedMotion && (
          <button type="button" className="kl-d3__control-btn" aria-pressed={isPaused} onClick={togglePause}>
            {isPaused ? message("forceGraph.resume") : message("forceGraph.pause")}
          </button>
        )}
        {zoomable && (
          <>
            <button
              type="button"
              className="kl-d3__control-btn"
              aria-label={message("scatterChart.zoomIn")}
              onClick={() => applyZoomFactor(1.35)}
              disabled={transform.k >= 4}
            >
              +
            </button>
            <button
              type="button"
              className="kl-d3__control-btn"
              aria-label={message("scatterChart.zoomOut")}
              onClick={() => applyZoomFactor(1 / 1.35)}
              disabled={transform.k <= 0.4}
            >
              −
            </button>
            <button type="button" className="kl-d3__control-btn" onClick={resetZoom} disabled={!isZoomed}>
              {message("scatterChart.resetZoom")}
            </button>
          </>
        )}
      </div>
    ) : null;

  const activeNeighbourLabels = activeNode
    ? Array.from(graphModel.adjacency.get(activeNode.id) ?? []).map(
        (nid) => graphModel.nodeById.get(nid)?.label ?? nid,
      )
    : [];

  return (
    <ChartFrame
      title={resolvedTitle}
      description={description}
      titleLevel={titleLevel}
      legend={legend}
      actions={
        graphControls || actions ? (
          <>
            {graphControls}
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
      className={cx("kl-d3-force-graph", className)}
    >
      <div ref={containerRef} className="kl-chart__stage kl-d3__stage">
        <p className="kl-chart__sr-only">{summary}</p>
        <span id={instructionsId} className="kl-chart__sr-only">
          {message("forceGraph.instructions")}
        </span>
        <span className="kl-chart__sr-only" aria-live="polite">
          {statusAnnouncement}
        </span>

        <svg
          ref={svgRef}
          role="group"
          aria-label={summary}
          width={width}
          height={height}
          viewBox={`0 0 ${width} ${height}`}
          className={cx("kl-chart__svg kl-d3__svg", zoomable && "kl-d3__svg--zoomable")}
        >
          {directed && (
            <defs>
              <marker
                id={arrowId}
                viewBox="0 -5 10 10"
                refX={9}
                refY={0}
                markerWidth={6}
                markerHeight={6}
                orient="auto"
              >
                <path d="M0,-4L10,0L0,4Z" className="kl-d3-force__arrow" />
              </marker>
              <marker
                id={arrowActiveId}
                viewBox="0 -5 10 10"
                refX={9}
                refY={0}
                markerWidth={6}
                markerHeight={6}
                orient="auto"
              >
                <path d="M0,-4L10,0L0,4Z" className="kl-d3-force__arrow--highlighted" />
              </marker>
            </defs>
          )}

          <g transform={`translate(${transform.x},${transform.y}) scale(${transform.k})`}>
            <g aria-hidden="true">
              {graphModel.links.map((link) => {
                const srcPos =
                  positionsRef.current.get(link.sourceId) ?? graphModel.settledPositions.get(link.sourceId);
                const tgtPos =
                  positionsRef.current.get(link.targetId) ?? graphModel.settledPositions.get(link.targetId);
                const tgtNode = graphModel.nodeById.get(link.targetId);
                if (!srcPos || !tgtPos) return null;

                const isIncident =
                  activeNodeId !== null && (link.sourceId === activeNodeId || link.targetId === activeNodeId);
                const isDimmed = activeNodeId !== null && !isIncident;

                let x2 = tgtPos.x;
                let y2 = tgtPos.y;
                if (directed && tgtNode) {
                  const dx = tgtPos.x - srcPos.x;
                  const dy = tgtPos.y - srcPos.y;
                  const dist = Math.hypot(dx, dy);
                  const offset = tgtNode.radius + 4;
                  if (dist > offset) {
                    x2 = tgtPos.x - (dx / dist) * offset;
                    y2 = tgtPos.y - (dy / dist) * offset;
                  }
                }

                return (
                  <line
                    key={link.id}
                    ref={(el) => {
                      if (el) linkRefs.current.set(link.id, el);
                      else linkRefs.current.delete(link.id);
                    }}
                    x1={srcPos.x}
                    y1={srcPos.y}
                    x2={x2}
                    y2={y2}
                    strokeWidth={
                      isIncident ? Math.max(2, Math.min(4, link.weight + 0.5)) : Math.min(3, link.weight)
                    }
                    markerEnd={directed ? `url(#${isIncident ? arrowActiveId : arrowId})` : undefined}
                    className={cx(
                      "kl-d3-force__link",
                      isIncident && "kl-d3-force__link--highlighted",
                      isDimmed && "kl-d3-force__link--dimmed",
                    )}
                  />
                );
              })}
            </g>

            {graphModel.nodes.map((node, idx) => {
              const coord = positionsRef.current.get(node.id) ?? graphModel.settledPositions.get(node.id);
              if (!coord) return null;
              const isThisActive = activeNodeId === node.id;
              const isDimmed = activeNeighbours !== null && !activeNeighbours.has(node.id);
              const degree = graphModel.adjacency.get(node.id)?.size ?? 0;
              const ariaLabel = node.group
                ? message("forceGraph.node", {
                    name: node.label,
                    group: node.group,
                    connections: degree,
                  })
                : message("forceGraph.nodeNoGroup", {
                    name: node.label,
                    connections: degree,
                  });

              return (
                <g
                  key={node.id}
                  ref={(el) => {
                    if (el) nodeGroupRefs.current.set(node.id, el);
                    else nodeGroupRefs.current.delete(node.id);
                  }}
                  role="button"
                  tabIndex={idx === activeFocusIndex ? 0 : -1}
                  aria-label={ariaLabel}
                  aria-pressed={pinnedNodeId === node.id}
                  aria-describedby={isThisActive ? `${tooltipId} ${instructionsId}` : instructionsId}
                  transform={`translate(${coord.x},${coord.y})`}
                  className={cx("kl-d3-force__node", isDimmed && "kl-d3-force__node--dimmed")}
                  onMouseEnter={() => {
                    if (pinnedNodeId === null) {
                      setActiveNodeId(node.id);
                    }
                  }}
                  onMouseLeave={() => {
                    if (pinnedNodeId === null) {
                      setActiveNodeId(null);
                    }
                  }}
                  onFocus={() => {
                    setFocusedIndex(idx);
                    if (pinnedNodeId !== null && pinnedNodeId !== node.id) {
                      setPinnedNodeId(null);
                    }
                    setActiveNodeId(node.id);
                  }}
                  onBlur={() => {
                    if (pinnedNodeId !== node.id) {
                      setActiveNodeId(null);
                    }
                  }}
                  onClick={() => {
                    if (wasDraggedRef.current) {
                      wasDraggedRef.current = false;
                      return;
                    }
                    setFocusedIndex(idx);
                    onNodeClick?.(node.raw);
                    if (pinnedNodeId === node.id) {
                      setPinnedNodeId(null);
                      setActiveNodeId(null);
                    } else {
                      setPinnedNodeId(node.id);
                      setActiveNodeId(node.id);
                    }
                  }}
                  onKeyDown={(e) => handleNodeKeyDown(e, idx, node)}
                >
                  {isThisActive && <circle r={node.radius + 4} className="kl-d3-force__node-ring" />}
                  <circle r={Math.max(12, node.radius)} fill="transparent" />
                  <circle r={node.radius} fill={node.color} stroke="var(--kalaa-surface)" strokeWidth={2} />
                  <ChartMarker
                    seriesIndex={node.groupIndex}
                    cx={0}
                    cy={0}
                    size={Math.max(3, node.radius * 0.42)}
                    color={node.color}
                  />
                  {showLabels && (
                    <text
                      x={node.radius + 6}
                      y={0}
                      dominantBaseline="central"
                      className="kl-d3-force__node-label"
                    >
                      {node.label}
                    </text>
                  )}
                </g>
              );
            })}
          </g>
        </svg>

        {activeNode !== null && activeCoord !== null && (
          <ChartTooltip
            id={tooltipId}
            floating
            x={((activeCoord.x * transform.k + transform.x) / width) * 100}
            y={((activeCoord.y * transform.k + transform.y) / height) * 100}
            label={activeNode.label}
            items={[
              ...(activeNode.group
                ? [
                    {
                      label: message("forceGraph.groupColumn"),
                      value: activeNode.group,
                      color: activeNode.color,
                      seriesIndex: activeNode.groupIndex,
                    },
                  ]
                : []),
              {
                label: message("forceGraph.connections"),
                value: String(activeNeighbourLabels.length),
                color: activeNode.color,
                seriesIndex: activeNode.groupIndex,
              },
              {
                label: message("forceGraph.connectedTo"),
                value:
                  activeNeighbourLabels.length > 0
                    ? activeNeighbourLabels.slice(0, 4).join(", ") +
                      (activeNeighbourLabels.length > 4 ? "…" : "")
                    : message("forceGraph.none"),
                color: activeNode.color,
                seriesIndex: activeNode.groupIndex,
              },
            ]}
          />
        )}
      </div>
    </ChartFrame>
  );
}
