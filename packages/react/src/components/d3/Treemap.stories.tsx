import { Treemap, type TreemapNode, type TreemapProps } from "./Treemap";

const CLOUD_SPEND: TreemapNode = {
  id: "root",
  name: "Cloud spend",
  children: [
    {
      id: "compute",
      name: "Compute",
      children: [
        { id: "k8s-app", name: "App clusters", value: 4280 },
        { id: "workers", name: "Batch workers", value: 2150 },
        { id: "gpu", name: "Inference nodes", value: 1640 },
      ],
    },
    {
      id: "storage",
      name: "Storage & DB",
      children: [
        { id: "postgres", name: "PostgreSQL", value: 2620 },
        { id: "object", name: "Object store", value: 1180 },
        { id: "backups", name: "Snapshots", value: 540 },
      ],
    },
    {
      id: "network",
      name: "Networking",
      children: [
        { id: "cdn", name: "CDN egress", value: 1420 },
        { id: "lb", name: "Load balancers", value: 680 },
      ],
    },
    {
      id: "observability",
      name: "Observability",
      children: [
        { id: "logs", name: "Log archive", value: 910 },
        { id: "metrics", name: "Metrics TSDB", value: 620 },
        { id: "traces", name: "Tracing", value: 390 },
      ],
    },
  ],
};

export default {
  title: "Charts/D3/Treemap",
  component: Treemap,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          'Responsive D3 squarified treemap (`d3-hierarchy`) wrapped in a Kalaa `ChartFrame`. Click or press Enter on any group tile to zoom into that branch, use the breadcrumb trail or Backspace to step back up, hover or focus tiles for tooltips, and toggle "Show data" for a tabular breakdown.\n\n**Do:** use treemaps for positive hierarchical quantities with 2–3 levels. **Don\'t:** pack dozens of microscopic leaves without grouping them.\n\n**Usage**\n\n```tsx\nimport { Treemap } from "@kalaa/react/d3";\n\n<Treemap\n  title="Monthly cloud spend"\n  data={{\n    name: "Cloud spend",\n    children: [\n      { name: "Compute", children: [{ name: "App clusters", value: 4280 }] },\n      { name: "Storage", children: [{ name: "PostgreSQL", value: 2620 }] },\n    ],\n  }}\n/>\n```',
      },
    },
  },
  args: {
    title: "Monthly cloud spend by domain",
    description: "Click any domain tile to drill down; use breadcrumbs to return",
    data: CLOUD_SPEND,
    height: 320,
    padding: 2,
    showLegend: true,
    showDataToggle: true,
    loading: false,
    empty: false,
  },
  argTypes: {
    height: { control: { type: "range", min: 200, max: 460, step: 20 } },
    padding: { control: { type: "range", min: 1, max: 8, step: 1 } },
    showLegend: { control: "boolean" },
    showDataToggle: { control: "boolean" },
    loading: { control: "boolean" },
    empty: { control: "boolean" },
    data: { control: false },
  },
  render: (args: TreemapProps) => (
    <div style={{ maxInlineSize: "720px", padding: "16px" }}>
      <Treemap {...args} formatValue={(v) => `$${v.toLocaleString("en-US")}`} />
    </div>
  ),
};

export const CloudSpendHierarchy = {};

export const FlatBreakdown = {
  args: {
    title: "Top storage buckets",
    description: "Single-level treemap without nested groups",
    data: {
      id: "buckets",
      name: "Storage buckets",
      children: [
        { id: "media", name: "Product media", value: 640 },
        { id: "exports", name: "CSV exports", value: 310 },
        { id: "logs", name: "Access logs", value: 245 },
        { id: "models", name: "ML checkpoints", value: 185 },
        { id: "staging", name: "Staging cache", value: 90 },
      ],
    },
  },
};
