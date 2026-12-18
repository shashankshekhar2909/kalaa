import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test("searches, sorts (single and multi-sort), and paginates DataGrid", async ({ page }) => {
  await page.goto("/iframe.html?id=components-datagrid--basic&viewMode=story");
  const table = page.getByRole("table", { name: "Catalog inventory" });
  await expect(table).toBeVisible();
  await expect(page.getByText("1–5 of 12")).toBeVisible();

  // Sort ascending -> descending -> none via keyboard
  const priceHeader = table.getByRole("columnheader", { name: /Price/i });
  const priceBtn = priceHeader.getByRole("button");
  await priceBtn.focus();
  await priceBtn.press("Enter");
  await expect(priceHeader).toHaveAttribute("aria-sort", "ascending");
  await expect(table.getByRole("row").nth(1)).toContainText("Stone-ground Ragi Flour");

  // Shift+click adds secondary sort
  const stockHeader = table.getByRole("columnheader", { name: /Stock/i });
  await stockHeader.getByRole("button").click({ modifiers: ["Shift"] });
  await expect(priceHeader).toHaveAttribute("aria-sort", "ascending");
  await expect(stockHeader).toHaveAttribute("aria-sort", "ascending");

  // Plain click cycles Price to descending
  await priceBtn.click();
  await expect(priceHeader).toHaveAttribute("aria-sort", "descending");
  await expect(table.getByRole("row").nth(1)).toContainText("Aged Basmati Rice");

  // Pagination: Next -> Last -> First
  await page.getByRole("button", { name: "Next page" }).click();
  await expect(page.getByText("6–10 of 12")).toBeVisible();
  await page.getByRole("button", { name: "Last page" }).click();
  await expect(page.getByText("11–12 of 12")).toBeVisible();

  // Search resets to page 1 and matches diacritics
  const search = page.getByRole("searchbox", { name: "Search table" });
  await search.fill("cafe");
  await expect(page.getByText("1–1 of 1")).toBeVisible();
  await expect(table.getByRole("row").nth(1)).toContainText("Café Chikmagalur Roast");

  // Clear search restores rows
  await page.getByRole("button", { name: "Clear search" }).click();
  await expect(page.getByText("1–5 of 12")).toBeVisible();
});

test("pins start/end columns with logical sticky offsets and scrolled edge markers", async ({ page }) => {
  await page.goto("/iframe.html?id=components-datagrid--pinned-columns-wide&viewMode=story");
  const region = page.getByRole("region", { name: "Warehouse stock ledger" });
  await expect(region).toBeVisible();
  await expect(region).toHaveAttribute("tabindex", "0");

  // Before horizontal scroll: scrolled-end is active, scrolled-start is not
  await expect(region).toHaveAttribute("data-scrolled-end", "true");
  await expect(region).not.toHaveAttribute("data-scrolled-start", "true");

  // Second start-pinned column has a positive computed insetInlineStart matching first column width
  const productHeader = region.getByRole("columnheader", { name: /Product/i });
  const stickyMetrics = await productHeader.evaluate((el) => {
    const cs = getComputedStyle(el);
    return { position: cs.position, insetInlineStart: Number.parseFloat(cs.insetInlineStart) };
  });
  expect(stickyMetrics.position).toBe("sticky");
  expect(stickyMetrics.insetInlineStart).toBeGreaterThan(80);

  // Scroll horizontally via keyboard / scrollLeft and verify data-scrolled-start activates
  await region.evaluate((el) => {
    el.scrollLeft = 160;
  });
  await expect(region).toHaveAttribute("data-scrolled-start", "true");
});

