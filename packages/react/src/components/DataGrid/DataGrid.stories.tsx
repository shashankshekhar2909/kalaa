import { useMemo, useState } from "react";
import { KalaaProvider } from "../../i18n/KalaaProvider";
import { Badge, StatusBadge } from "../Badge/Badge";
import { Button } from "../Button/Button";
import { KeyValue } from "../KeyValue/KeyValue";
import {
  DataGrid,
  filterRows,
  paginate,
  sortRows,
  type DataGridColumn,
  type DataGridProps,
  type DataGridSortEntry,
  type DataGridState,
} from "./DataGrid";

type InventoryItem = {
  id: string;
  sku: string;
  name: string;
  category: string;
  warehouse: string;
  supplier: string;
  unit: string;
  price: number;
  stock: number;
  reorderPoint: number;
  status: "approved" | "needs review" | "draft" | "rejected";
  updatedAt: string;
  notes?: string;
};

const INVENTORY: InventoryItem[] = [
  {
    id: "inv-1",
    sku: "OIL-001",
    name: "Cold-pressed Mustard Oil",
    category: "Cooking oils",
    warehouse: "Bengaluru North",
    supplier: "Kaveri Mills",
    unit: "1 L bottle",
    price: 245,
    stock: 340,
    reorderPoint: 80,
    status: "approved",
    updatedAt: "2026-12-10",
    notes: "Kachi ghani single-press batch; lab-tested pungency grade A.",
  },
  {
    id: "inv-2",
    sku: "COF-014",
    name: "Café Chikmagalur Roast",
    category: "Beverages",
    warehouse: "Bengaluru South",
    supplier: "Malnad Estates",
    unit: "500 g pack",
    price: 420,
    stock: 92,
    reorderPoint: 50,
    status: "approved",
    updatedAt: "2026-12-12",
    notes: "Medium-dark arabica beans roasted on Mondays.",
  },
  {
    id: "inv-3",
    sku: "GRN-029",
    name: "Aged Basmati Rice",
    category: "Rice & grains",
    warehouse: "Delhi NCR",
    supplier: "Doab Harvest",
    unit: "5 kg bag",
    price: 685,
    stock: 210,
    reorderPoint: 60,
    status: "approved",
    updatedAt: "2026-12-08",
    notes: "24-month aged long-grain rice; moisture under 12%.",
  },
  {
    id: "inv-4",
    sku: "TEA-008",
    name: "Assam Second Flush CTC",
    category: "Beverages",
    warehouse: "Kolkata East",
    supplier: "Brahmaputra Tea Co.",
    unit: "250 g tin",
    price: 195,
    stock: 28,
    reorderPoint: 45,
    status: "needs review",
    updatedAt: "2026-12-14",
    notes: "Below reorder threshold; replenishment PO awaiting approval.",
  },
  {
    id: "inv-5",
    sku: "SPC-041",
    name: "Byadagi Whole Chillies",
    category: "Spices",
    warehouse: "Hyderabad Hub",
    supplier: "Dharwad Co-op",
    unit: "200 g pouch",
    price: 160,
    stock: 145,
    reorderPoint: 40,
    status: "approved",
    updatedAt: "2026-12-11",
  },
  {
    id: "inv-6",
    sku: "PUL-019",
    name: "Unpolished Tur Dal",
    category: "Pulses",
    warehouse: "Pune West",
    supplier: "Vidarbha Growers",
    unit: "1 kg pack",
    price: 178,
    stock: 185,
    reorderPoint: 60,
    status: "approved",
    updatedAt: "2026-12-09",
    notes: "Sourced directly from FPO; zero oil polish.",
  },
  {
    id: "inv-7",
    sku: "OIL-012",
    name: "Wood-pressed Sesame Oil",
    category: "Cooking oils",
    warehouse: "Chennai Port",
    supplier: "Chekku Artisans",
    unit: "500 ml bottle",
    price: 310,
    stock: 64,
    reorderPoint: 30,
    status: "draft",
    updatedAt: "2026-12-15",
    notes: "Awaiting FSSAI label copy verification.",
  },
  {
    id: "inv-8",
    sku: "SPC-053",
    name: "Alleppey Finger Turmeric",
    category: "Spices",
    warehouse: "Kochi Depot",
    supplier: "Malabar Spice Guild",
    unit: "250 g jar",
    price: 145,
    stock: 410,
    reorderPoint: 100,
    status: "approved",
    updatedAt: "2026-12-06",
    notes: "High curcumin content (5.2%).",
  },
  {
    id: "inv-9",
    sku: "GRN-044",
    name: "Stone-ground Ragi Flour",
    category: "Rice & grains",
    warehouse: "Bengaluru North",
    supplier: "Deccan Millets",
    unit: "1 kg pack",
    price: 92,
    stock: 19,
    reorderPoint: 50,
    status: "needs review",
    updatedAt: "2026-12-13",
  },
  {
    id: "inv-10",
    sku: "SWT-005",
    name: "Palm Jaggery Blocks",
    category: "Sweeteners",
    warehouse: "Chennai Port",
    supplier: "Thoothukudi Collective",
    unit: "500 g box",
    price: 215,
    stock: 130,
    reorderPoint: 40,
    status: "approved",
    updatedAt: "2026-12-07",
  },
  {
    id: "inv-11",
    sku: "COF-022",
    name: "Nilgiri Peaberry Whole",
    category: "Beverages",
    warehouse: "Bengaluru South",
    supplier: "Coonoor Roasters",
    unit: "250 g bag",
    price: 365,
    stock: 0,
    reorderPoint: 25,
    status: "rejected",
    updatedAt: "2026-12-05",
    notes: "Lot failed cupping check; returned to supplier.",
  },
  {
    id: "inv-12",
    sku: "PUL-031",
    name: "Kashmiri Rajma Chitra",
    category: "Pulses",
    warehouse: "Delhi NCR",
    supplier: "Jammu Agro",
    unit: "1 kg pack",
    price: 225,
    stock: 96,
    reorderPoint: 35,
    status: "approved",
    updatedAt: "2026-12-14",
  },
];

