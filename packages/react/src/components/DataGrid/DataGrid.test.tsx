import { act, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { KalaaProvider, messagesHi } from "../../index";
import { Button } from "../Button/Button";
import {
  DataGrid,
  filterRows,
  paginate,
  sortRows,
  toggleSort,
  type DataGridColumn,
  type DataGridState,
} from "./DataGrid";

type Product = {
  id: string;
  name: string;
  category: string;
  price: number;
  stock: number;
  notes?: string;
};

const sampleProducts: Product[] = [
  {
    id: "p1",
    name: "Café Arabica Roast",
    category: "Beverages",
    price: 320,
    stock: 40,
    notes: "Single origin",
  },
  { id: "p2", name: "Assam Black Tea", category: "Beverages", price: 180, stock: 120, notes: "Second flush" },
  { id: "p3", name: "Cold-pressed Mustard Oil", category: "Oils", price: 245, stock: 15 },
  { id: "p4", name: "Basmati Rice 5 kg", category: "Grains", price: 610, stock: 85 },
  { id: "p5", name: "Organic Tur Dal", category: "Grains", price: 245, stock: 60 },
];

const baseColumns: DataGridColumn<Product>[] = [
  { id: "name", header: "Product", accessor: "name", sortable: true },
  { id: "category", header: "Category", accessor: "category", sortable: true },
  { id: "price", header: "Price", accessor: "price", sortable: true, align: "end" },
  { id: "stock", header: "Stock", accessor: "stock", sortable: true, align: "end", searchable: false },
];

describe("DataGrid pure helpers", () => {
  it("filterRows matches case- and diacritic-insensitively and respects searchable: false", () => {
    expect(filterRows(sampleProducts, baseColumns, "cafe").map((r) => r.id)).toEqual(["p1"]);
    expect(filterRows(sampleProducts, baseColumns, "CAFÉ").map((r) => r.id)).toEqual(["p1"]);
    expect(filterRows(sampleProducts, baseColumns, "245").map((r) => r.id)).toEqual(["p3", "p5"]);
    // stock column has searchable: false so "120" should not match
    expect(filterRows(sampleProducts, baseColumns, "120")).toEqual([]);
    // whitespace-only returns all rows without mutating input
    const all = filterRows(sampleProducts, baseColumns, "   ");
    expect(all).toHaveLength(sampleProducts.length);
    expect(all).not.toBe(sampleProducts);
  });

  it("filterRows supports function accessors and custom filterFn", () => {
    const fnCols: DataGridColumn<Product>[] = [
      { id: "summary", header: "Summary", accessor: (row) => `${row.category}:${row.name}` },
    ];
    expect(filterRows(sampleProducts, fnCols, "oils:cold").map((r) => r.id)).toEqual(["p3"]);

    const custom = filterRows(sampleProducts, baseColumns, "high", (row, q) =>
      q === "high" ? row.price >= 300 : true,
    );
    expect(custom.map((r) => r.id)).toEqual(["p1", "p4"]);
  });

  it("sortRows performs stable single- and multi-column sorting without mutating input", () => {
    const copy = [...sampleProducts];
    // Both p3 and p5 have price 245; stable sort keeps p3 before p5
    const byPriceAsc = sortRows(sampleProducts, baseColumns, [{ id: "price", direction: "asc" }]);
    expect(byPriceAsc.map((r) => r.id)).toEqual(["p2", "p3", "p5", "p1", "p4"]);
    expect(sampleProducts).toEqual(copy);

    // Multi-sort: price asc, then stock desc breaks tie between p3 (15) and p5 (60)
    const multi = sortRows(sampleProducts, baseColumns, [
      { id: "price", direction: "asc" },
      { id: "stock", direction: "desc" },
    ]);
    expect(multi.map((r) => r.id)).toEqual(["p2", "p5", "p3", "p1", "p4"]);
  });

  it("sortRows supports custom sortFn, Dates, booleans, and nulls last", () => {
    type Item = { id: string; when?: Date | null; flag: boolean };
    const items: Item[] = [
      { id: "a", when: null, flag: true },
      { id: "b", when: new Date("2026-03-01"), flag: false },
      { id: "c", when: new Date("2026-01-15"), flag: true },
    ];
    const cols: DataGridColumn<Item>[] = [
      { id: "when", header: "Date", accessor: "when" },
      { id: "flag", header: "Flag", accessor: "flag" },
      {
        id: "custom",
        header: "Custom",
        sortFn: (l, r) => r.id.localeCompare(l.id),
      },
    ];
    expect(sortRows(items, cols, [{ id: "when", direction: "asc" }]).map((i) => i.id)).toEqual([
      "c",
      "b",
      "a",
    ]);
    expect(sortRows(items, cols, [{ id: "flag", direction: "asc" }]).map((i) => i.id)).toEqual([
      "b",
      "a",
      "c",
    ]);
    expect(sortRows(items, cols, [{ id: "custom", direction: "asc" }]).map((i) => i.id)).toEqual([
      "c",
      "b",
      "a",
    ]);
  });

  it("paginate slices pages accurately and clamps bounds", () => {
    const p1 = paginate(sampleProducts, 1, 2);
    expect(p1).toEqual({
      rows: sampleProducts.slice(0, 2),
      page: 1,
      pageCount: 3,
      total: 5,
      start: 1,
      end: 2,
    });

    const pLast = paginate(sampleProducts, 99, 2);
    expect(pLast.page).toBe(3);
    expect(pLast.start).toBe(5);
    expect(pLast.end).toBe(5);
    expect(pLast.rows).toEqual([sampleProducts[4]]);

    const empty = paginate([], 1, 10);
    expect(empty).toEqual({ rows: [], page: 1, pageCount: 0, total: 0, start: 0, end: 0 });
  });

  it("toggleSort cycles asc -> desc -> none in single and multi modes", () => {
    let sort = toggleSort([], "name", false);
    expect(sort).toEqual([{ id: "name", direction: "asc" }]);
    sort = toggleSort(sort, "name", false);
    expect(sort).toEqual([{ id: "name", direction: "desc" }]);
    sort = toggleSort(sort, "name", false);
    expect(sort).toEqual([]);

    // Multi-sort appends, cycles, and removes individual entries
    let multi = toggleSort([{ id: "category", direction: "asc" }], "price", true);
    expect(multi).toEqual([
      { id: "category", direction: "asc" },
      { id: "price", direction: "asc" },
    ]);
    multi = toggleSort(multi, "price", true);
    expect(multi).toEqual([
      { id: "category", direction: "asc" },
      { id: "price", direction: "desc" },
    ]);
    multi = toggleSort(multi, "price", true);
    expect(multi).toEqual([{ id: "category", direction: "asc" }]);
  });
});

describe("DataGrid component", () => {
  it("renders table caption, headers, cells, custom cell renderer, and toolbar slot", () => {
    const cols: DataGridColumn<Product>[] = [
      ...baseColumns.slice(0, 2),
      {
        id: "price",
        header: "Price",
        accessor: "price",
        cell: (row) => `₹${row.price}`,
        align: "end",
      },
    ];
    render(
      <DataGrid
        caption="Catalog inventory"
        rows={sampleProducts}
        columns={cols}
        toolbar={<Button size="sm">Export CSV</Button>}
      />,
    );

    const table = screen.getByRole("table", { name: "Catalog inventory" });
    expect(table).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Export CSV" })).toBeInTheDocument();
    expect(screen.getByText("₹320")).toBeInTheDocument();
    expect(screen.getByText("1–5 of 5")).toBeInTheDocument();
  });

  it("supports debounced global search, diacritics, aria-live announcements, Escape clear, and resets to page 1", () => {
    vi.useFakeTimers();
    try {
      const manyRows: Product[] = Array.from({ length: 15 }, (_, idx) => ({
        id: `id-${idx + 1}`,
        name: idx === 0 ? "Café Espresso" : `Item ${idx + 1}`,
        category: "General",
        price: 100 + idx,
        stock: 10,
      }));

      render(
        <DataGrid
          caption="Inventory"
          rows={manyRows}
          columns={baseColumns}
          defaultPageSize={5}
          defaultPage={2}
          searchDebounceMs={150}
        />,
      );

      expect(screen.getByText("6–10 of 15")).toBeInTheDocument();

      const searchInput = screen.getByRole("searchbox", { name: "Search table" });
      fireEvent.change(searchInput, { target: { value: "cafe" } });

      // Not applied before debounce elapses
      expect(screen.getByText("6–10 of 15")).toBeInTheDocument();

      act(() => {
        vi.advanceTimersByTime(150);
      });

      // Applied, page reset to 1, aria-live announces result count
      expect(screen.getByText("Café Espresso")).toBeInTheDocument();
      expect(screen.getByText("1–1 of 1")).toBeInTheDocument();
      expect(screen.getByRole("status")).toHaveTextContent("1 matching rows");

      // Search with zero matches shows no-results state and clear button
      fireEvent.change(searchInput, { target: { value: "nonexistent" } });
      act(() => {
        vi.advanceTimersByTime(150);
      });

      expect(screen.getByRole("heading", { name: 'No results for "nonexistent"' })).toBeInTheDocument();
      expect(screen.getByRole("status")).toHaveTextContent('No results for "nonexistent"');

      // Pressing Escape clears search immediately
      fireEvent.keyDown(searchInput, { key: "Escape" });
      expect(searchInput).toHaveValue("");
      expect(screen.getByText("1–5 of 15")).toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
  });

  it("cycles single-column sorting asc -> desc -> none with click and keyboard", async () => {
    const user = userEvent.setup();
    render(<DataGrid caption="Products" rows={sampleProducts} columns={baseColumns} />);

    const priceHeader = screen.getByRole("columnheader", { name: /Price/i });
    const priceBtn = within(priceHeader).getByRole("button");

    expect(priceHeader).toHaveAttribute("aria-sort", "none");

    priceBtn.focus();
    await user.keyboard("{Enter}");
    expect(priceHeader).toHaveAttribute("aria-sort", "ascending");
    let dataRows = screen.getAllByRole("row").slice(1);
    expect(dataRows[0]).toHaveTextContent("Assam Black Tea");

    await user.click(priceBtn);
    expect(priceHeader).toHaveAttribute("aria-sort", "descending");
    dataRows = screen.getAllByRole("row").slice(1);
    expect(dataRows[0]).toHaveTextContent("Basmati Rice 5 kg");

    await user.click(priceBtn);
    expect(priceHeader).toHaveAttribute("aria-sort", "none");
  });

  it("supports multi-sort via Shift+click and Shift+Enter/Space with accessible priority text", async () => {
    const user = userEvent.setup();
    render(<DataGrid caption="Products" rows={sampleProducts} columns={baseColumns} />);

    const priceHeader = screen.getByRole("columnheader", { name: /Price/i });
    const priceBtn = within(priceHeader).getByRole("button");
    const stockHeader = screen.getByRole("columnheader", { name: /Stock/i });
    const stockBtn = within(stockHeader).getByRole("button");
    const categoryHeader = screen.getByRole("columnheader", { name: /Category/i });
    const categoryBtn = within(categoryHeader).getByRole("button");

    await user.click(priceBtn);
    expect(priceHeader).toHaveAttribute("aria-sort", "ascending");

    // Keyboard Shift+Enter adds secondary sort
    stockBtn.focus();
    fireEvent.keyDown(stockBtn, { key: "Enter", shiftKey: true });
    expect(priceHeader).toHaveAttribute("aria-sort", "ascending");
    expect(stockHeader).toHaveAttribute("aria-sort", "ascending");

    // Priority is exposed in text (not aria-hidden) in the header button's accessible name
    expect(within(priceBtn).getByText("1")).toBeInTheDocument();
    expect(within(stockBtn).getByText("2")).toBeInTheDocument();
    expect(priceBtn).toHaveAccessibleName(/Price.*sort priority 1/i);
    expect(stockBtn).toHaveAccessibleName(/Stock.*sort priority 2/i);

    // Keyboard Shift+Space adds tertiary sort
    categoryBtn.focus();
    fireEvent.keyDown(categoryBtn, { key: " ", shiftKey: true });
    expect(categoryHeader).toHaveAttribute("aria-sort", "ascending");
    expect(categoryBtn).toHaveAccessibleName(/Category.*sort priority 3/i);

    // Shift+click toggles Stock to descending without clearing Price
    fireEvent.click(stockBtn, { shiftKey: true });
    expect(stockHeader).toHaveAttribute("aria-sort", "descending");
    expect(priceHeader).toHaveAttribute("aria-sort", "ascending");

    // Plain click replaces multi-sort with single sort
    await user.click(priceBtn);
    expect(priceHeader).toHaveAttribute("aria-sort", "descending");
    expect(stockHeader).toHaveAttribute("aria-sort", "none");
    expect(categoryHeader).toHaveAttribute("aria-sort", "none");
  });

  it("supports multi-sort without modifier keys via the toolbar Sort popover", async () => {
    const user = userEvent.setup();
    render(<DataGrid caption="Products" rows={sampleProducts} columns={baseColumns} />);

    await user.click(screen.getByRole("button", { name: "Sort" }));
    expect(screen.getByText("No sort applied.")).toBeInTheDocument();

    // Add Price, then Stock
    const addGroup = screen.getByRole("group", { name: "Add sort column" });
    await user.click(within(addGroup).getByRole("button", { name: "Price" }));
    await user.click(within(addGroup).getByRole("button", { name: "Stock" }));

    expect(screen.getByRole("columnheader", { name: /Price.*sort priority 1/i })).toHaveAttribute(
      "aria-sort",
      "ascending",
    );
    expect(screen.getByRole("columnheader", { name: /Stock.*sort priority 2/i })).toHaveAttribute(
      "aria-sort",
      "ascending",
    );

    // Toggle Stock direction to descending (breaks tie between p3 and p5 at price 245)
    await user.click(screen.getByRole("button", { name: /Toggle Stock sort direction/i }));
    expect(screen.getByRole("columnheader", { name: /Stock.*sort priority 2/i })).toHaveAttribute(
      "aria-sort",
      "descending",
    );

    // Move Stock up in priority to #1
    await user.click(screen.getByRole("button", { name: "Move Stock up in sort priority" }));
    expect(screen.getByRole("columnheader", { name: /Stock.*sort priority 1/i })).toHaveAttribute(
      "aria-sort",
      "descending",
    );
    expect(screen.getByRole("columnheader", { name: /Price.*sort priority 2/i })).toHaveAttribute(
      "aria-sort",
      "ascending",
    );

    // Remove Price from sort
    await user.click(screen.getByRole("button", { name: "Remove Price from sort" }));
    expect(screen.getByRole("columnheader", { name: /Price/i })).toHaveAttribute("aria-sort", "none");
    expect(screen.getByRole("columnheader", { name: /Stock/i })).toHaveAttribute("aria-sort", "descending");

    // Clear all sort
    await user.click(screen.getByRole("button", { name: "Clear sort" }));
    expect(screen.getByRole("columnheader", { name: /Stock/i })).toHaveAttribute("aria-sort", "none");
  });

  it("announces sort, page, and expand/collapse changes in a single debounced role=status region", () => {
    vi.useFakeTimers();
    try {
      const rows: Product[] = Array.from({ length: 12 }, (_, i) => ({
        id: `r-${i + 1}`,
        name: `Item ${i + 1}`,
        category: "Cat",
        price: (i + 1) * 10,
        stock: i,
        notes: `Notes ${i + 1}`,
      }));

      render(
        <DataGrid
          caption="Announced table"
          rows={rows}
          columns={baseColumns}
          defaultPageSize={5}
          pageSizeOptions={[5, 10]}
          getRowLabel={(r) => r.name}
          renderExpanded={(r) => <p>{r.notes}</p>}
        />,
      );

      // Single status live region
      const statusRegions = screen.getAllByRole("status");
      expect(statusRegions).toHaveLength(1);
      const status = statusRegions[0];

      // Rapid double-click on Price sort debounces to final descending state
      const priceBtn = within(screen.getByRole("columnheader", { name: /Price/i })).getByRole("button");
      fireEvent.click(priceBtn);
      fireEvent.click(priceBtn);
      expect(status).toHaveTextContent("");
      act(() => {
        vi.advanceTimersByTime(150);
      });
      expect(status).toHaveTextContent("Sorted by Price, sorted descending");

      // Page change announces page
      fireEvent.click(screen.getByRole("button", { name: "Next page" }));
      act(() => {
        vi.advanceTimersByTime(150);
      });
      expect(status).toHaveTextContent("Page 2 of 3");

      // Row expand and collapse announce row label
      const expandBtn = screen.getAllByRole("button", { name: /Expand row Item/i })[0];
      const rowName = expandBtn.getAttribute("aria-label")!.replace("Expand row ", "");
      fireEvent.click(expandBtn);
      act(() => {
        vi.advanceTimersByTime(150);
      });
      expect(status).toHaveTextContent(`Row ${rowName} expanded`);

      fireEvent.click(screen.getByRole("button", { name: `Collapse row ${rowName}` }));
      act(() => {
        vi.advanceTimersByTime(150);
      });
      expect(status).toHaveTextContent(`Row ${rowName} collapsed`);
    } finally {
      vi.useRealTimers();
    }
  });

  it("navigates pages with First/Previous/Next/Last and changes page size", async () => {
    const user = userEvent.setup();
    const rows: Product[] = Array.from({ length: 25 }, (_, i) => ({
      id: `r-${i + 1}`,
      name: `Product ${i + 1}`,
      category: "Cat",
      price: i * 10,
      stock: i,
    }));

    render(
      <DataGrid
        caption="Paginated items"
        rows={rows}
        columns={baseColumns}
        pageSizeOptions={[5, 10, 25]}
        defaultPageSize={5}
      />,
    );

    const firstBtn = screen.getByRole("button", { name: "First page" });
    const prevBtn = screen.getByRole("button", { name: "Previous page" });
    const nextBtn = screen.getByRole("button", { name: "Next page" });
    const lastBtn = screen.getByRole("button", { name: "Last page" });

    expect(firstBtn).toBeDisabled();
    expect(prevBtn).toBeDisabled();
    expect(screen.getByText("1–5 of 25")).toBeInTheDocument();
    expect(screen.getByText("Page 1 of 5")).toBeInTheDocument();

    await user.click(nextBtn);
    expect(screen.getByText("6–10 of 25")).toBeInTheDocument();
    expect(screen.getByText("Page 2 of 5")).toBeInTheDocument();
    expect(firstBtn).toBeEnabled();

    await user.click(lastBtn);
    expect(screen.getByText("21–25 of 25")).toBeInTheDocument();
    expect(screen.getByText("Page 5 of 5")).toBeInTheDocument();
    expect(nextBtn).toBeDisabled();
    expect(lastBtn).toBeDisabled();

    await user.click(prevBtn);
    expect(screen.getByText("Page 4 of 5")).toBeInTheDocument();

    await user.click(firstBtn);
    expect(screen.getByText("Page 1 of 5")).toBeInTheDocument();

    // Change page size via Select
    const pageSizeTrigger = screen.getByRole("combobox", { name: "Rows per page" });
    await user.click(pageSizeTrigger);
    await user.click(screen.getByRole("option", { name: "10" }));
    expect(screen.getByText("1–10 of 25")).toBeInTheDocument();
    expect(screen.getByText("Page 1 of 3")).toBeInTheDocument();
  });

  it("supports expandable rows with aria-expanded, aria-controls, canExpand, expand-all, and single mode", async () => {
    const user = userEvent.setup();
    const { rerender } = render(
      <DataGrid
        caption="Expandable products"
        rows={sampleProducts.slice(0, 3)}
        columns={baseColumns}
        getRowLabel={(r) => r.name}
        canExpand={(r) => Boolean(r.notes)}
        renderExpanded={(r) => <p>Details: {r.notes}</p>}
      />,
    );

    // Row p3 has no notes so no expand button
    expect(screen.queryByRole("button", { name: /Cold-pressed Mustard Oil/i })).not.toBeInTheDocument();

    const expandFirst = screen.getByRole("button", { name: "Expand row Café Arabica Roast" });
    expect(expandFirst).toHaveAttribute("aria-expanded", "false");
    expect(expandFirst).not.toHaveAttribute("aria-controls");

    await user.click(expandFirst);
    const collapseFirst = screen.getByRole("button", { name: "Collapse row Café Arabica Roast" });
    expect(collapseFirst).toHaveAttribute("aria-expanded", "true");
    const controlsId = collapseFirst.getAttribute("aria-controls");
    expect(controlsId).toBeTruthy();
    expect(document.getElementById(controlsId!)).toHaveTextContent("Details: Single origin");

    // Expand all button expands remaining expandable rows
    const expandAll = screen.getByRole("button", { name: "Expand all rows" });
    await user.click(expandAll);
    expect(screen.getByText("Details: Second flush")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Collapse all rows" })).toHaveAttribute(
      "aria-expanded",
      "true",
    );

    // Collapse all collapses them
    await user.click(screen.getByRole("button", { name: "Collapse all rows" }));
    expect(screen.queryByText("Details: Single origin")).not.toBeInTheDocument();

    // Single mode collapses previous row when opening another
    rerender(
      <DataGrid
        caption="Expandable products"
        rows={sampleProducts.slice(0, 3)}
        columns={baseColumns}
        getRowLabel={(r) => r.name}
        canExpand={(r) => Boolean(r.notes)}
        expandMode="single"
        renderExpanded={(r) => <p>Details: {r.notes}</p>}
      />,
    );

    expect(screen.queryByRole("button", { name: /all rows/i })).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Expand row Café Arabica Roast" }));
    expect(screen.getByText("Details: Single origin")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Expand row Assam Black Tea" }));
    expect(screen.queryByText("Details: Single origin")).not.toBeInTheDocument();
    expect(screen.getByText("Details: Second flush")).toBeInTheDocument();
  });

  it("defaults getRowLabel to getRowId in expand toggle names and supports custom getRowLabel", async () => {
    const user = userEvent.setup();
    const { rerender } = render(
      <DataGrid
        caption="Default row labels"
        rows={sampleProducts.slice(0, 2)}
        columns={baseColumns}
        renderExpanded={(r) => <p>Details: {r.notes}</p>}
      />,
    );

    const defaultBtn = screen.getByRole("button", { name: "Expand row p1" });
    await user.click(defaultBtn);
    expect(screen.getByRole("button", { name: "Collapse row p1" })).toBeInTheDocument();

    rerender(
      <DataGrid
        caption="Custom row labels"
        rows={sampleProducts.slice(0, 2)}
        columns={baseColumns}
        getRowLabel={(r) => r.name}
        renderExpanded={(r) => <p>Details: {r.notes}</p>}
      />,
    );
    expect(screen.getByRole("button", { name: "Collapse row Café Arabica Roast" })).toBeInTheDocument();
  });

  it("renders error Banner with optional Retry, hides data rows, and localises error copy", async () => {
    const user = userEvent.setup();
    const onRetry = vi.fn();

    const { rerender } = render(
      <DataGrid
        caption="Error table"
        rows={sampleProducts}
        columns={baseColumns}
        error="Failed to load inventory records."
        onRetry={onRetry}
      />,
    );

    const alert = screen.getByRole("alert");
    expect(alert).toHaveTextContent("Could not load rows");
    expect(alert).toHaveTextContent("Failed to load inventory records.");
    expect(screen.queryByText("Café Arabica Roast")).not.toBeInTheDocument();

    const retryBtn = screen.getByRole("button", { name: "Retry" });
    await user.click(retryBtn);
    expect(onRetry).toHaveBeenCalledTimes(1);

    // Without onRetry, no Retry button is rendered; Hindi locale translates heading
    rerender(
      <KalaaProvider locale="hi" dir="ltr" messages={messagesHi}>
        <DataGrid caption="उत्पाद" rows={sampleProducts} columns={baseColumns} error="कनेक्शन त्रुटि" />
      </KalaaProvider>,
    );
    expect(screen.getByRole("alert")).toHaveTextContent("पंक्तियाँ लोड नहीं हो सकीं");
    expect(screen.queryByRole("button", { name: "फिर कोशिश करें" })).not.toBeInTheDocument();
  });

  it("sets aria-rowcount on table and aria-rowindex on rows in client, non-paginated, and manual modes", () => {
    const { rerender } = render(
      <DataGrid
        caption="Row count client"
        rows={sampleProducts}
        columns={baseColumns}
        defaultPageSize={2}
        pageSizeOptions={[2, 5]}
        defaultPage={2}
      />,
    );

    const table = screen.getByRole("table", { name: "Row count client" });
    // 1 header row + 5 total rows = 6
    expect(table).toHaveAttribute("aria-rowcount", "6");
    const rows = screen.getAllByRole("row");
    expect(rows[0]).toHaveAttribute("aria-rowindex", "1");
    // Page 2 with pageSize 2 shows items 3 and 4 -> row indices 4 and 5
    expect(rows[1]).toHaveAttribute("aria-rowindex", "4");
    expect(rows[2]).toHaveAttribute("aria-rowindex", "5");

    // Manual mode: rowCount=42, page=2, pageSize=2 -> aria-rowcount=43, data rows 4 and 5
    rerender(
      <DataGrid
        caption="Row count manual"
        rows={sampleProducts.slice(0, 2)}
        columns={baseColumns}
        manual
        rowCount={42}
        page={2}
        pageSize={2}
      />,
    );
    expect(screen.getByRole("table", { name: "Row count manual" })).toHaveAttribute("aria-rowcount", "43");
    const manualRows = screen.getAllByRole("row");
    expect(manualRows[0]).toHaveAttribute("aria-rowindex", "1");
    expect(manualRows[1]).toHaveAttribute("aria-rowindex", "4");
    expect(manualRows[2]).toHaveAttribute("aria-rowindex", "5");

    // Non-paginated mode still exposes aria-rowcount and aria-rowindex
    rerender(
      <DataGrid
        caption="Row count unpaginated"
        rows={sampleProducts}
        columns={baseColumns}
        paginated={false}
      />,
    );
    expect(screen.getByRole("table", { name: "Row count unpaginated" })).toHaveAttribute(
      "aria-rowcount",
      "6",
    );
    expect(screen.getAllByRole("row")[5]).toHaveAttribute("aria-rowindex", "6");
  });

  it("computes logical sticky offsets and scroll-padding custom properties for pinned columns", () => {
    const pinnedCols: DataGridColumn<Product>[] = [
      { id: "id", header: "ID", accessor: "id", pin: "start", width: 80 },
      { id: "name", header: "Product", accessor: "name", pin: "start", width: 160 },
      { id: "category", header: "Category", accessor: "category", width: 140 },
      { id: "price", header: "Price", accessor: "price", width: 120 },
      { id: "stock", header: "Stock", accessor: "stock", pin: "end", width: 100 },
    ];

    render(<DataGrid caption="Wide table" rows={sampleProducts} columns={pinnedCols} />);

    const region = screen.getByRole("region", { name: "Wide table" });
    expect(region).toHaveAttribute("tabindex", "0");
    expect(region.style.getPropertyValue("--kl-data-grid-scroll-pad-start")).toBe("240px");
    expect(region.style.getPropertyValue("--kl-data-grid-scroll-pad-end")).toBe("100px");

    const idHeader = screen.getByRole("columnheader", { name: "ID" });
    const nameHeader = screen.getByRole("columnheader", { name: "Product" });
    const stockHeader = screen.getByRole("columnheader", { name: "Stock" });

    expect(idHeader.style.insetInlineStart).toBe("0px");
    expect(nameHeader.style.insetInlineStart).toBe("80px");
    expect(nameHeader).toHaveAttribute("data-pin-edge", "start");
    expect(stockHeader.style.insetInlineEnd).toBe("0px");
    expect(stockHeader).toHaveAttribute("data-pin-edge", "end");
  });

  it("supports controlled state, onStateChange, and manual (server-side) mode", async () => {
    const user = userEvent.setup();
    const onStateChange = vi.fn<(state: DataGridState) => void>();
    const onPageChange = vi.fn();
    const onSortChange = vi.fn();
    const onSearchChange = vi.fn();

    render(
      <DataGrid
        caption="Server table"
        rows={sampleProducts.slice(0, 2)}
        columns={baseColumns}
        manual
        rowCount={42}
        page={2}
        pageSize={2}
        sort={[{ id: "name", direction: "asc" }]}
        search=""
        searchDebounceMs={0}
        onPageChange={onPageChange}
        onSortChange={onSortChange}
        onSearchChange={onSearchChange}
        onStateChange={onStateChange}
      />,
    );

    // Manual mode renders given rows directly without re-slicing or re-sorting
    expect(screen.getByText("3–4 of 42")).toBeInTheDocument();
    expect(screen.getByText("Page 2 of 21")).toBeInTheDocument();
    expect(screen.getByText("Café Arabica Roast")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Next page" }));
    expect(onPageChange).toHaveBeenCalledWith(3);
    expect(onStateChange).toHaveBeenLastCalledWith(expect.objectContaining({ page: 3, pageSize: 2 }));

    const nameBtn = within(screen.getByRole("columnheader", { name: /Product/i })).getByRole("button");
    await user.click(nameBtn);
    expect(onSortChange).toHaveBeenCalledWith([{ id: "name", direction: "desc" }]);

    const searchBox = screen.getByRole("searchbox", { name: "Search table" });
    await user.type(searchBox, "a");
    expect(onSearchChange).toHaveBeenCalledWith("a");
    expect(onPageChange).toHaveBeenCalledWith(1);
  });

  it("handles loading, empty, density, zebra, and onRowClick (ignoring interactive descendants)", async () => {
    const user = userEvent.setup();
    const onRowClick = vi.fn();
    const onAction = vi.fn();

    const colsWithBtn: DataGridColumn<Product>[] = [
      ...baseColumns.slice(0, 2),
      {
        id: "action",
        header: "Action",
        cell: (row) => (
          <Button size="sm" onClick={() => onAction(row.id)}>
            Inspect {row.id}
          </Button>
        ),
      },
    ];

    const { rerender, container } = render(
      <DataGrid
        caption="Interactive table"
        rows={sampleProducts.slice(0, 2)}
        columns={colsWithBtn}
        density="compact"
        zebra
        onRowClick={onRowClick}
      />,
    );

    expect(container.querySelector(".kl-data-grid--compact")).toBeInTheDocument();
    expect(container.querySelector(".kl-data-grid--zebra")).toBeInTheDocument();

    // Clicking row text triggers onRowClick
    await user.click(screen.getByText("Café Arabica Roast"));
    expect(onRowClick).toHaveBeenCalledTimes(1);
    expect(onRowClick.mock.calls[0][0].id).toBe("p1");

    // Clicking inner button does NOT trigger onRowClick
    await user.click(screen.getByRole("button", { name: "Inspect p1" }));
    expect(onAction).toHaveBeenCalledWith("p1");
    expect(onRowClick).toHaveBeenCalledTimes(1);

    // Loading state
    rerender(
      <DataGrid caption="Interactive table" rows={[]} columns={colsWithBtn} loading loadingRows={4} />,
    );
    expect(screen.getByRole("table", { name: "Interactive table" })).toHaveAttribute("aria-busy", "true");
    expect(container.querySelectorAll(".kl-data-grid__row--loading")).toHaveLength(4);

    // Empty state
    rerender(
      <DataGrid
        caption="Interactive table"
        rows={[]}
        columns={colsWithBtn}
        emptyTitle="No products yet"
        emptyDescription="Import a catalog CSV to begin."
        emptyAction={<Button size="sm">Import CSV</Button>}
      />,
    );
    expect(screen.getByRole("heading", { name: "No products yet" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Import CSV" })).toBeInTheDocument();
  });

  it("localises built-in labels with KalaaProvider and Hindi catalog", () => {
    render(
      <KalaaProvider locale="hi" dir="ltr" messages={messagesHi}>
        <DataGrid caption="उत्पाद" rows={sampleProducts} columns={baseColumns} />
      </KalaaProvider>,
    );

    expect(screen.getByRole("searchbox", { name: "तालिका में खोजें" })).toBeInTheDocument();
    expect(screen.getByRole("navigation", { name: "तालिका पेज नेविगेशन" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "पहला पेज" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "आख़िरी पेज" })).toBeInTheDocument();
    expect(screen.getByText("1–5, कुल 5")).toBeInTheDocument();
  });

  it("handles 5,000 rows client-side smoothly", async () => {
    const user = userEvent.setup();
    const bigRows: Product[] = Array.from({ length: 5000 }, (_, idx) => ({
      id: `sku-${idx + 1}`,
      name: `SKU Item ${idx + 1}`,
      category: idx % 2 === 0 ? "Beverages" : "Grains",
      price: (idx * 37) % 1000,
      stock: idx % 200,
    }));

    render(<DataGrid caption="Large catalog" rows={bigRows} columns={baseColumns} searchDebounceMs={0} />);

    expect(screen.getByText("1–10 of 5000")).toBeInTheDocument();
    expect(screen.getByText("Page 1 of 500")).toBeInTheDocument();

    const search = screen.getByRole("searchbox", { name: "Search table" });
    await user.type(search, "SKU Item 4999");
    expect(screen.getByText("1–1 of 1")).toBeInTheDocument();
    expect(screen.getByText("SKU Item 4999")).toBeInTheDocument();
  });

  it("supports multiSort={false}, paginated={false}, searchable={false}, clear button, and horizontal scroll edges", async () => {
    const user = userEvent.setup();
    const { rerender } = render(
      <DataGrid
        caption="Configured table"
        rows={sampleProducts}
        columns={baseColumns}
        multiSort={false}
        paginated={false}
        searchDebounceMs={0}
      />,
    );

    // No pagination footer when paginated={false}
    expect(screen.queryByRole("navigation")).not.toBeInTheDocument();

    // Shift+click does not accumulate when multiSort={false}
    const priceBtn = within(screen.getByRole("columnheader", { name: /Price/i })).getByRole("button");
    const stockBtn = within(screen.getByRole("columnheader", { name: /Stock/i })).getByRole("button");
    await user.click(priceBtn);
    fireEvent.click(stockBtn, { shiftKey: true });
    expect(screen.getByRole("columnheader", { name: /Price/i })).toHaveAttribute("aria-sort", "none");
    expect(screen.getByRole("columnheader", { name: /Stock/i })).toHaveAttribute("aria-sort", "ascending");

    // Clear search button clears immediately
    const searchBox = screen.getByRole("searchbox", { name: "Search table" });
    await user.type(searchBox, "Tea");
    expect(screen.getAllByRole("row")).toHaveLength(2);
    await user.click(screen.getByRole("button", { name: "Clear search" }));
    expect(searchBox).toHaveValue("");
    expect(screen.getAllByRole("row")).toHaveLength(6);

    // searchable={false} hides searchbox while keeping toolbar
    const pinnedCols: DataGridColumn<Product>[] = [
      { id: "id", header: "ID", accessor: "id", pin: "start", width: 80 },
      { id: "name", header: "Product", accessor: "name", width: 300 },
      { id: "stock", header: "Stock", accessor: "stock", pin: "end", width: 100 },
    ];
    rerender(
      <DataGrid
        caption="Pinned scroll test"
        rows={sampleProducts}
        columns={pinnedCols}
        searchable={false}
        toolbar={<Button size="sm">Refresh</Button>}
      />,
    );
    expect(screen.queryByRole("searchbox")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Refresh" })).toBeInTheDocument();

    // Simulate horizontal scroll metrics to verify data-scrolled-start / data-scrolled-end
    const region = screen.getByRole("region", { name: "Pinned scroll test" });
    Object.defineProperty(region, "scrollWidth", { value: 600, configurable: true });
    Object.defineProperty(region, "clientWidth", { value: 300, configurable: true });
    Object.defineProperty(region, "scrollLeft", { value: 120, writable: true, configurable: true });
    fireEvent.scroll(region);
    expect(region).toHaveAttribute("data-scrolled-start", "true");
    expect(region).toHaveAttribute("data-scrolled-end", "true");

    region.scrollLeft = 300;
    fireEvent.scroll(region);
    expect(region).toHaveAttribute("data-scrolled-start", "true");
    expect(region).not.toHaveAttribute("data-scrolled-end");
  });
});