test("applies scroll-padding and keeps focused controls uncovered while tabbing a scrolled-right grid", async ({
  page,
}) => {
  await page.goto("/iframe.html?id=components-datagrid--pinned-columns-wide&viewMode=story");
  const region = page.getByRole("region", { name: "Warehouse stock ledger" });
  await expect(region).toBeVisible();

  const padMetrics = await region.evaluate((el) => {
    const cs = getComputedStyle(el);
    return {
      inlineStart: Number.parseFloat(cs.scrollPaddingInlineStart),
      inlineEnd: Number.parseFloat(cs.scrollPaddingInlineEnd),
      top: Number.parseFloat(cs.scrollPaddingTop),
    };
  });
  expect(padMetrics.inlineStart).toBeGreaterThan(250);
  expect(padMetrics.inlineEnd).toBeGreaterThan(100);
  expect(padMetrics.top).toBeGreaterThan(20);

  // Scroll right so early unpinned columns sit behind start-pinned columns
  await region.evaluate((el) => {
    el.scrollLeft = 420;
  });
  await expect(region).toHaveAttribute("data-scrolled-start", "true");

  // Tab across all header sort buttons and assert the focused element is never obscured
  const headerButtons = region.locator("thead button");
  const btnCount = await headerButtons.count();
  expect(btnCount).toBeGreaterThanOrEqual(6);

  await headerButtons.first().focus();
  for (let i = 1; i < btnCount; i++) {
    await page.keyboard.press("Tab");
    const uncovered = await page.evaluate(() => {
      const active = document.activeElement as HTMLElement | null;
      if (!active) return { ok: false, reason: "no active element" };
      const rect = active.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const hit = document.elementFromPoint(cx, cy);
      const ok = hit !== null && (hit === active || active.contains(hit));
      return {
        ok,
        activeText: active.textContent?.trim(),
        hitTag: hit?.tagName,
        hitText: hit?.textContent?.trim(),
      };
    });
    expect(uncovered.ok, JSON.stringify(uncovered)).toBe(true);
  }
});

test("supports multi-sort via Shift+Enter and the toolbar Sort popover", async ({ page }) => {
  await page.goto("/iframe.html?id=components-datagrid--basic&viewMode=story");
  const table = page.getByRole("table", { name: "Catalog inventory" });
  await expect(table).toBeVisible();

  // Keyboard Shift+Enter adds multi-sort keys and exposes priority in accessible name
  const priceBtn = table.getByRole("columnheader", { name: /Price/i }).getByRole("button");
  const stockBtn = table.getByRole("columnheader", { name: /Stock/i }).getByRole("button");
  await priceBtn.focus();
  await priceBtn.press("Enter");
  await stockBtn.focus();
  await stockBtn.press("Shift+Enter");
  await expect(table.getByRole("columnheader", { name: /Price.*sort priority 1/i })).toHaveAttribute(
    "aria-sort",
    "ascending",
  );
  await expect(table.getByRole("columnheader", { name: /Stock.*sort priority 2/i })).toHaveAttribute(
    "aria-sort",
    "ascending",
  );

  // Open toolbar Sort popover and clear sort without keyboard modifiers
  await page.getByRole("button", { name: "Sort (2)" }).click();
  await page.getByRole("button", { name: "Clear sort" }).click();
  await expect(table.getByRole("columnheader", { name: /Price/i })).toHaveAttribute("aria-sort", "none");
});

test("expands individual rows and all rows via header toggle", async ({ page }) => {
  await page.goto("/iframe.html?id=components-datagrid--expandable&viewMode=story");
  await expect(page.getByText(/Kachi ghani single-press batch/)).toBeVisible();

  // Collapse first row
  await page.getByRole("button", { name: "Collapse row Cold-pressed Mustard Oil" }).click();
  await expect(page.getByText(/Kachi ghani single-press batch/)).toHaveCount(0);

  // Expand all rows
  await page.getByRole("button", { name: "Expand all rows" }).click();
  await expect(page.getByText(/Medium-dark arabica beans/)).toBeVisible();
  await expect(page.getByRole("button", { name: "Collapse all rows" })).toHaveAttribute(
    "aria-expanded",
    "true",
  );
});

test("renders RTL layout with logical pinned columns", async ({ page }) => {
  await page.goto("/iframe.html?id=components-datagrid--rtl-layout&viewMode=story");
  const region = page.getByRole("region", { name: "RTL pinned and expandable ledger" });
  await expect(region).toBeVisible();
  await expect(region.locator("xpath=ancestor::*[@dir='rtl'][1]")).toHaveAttribute("dir", "rtl");
  await expect(region).toHaveAttribute("data-scrolled-end", "true");
});

test("passes WCAG 2.2 AA axe across accents, soft shape, dark mode, and Hindi locale", async ({ page }) => {
  const combos = [
    "theme:light;accent:geru;shape:soft",
    "theme:dark;accent:mayur;shape:soft",
    "theme:light;accent:neel;locale:hi;dir:ltr",
  ];

  for (const globals of combos) {
    await page.goto(`/iframe.html?id=components-datagrid--basic&viewMode=story&globals=${globals}`);
    await page.waitForSelector("#storybook-root > *");
    await page.evaluate(() => document.fonts.ready);
    const axe = await new AxeBuilder({ page })
      .include("#storybook-root")
      .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
      .analyze();
    expect(
      axe.violations.map((v) => `${v.id}: ${v.nodes.length} node(s)`),
      globals,
    ).toEqual([]);
  }
});