const BASIC_COLUMNS: DataGridColumn<InventoryItem>[] = [
  { id: "sku", header: "SKU", accessor: "sku", sortable: true, width: 110 },
  { id: "name", header: "Product", accessor: "name", sortable: true, minWidth: 200 },
  { id: "category", header: "Category", accessor: "category", sortable: true },
  {
    id: "price",
    header: "Price",
    accessor: "price",
    sortable: true,
    align: "end",
    cell: (row) => `₹${row.price}`,
  },
  { id: "stock", header: "Stock", accessor: "stock", sortable: true, align: "end" },
  {
    id: "status",
    header: "Status",
    accessor: "status",
    sortable: true,
    cell: (row) => <StatusBadge status={row.status} />,
  },
];

const WIDE_PINNED_COLUMNS: DataGridColumn<InventoryItem>[] = [
  { id: "sku", header: "SKU", accessor: "sku", sortable: true, pin: "start", width: 108 },
  { id: "name", header: "Product", accessor: "name", sortable: true, pin: "start", width: 210 },
  { id: "category", header: "Category", accessor: "category", sortable: true, minWidth: 140 },
  { id: "warehouse", header: "Warehouse", accessor: "warehouse", sortable: true, minWidth: 160 },
  { id: "supplier", header: "Supplier", accessor: "supplier", sortable: true, minWidth: 170 },
  { id: "unit", header: "Pack size", accessor: "unit", minWidth: 120 },
  {
    id: "price",
    header: "Price",
    accessor: "price",
    sortable: true,
    align: "end",
    minWidth: 100,
    cell: (row) => `₹${row.price}`,
  },
  { id: "stock", header: "Stock", accessor: "stock", sortable: true, align: "end", minWidth: 96 },
  {
    id: "reorderPoint",
    header: "Reorder at",
    accessor: "reorderPoint",
    sortable: true,
    align: "end",
    minWidth: 110,
  },
  { id: "updatedAt", header: "Updated", accessor: "updatedAt", sortable: true, minWidth: 120 },
  {
    id: "status",
    header: "Status",
    accessor: "status",
    sortable: true,
    pin: "end",
    width: 140,
    cell: (row) => <StatusBadge status={row.status} />,
  },
];

const FIVE_THOUSAND_ROWS: InventoryItem[] = Array.from({ length: 5000 }, (_, index) => {
  const template = INVENTORY[index % INVENTORY.length];
  const seq = index + 1;
  return {
    ...template,
    id: `row-${seq}`,
    sku: `${template.sku.slice(0, 3)}-${String(seq).padStart(4, "0")}`,
    name: `${template.name} #${seq}`,
    price: 80 + ((seq * 29) % 750),
    stock: (seq * 13) % 500,
  };
});

