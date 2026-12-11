import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";
import { readFileSync } from "node:fs";

// Storybook's a11y addon runs axe in the same page; wait for it instead of failing with "Axe is already running".
async function scan(page: Page, scope: string) {
  for (let attempt = 0; ; attempt++) {
    try {
      return await new AxeBuilder({ page })
        .include(scope)
        .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
        .analyze();
    } catch (error) {
      if (attempt >= 10 || !String(error).includes("already running")) throw error;
      await page.waitForTimeout(300);
    }
  }
}

const index = JSON.parse(readFileSync("apps/storybook/storybook-static/index.json", "utf8"));
const stories = Object.values(index.entries as Record<string, { id: string; type: string }>).filter(
  (e) => e.type === "story",
);

// The two chart legends are tiny (about 5k pixels), so 54 anti-aliased pixels differ by 1% between this machine and the CI runner.
const looseStories = new Set(["charts-chartlegend--swatch-legend", "charts-chartlegend--marker-legend"]);

async function check(page: Page, id: string, globals: string, name: string, scope = "#storybook-root") {
  test.info().annotations.push({ type: "scan" });
  await page.goto(`/iframe.html?id=${id}&viewMode=story&globals=${globals}`);
  await page.waitForSelector("#storybook-root > *");
  if (scope === "body") await expect(page.getByRole("dialog")).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  const axe = await scan(page, scope);
  expect(axe.violations.map((v) => `${v.id}: ${v.nodes.length} node(s)`)).toEqual([]);
  // The dialog is a fixed-position portal, so its element box is not the visual area: capture the viewport.
  if (scope === "body") await expect(page).toHaveScreenshot(name);
  else
    await expect(page.locator(scope)).toHaveScreenshot(
      name,
      looseStories.has(id) ? { maxDiffPixelRatio: 0.02 } : undefined,
    );
}

// Full matrix: every story, square shape, Neel, light and dark.
for (const story of stories) {
  for (const theme of ["light", "dark"] as const) {
    test(`${story.id} (${theme})`, async ({ page }) => {
      await check(page, story.id, `theme:${theme};accent:neel`, `${story.id}-${theme}.png`);
    });
  }
}

// Smoke subset: the soft shape and the other two accents, light and dark.
const smoke = [
  "components-button--primary",
  "components-card--default",
  "components-field--with-hint",
  "components-dialog--default",
  "examples-product-editor--default",
];
const variants = [
  { name: "soft-neel", globals: "accent:neel;shape:soft" },
  { name: "square-geru", globals: "accent:geru" },
  { name: "square-mayur", globals: "accent:mayur" },
];
for (const id of smoke) {
  test(`smoke story exists: ${id}`, () => {
    expect(stories.map((s) => s.id)).toContain(id);
  });
  for (const variant of variants)
    for (const theme of ["light", "dark"] as const)
      test(`${id} (${variant.name}, ${theme})`, async ({ page }) => {
        await check(page, id, `theme:${theme};${variant.globals}`, `${id}-${variant.name}-${theme}.png`);
      });
}

// Locale smoke subset: Hindi and expanded pseudo strings in both directions, light only.
for (const id of smoke) {
  for (const variant of [
    { name: "en-XA", lang: "en-XA", dir: "ltr" },
    { name: "rtl-en-XA", lang: "en-XA", dir: "rtl" },
    { name: "hi", lang: "hi", dir: "ltr" },
  ]) {
    test(`locale smoke: ${id} (${variant.name}, light)`, async ({ page }) => {
      const scope = id === "components-dialog--default" ? "body" : "#storybook-root";
      await check(
        page,
        id,
        `theme:light;dir:${variant.dir};locale:${variant.lang}`,
        `${id}-${variant.name}-light.png`,
        scope,
      );
      await expect(page.locator("html")).toHaveAttribute("lang", variant.lang);
      await expect(page.locator("html")).toHaveAttribute("dir", variant.dir);
    });
  }
}

test("locale smoke: foundations-localisation--overview (hi, light)", async ({ page }) => {
  await check(
    page,
    "foundations-localisation--overview",
    "theme:light;dir:ltr;locale:hi",
    "foundations-localisation--overview-hi-light.png",
  );
  await expect(page.getByRole("button", { name: "अगला" })).toBeVisible();
});
