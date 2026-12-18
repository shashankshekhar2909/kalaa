import { expect, test } from "@playwright/test";

test("ScatterChart: zoom buttons, keyboard navigation/zoom, and Ctrl+wheel vs plain wheel page scroll", async ({
  page,
}) => {
  await page.goto("/iframe.html?id=charts-d3-scatterchart--service-latency-bubbles&viewMode=story");
  const svg = page.getByRole("img", { name: /Service latency vs error rate/i });
  await expect(svg).toBeVisible();

  const zoomInBtn = page.getByRole("button", { name: "Zoom in" });
  const zoomOutBtn = page.getByRole("button", { name: "Zoom out" });
  const resetBtn = page.getByRole("button", { name: "Reset zoom" });
  await expect(resetBtn).toBeDisabled();

  // Zoom buttons
  await zoomInBtn.click();
  await expect(resetBtn).toBeEnabled();
  await resetBtn.click();
  await expect(resetBtn).toBeDisabled();
  await zoomOutBtn.click();
  await expect(resetBtn).toBeEnabled();
  await resetBtn.click();
  await expect(resetBtn).toBeDisabled();

  // Keyboard navigation + keyboard zoom shortcuts (+ / 0) + Escape
  const firstPoint = page.locator(".kl-chart__hit--point").first();
  await firstPoint.focus();
  await expect(page.getByRole("tooltip")).toBeVisible();
  await page.keyboard.press("ArrowRight");
  await expect(page.locator(".kl-chart__hit--point").nth(1)).toBeFocused();
  await page.keyboard.press("+");
  await expect(resetBtn).toBeEnabled();
  await page.keyboard.press("0");
  await expect(resetBtn).toBeDisabled();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("tooltip")).toHaveCount(0);

  // Plain wheel scrolls the page without zooming; Ctrl+wheel zooms without scrolling
  await page.evaluate(() => {
    const spacer = document.createElement("div");
    spacer.style.height = "1600px";
    document.body.appendChild(spacer);
    window.scrollTo(0, 0);
  });

  const box = await svg.boundingBox();
  expect(box).not.toBeNull();
  await page.mouse.move(box!.x + box!.width / 2, box!.y + box!.height / 2);

  await page.mouse.wheel(0, 260);
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
  await expect(resetBtn).toBeDisabled();

  await page.evaluate(() => window.scrollTo(0, 0));
  const boxTop = await svg.boundingBox();
  await page.mouse.move(boxTop!.x + boxTop!.width / 2, boxTop!.y + boxTop!.height / 2);
  await page.keyboard.down("Control");
  await page.mouse.wheel(0, -180);
  await page.keyboard.up("Control");

  await expect(resetBtn).toBeEnabled();
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
});

test("ForceGraph: roving tabindex, arrow keys, Pause/Resume control, reduced motion, and Ctrl+wheel vs plain wheel", async ({
  page,
}) => {
  await page.goto("/iframe.html?id=charts-d3-forcegraph--directed-dependencies&viewMode=story");
  const svg = page.getByRole("group", { name: /Service dependency topology/i });
  await expect(svg).toBeVisible();

  // Roving tabindex: exactly one tabbable node
  await expect(page.locator('.kl-d3-force__node[tabindex="0"]')).toHaveCount(1);

  const firstNode = page.locator(".kl-d3-force__node").first();
  await firstNode.focus();
  await expect(firstNode).toBeFocused();
  await expect(page.getByRole("tooltip")).toBeVisible();

  // ArrowRight moves focus to a neighbour/next node and updates roving tabindex
  await page.keyboard.press("ArrowRight");
  await expect(firstNode).not.toBeFocused();
  await expect(firstNode).toHaveAttribute("tabindex", "-1");
  const nextFocused = page.locator('.kl-d3-force__node[tabindex="0"]').first();
  await expect(nextFocused).toBeFocused();

  // Enter pins/selects the focused node
  await page.keyboard.press("Enter");
  await expect(nextFocused).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("tooltip")).toHaveCount(0);

  // Pause/Resume control toggles aria-pressed
  const pauseBtn = page.getByRole("button", { name: "Pause simulation" });
  await expect(pauseBtn).toHaveAttribute("aria-pressed", "false");
  await pauseBtn.click();
  const resumeBtn = page.getByRole("button", { name: "Resume simulation" });
  await expect(resumeBtn).toHaveAttribute("aria-pressed", "true");
  await resumeBtn.click();
  await expect(pauseBtn).toHaveAttribute("aria-pressed", "false");

  // Zoom buttons & Ctrl+wheel vs plain wheel
  const resetBtn = page.getByRole("button", { name: "Reset zoom" });
  await expect(resetBtn).toBeDisabled();
  await page.getByRole("button", { name: "Zoom in" }).click();
  await expect(resetBtn).toBeEnabled();
  await resetBtn.click();
  await expect(resetBtn).toBeDisabled();

  await page.evaluate(() => {
    const spacer = document.createElement("div");
    spacer.style.height = "1600px";
    document.body.appendChild(spacer);
    window.scrollTo(0, 0);
  });

  const box = await svg.boundingBox();
  expect(box).not.toBeNull();
  await page.mouse.move(box!.x + box!.width / 2, box!.y + box!.height / 2);
  await page.mouse.wheel(0, 260);
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
  await expect(resetBtn).toBeDisabled();

  await page.evaluate(() => window.scrollTo(0, 0));
  const boxTop = await svg.boundingBox();
  await page.mouse.move(boxTop!.x + boxTop!.width / 2, boxTop!.y + boxTop!.height / 2);
  await page.keyboard.down("Control");
  await page.mouse.wheel(0, -180);
  await page.keyboard.up("Control");
  await expect(resetBtn).toBeEnabled();

  // Reduced motion hides Pause/Resume button
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(page.getByRole("button", { name: /Pause simulation|Resume simulation/i })).toHaveCount(0);
});

test("Treemap: keyboard drill-down with Enter, Backspace to step up, and Escape to dismiss tooltip", async ({
  page,
}) => {
  await page.goto("/iframe.html?id=charts-d3-treemap--cloud-spend-hierarchy&viewMode=story");
  const firstTile = page.locator(".kl-d3-treemap__hit").first();
  await expect(firstTile).toBeVisible();

  await firstTile.focus();
  await expect(page.getByRole("tooltip")).toBeVisible();

  await page.keyboard.press("Escape");
  await expect(page.getByRole("tooltip")).toHaveCount(0);

  await page.keyboard.press("Enter");
  await expect(page.getByRole("button", { name: "Up one level" })).toBeVisible();

  const zoomedTile = page.locator(".kl-d3-treemap__hit").first();
  await zoomedTile.focus();
  await page.keyboard.press("Backspace");
  await expect(page.getByRole("button", { name: "Up one level" })).toHaveCount(0);
});