export default {
  title: "Components/DataGrid",
  component: DataGrid,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          'Interactive data table with global search, single and multi-column sorting (Shift+click, Shift+Enter/Space, or the toolbar Sort menu), pagination, expandable rows, error/retry states, sticky headers and logically pinned start/end columns. Supports controlled, uncontrolled and server-side (`manual`) modes, plus exported pure helpers (`filterRows`, `sortRows`, `paginate`).\n\n**Do:** provide a descriptive `caption`, stable `getRowId`, `getRowLabel` for readable expand announcements, and explicit `width` on pinned columns. Use `manual` with `rowCount` when paging large remote datasets and `error` + `onRetry` for failed fetches. **Don\'t:** use `DataGrid` for inline row editing (use `DataTable` instead) or pin so many columns that unpinned cells disappear on narrow viewports.\n\n**Usage**\n\n```tsx\nimport { DataGrid, type DataGridColumn } from "@kalaa/react";\n\ntype Product = { id: string; name: string; price: number };\nconst columns: DataGridColumn<Product>[] = [\n  { id: "name", header: "Product", accessor: "name", sortable: true },\n  { id: "price", header: "Price", accessor: "price", sortable: true, align: "end" },\n];\n\n<DataGrid caption="Catalog" rows={products} columns={columns} />\n```\n\nLoad the `@kalaa/tokens` CSS and fonts once at your app root (see Introduction, Installation).',
      },
    },
  },
  args: {
    caption: "Catalog inventory",
    hideCaption: false,
    searchable: true,
    multiSort: true,
    paginated: true,
    density: "comfortable",
    zebra: false,
    stickyHeader: true,
    loading: false,
    expandMode: "multiple",
  },
  argTypes: {
    caption: { control: "text" },
    hideCaption: { control: "boolean" },
    searchable: { control: "boolean" },
    searchDebounceMs: { control: "number" },
    multiSort: { control: "boolean" },
    paginated: { control: "boolean" },
    density: { control: "inline-radio", options: ["comfortable", "compact"] },
    zebra: { control: "boolean" },
    stickyHeader: { control: "boolean" },
    loading: { control: "boolean" },
    error: { control: "text" },
    errorTitle: { control: "text" },
    expandMode: { control: "inline-radio", options: ["multiple", "single"] },
    rows: { control: false },
    columns: { control: false },
    toolbar: { control: false },
    renderExpanded: { control: false },
    canExpand: { control: false },
    onRetry: { action: "retried" },
    onRowClick: { action: "rowClicked" },
    onStateChange: { action: "stateChanged" },
    className: { control: false },
    ref: { control: false },
  },
};

export const Basic = {
  render: (args: Partial<DataGridProps<InventoryItem>>) => (
    <div style={{ padding: "var(--kalaa-space-4)", maxInlineSize: "64rem" }}>
      <DataGrid<InventoryItem>
        {...args}
        caption={args.caption ?? "Catalog inventory"}
        rows={INVENTORY}
        columns={BASIC_COLUMNS}
        defaultPageSize={5}
        pageSizeOptions={[5, 10, 25]}
        toolbar={
          <Button size="sm" variant="primary">
            Add item
          </Button>
        }
      />
    </div>
  ),
};

export const PinnedColumnsWide = {
  render: () => (
    <div style={{ padding: "var(--kalaa-space-4)", maxInlineSize: "52rem" }}>
      <DataGrid<InventoryItem>
        caption="Warehouse stock ledger"
        rows={INVENTORY}
        columns={WIDE_PINNED_COLUMNS}
        defaultPageSize={10}
        maxHeight={340}
        density="compact"
        zebra
        toolbar={<Badge tone="info">11 columns · 3 pinned</Badge>}
      />
    </div>
  ),
};

export const Expandable = {
  render: () => (
    <div style={{ padding: "var(--kalaa-space-4)", maxInlineSize: "64rem" }}>
      <DataGrid<InventoryItem>
        caption="Expandable catalog details"
        rows={INVENTORY.slice(0, 6)}
        columns={BASIC_COLUMNS}
        getRowLabel={(row) => row.name}
        canExpand={(row) => Boolean(row.notes)}
        defaultExpandedIds={["inv-1"]}
        defaultPageSize={6}
        pageSizeOptions={[6, 12]}
        renderExpanded={(row) => (
          <KeyValue
            layout="grid"
            items={[
              { label: "Warehouse", value: row.warehouse },
              { label: "Supplier", value: row.supplier },
              { label: "Pack size", value: row.unit },
              { label: "Quality notes", value: row.notes ?? "—" },
            ]}
          />
        )}
      />
    </div>
  ),
};

