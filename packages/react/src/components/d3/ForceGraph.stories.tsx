import { ForceGraph, type ForceGraphLink, type ForceGraphNode, type ForceGraphProps } from "./ForceGraph";

const TOPOLOGY_NODES: ForceGraphNode[] = [
  { id: "gateway", label: "API Gateway", group: "Edge", value: 120 },
  { id: "auth", label: "Auth", group: "Edge", value: 85 },
  { id: "catalog", label: "Catalog", group: "Core", value: 110 },
  { id: "orders", label: "Orders", group: "Core", value: 95 },
  { id: "search", label: "Search", group: "Core", value: 80 },
  { id: "postgres", label: "Postgres", group: "Data", value: 130 },
  { id: "redis", label: "Redis", group: "Data", value: 75 },
  { id: "queue", label: "Event Bus", group: "Async", value: 90 },
  { id: "indexer", label: "Indexer", group: "Async", value: 65 },
  { id: "notifier", label: "Notifier", group: "Async", value: 55 },
];

const TOPOLOGY_LINKS: ForceGraphLink[] = [
  { source: "gateway", target: "auth", weight: 2 },
  { source: "gateway", target: "catalog", weight: 2 },
  { source: "gateway", target: "orders", weight: 2 },
  { source: "gateway", target: "search", weight: 1.5 },
  { source: "auth", target: "redis", weight: 1.5 },
  { source: "catalog", target: "postgres", weight: 2 },
  { source: "catalog", target: "queue", weight: 1.5 },
  { source: "orders", target: "postgres", weight: 2 },
  { source: "orders", target: "queue", weight: 1.5 },
  { source: "search", target: "redis", weight: 1 },
  { source: "queue", target: "indexer", weight: 1.5 },
  { source: "queue", target: "notifier", weight: 1 },
  { source: "indexer", target: "search", weight: 1.5 },
];

export default {
  title: "Charts/D3/ForceGraph",
  component: ForceGraph,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          'Responsive D3 force-directed network graph (`d3-force`, `d3-drag`, `d3-zoom`) wrapped in a Kalaa `ChartFrame`. Colours groups with Kalaa chart tokens and distinct markers, highlights neighbours on hover or focus, supports directed link arrows, dragging, Ctrl/Cmd+wheel pan/zoom, a Pause/Resume simulation control (hidden under `prefers-reduced-motion`), roving tabindex + arrow-key + Enter navigation, and a "Show data" Kalaa Table toggle.\n\n**Do:** enable `directed` when dependency direction matters and keep networks under ~40 nodes for legibility. **Don\'t:** omit group legends or rely on animation to convey state.\n\n**Usage**\n\n```tsx\nimport { ForceGraph } from "@kalaa/react/d3";\n\n<ForceGraph\n  title="Service dependency graph"\n  nodes={[{ id: "api", label: "API", group: "Core" }, { id: "db", label: "DB", group: "Data" }]}\n  links={[{ source: "api", target: "db" }]}\n  directed\n/>\n```',
      },
    },
  },
  args: {
    title: "Service dependency topology",
    description: "Use arrow keys or hover to highlight direct neighbours; drag nodes or Ctrl+wheel to zoom",
    nodes: TOPOLOGY_NODES,
    links: TOPOLOGY_LINKS,
    directed: true,
    draggable: true,
    zoomable: true,
    showLabels: true,
    showLegend: true,
    showDataToggle: true,
    height: 360,
    chargeStrength: -260,
    linkDistance: 86,
    loading: false,
    empty: false,
  },
  argTypes: {
    directed: { control: "boolean" },
    draggable: { control: "boolean" },
    zoomable: { control: "boolean" },
    showLabels: { control: "boolean" },
    showLegend: { control: "boolean" },
    showDataToggle: { control: "boolean" },
    height: { control: { type: "range", min: 220, max: 520, step: 20 } },
    chargeStrength: { control: { type: "range", min: -500, max: -80, step: 20 } },
    linkDistance: { control: { type: "range", min: 40, max: 160, step: 8 } },
    loading: { control: "boolean" },
    empty: { control: "boolean" },
    nodes: { control: false },
    links: { control: false },
  },
  render: (args: ForceGraphProps) => (
    <div style={{ maxInlineSize: "720px", padding: "16px" }}>
      <ForceGraph {...args} />
    </div>
  ),
};

export const DirectedDependencies = {
  args: { directed: true },
};

export const UndirectedCollaboration = {
  args: {
    title: "Cross-team collaboration network",
    description: "Undirected graph without arrowheads",
    directed: false,
    nodes: [
      { id: "design", label: "Design systems", group: "Product", value: 90 },
      { id: "frontend", label: "Frontend", group: "Engineering", value: 110 },
      { id: "backend", label: "Backend", group: "Engineering", value: 100 },
      { id: "data", label: "Data platform", group: "Data", value: 85 },
      { id: "a11y", label: "Accessibility", group: "Product", value: 75 },
      { id: "qa", label: "Release QA", group: "Operations", value: 70 },
    ],
    links: [
      { source: "design", target: "frontend", weight: 2 },
      { source: "design", target: "a11y", weight: 2 },
      { source: "frontend", target: "backend", weight: 2 },
      { source: "frontend", target: "a11y", weight: 1.5 },
      { source: "backend", target: "data", weight: 2 },
      { source: "frontend", target: "qa", weight: 1.5 },
      { source: "backend", target: "qa", weight: 1.5 },
    ],
  },
};