function ServerSideDemo() {
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<DataGridSortEntry[]>([{ id: "price", direction: "desc" }]);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(5);
  const [lastEvent, setLastEvent] = useState("Initial query");

  const { pageRows, total } = useMemo(() => {
    const filtered = filterRows(INVENTORY, BASIC_COLUMNS, search);
    const sorted = sortRows(filtered, BASIC_COLUMNS, sort);
    const sliced = paginate(sorted, page, pageSize);
    return { pageRows: sliced.rows, total: sliced.total };
  }, [search, sort, page, pageSize]);

  const handleStateChange = (next: DataGridState) => {
    setLastEvent(
      `page=${next.page}, size=${next.pageSize}, sort=${next.sort.map((s) => `${s.id}:${s.direction}`).join(",") || "none"}, q="${next.search}"`,
    );
  };

  return (
    <div
      style={{
        padding: "var(--kalaa-space-4)",
        maxInlineSize: "64rem",
        display: "grid",
        gap: "var(--kalaa-space-3)",
      }}
    >
      <DataGrid<InventoryItem>
        caption="Server-side catalog (manual mode)"
        rows={pageRows}
        columns={BASIC_COLUMNS}
        manual
        rowCount={total}
        search={search}
        onSearchChange={setSearch}
        sort={sort}
        onSortChange={setSort}
        page={page}
        onPageChange={setPage}
        pageSize={pageSize}
        onPageSizeChange={setPageSize}
        pageSizeOptions={[5, 10]}
        onStateChange={handleStateChange}
        toolbar={<Badge tone="neutral">{lastEvent}</Badge>}
      />
    </div>
  );
}

export const ServerSide = {
  render: () => <ServerSideDemo />,
};

export const LoadingAndEmpty = {
  render: () => (
    <div
      style={{
        padding: "var(--kalaa-space-4)",
        maxInlineSize: "64rem",
        display: "grid",
        gap: "var(--kalaa-space-6)",
      }}
    >
      <DataGrid<InventoryItem>
        caption="Loading inventory"
        rows={[]}
        columns={BASIC_COLUMNS}
        loading
        loadingRows={4}
        searchable={false}
        paginated={false}
      />
      <DataGrid<InventoryItem>
        caption="Empty inventory"
        rows={[]}
        columns={BASIC_COLUMNS}
        searchable={false}
        paginated={false}
        emptyTitle="No catalog records yet"
        emptyDescription="Import a CSV feed or create your first product record."
        emptyAction={
          <Button size="sm" variant="primary">
            Import CSV
          </Button>
        }
      />
      <DataGrid<InventoryItem>
        caption="No matching inventory"
        rows={INVENTORY}
        columns={BASIC_COLUMNS}
        defaultSearch="cardamom pods"
        paginated={false}
      />
      <DataGrid<InventoryItem>
        caption="Inventory fetch error"
        rows={INVENTORY}
        columns={BASIC_COLUMNS}
        error="Timed out while fetching catalog rows from the warehouse API."
        onRetry={() => {}}
        searchable={false}
        paginated={false}
      />
    </div>
  ),
};

export const FiveThousandRows = {
  render: () => (
    <div style={{ padding: "var(--kalaa-space-4)", maxInlineSize: "64rem" }}>
      <DataGrid<InventoryItem>
        caption="5,000-row client dataset"
        rows={FIVE_THOUSAND_ROWS}
        columns={BASIC_COLUMNS}
        defaultPageSize={10}
        pageSizeOptions={[10, 25, 50, 100]}
        density="compact"
        zebra
        toolbar={<Badge tone="info">5,000 rows in memory</Badge>}
      />
    </div>
  ),
};

export const RtlLayout = {
  render: () => (
    <KalaaProvider dir="rtl" locale="en" asRoot>
      <div style={{ padding: "var(--kalaa-space-4)", maxInlineSize: "52rem" }}>
        <DataGrid<InventoryItem>
          caption="RTL pinned and expandable ledger"
          rows={INVENTORY.slice(0, 6)}
          columns={WIDE_PINNED_COLUMNS}
          getRowLabel={(row) => row.name}
          defaultExpandedIds={["inv-1"]}
          defaultPageSize={5}
          pageSizeOptions={[5, 10]}
          renderExpanded={(row) => (
            <KeyValue
              layout="grid"
              items={[
                { label: "Warehouse", value: row.warehouse },
                { label: "Supplier", value: row.supplier },
              ]}
            />
          )}
        />
      </div>
    </KalaaProvider>
  ),
};
