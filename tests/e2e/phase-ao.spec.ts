import { test, expect } from "@playwright/test";

// Phase AO — Visual Look Studio Design Parity (tests 659–678)

async function loadVisual(page: import("@playwright/test").Page) {
  await page.goto("/");
  await page.waitForFunction(() => (globalThis as Record<string, unknown>).__cinemaInvokeReady === true);
  await page.getByTestId("nav-visual").click();
  await expect(page.getByTestId("visual-look-studio")).toBeVisible({ timeout: 5000 });
}

// 659 — page hydrates on visual navigate
test("659 visual hydrates on navigate", async ({ page }) => {
  await loadVisual(page);
  await expect(page).toHaveURL("/");
});

// 660 — visual-look-studio wrapper is visible
test("660 visual-look-studio visible", async ({ page }) => {
  await loadVisual(page);
  await expect(page.getByTestId("visual-look-studio")).toBeVisible();
});

// 661 — KPI bar is visible
test("661 visual-look-kpis visible", async ({ page }) => {
  await loadVisual(page);
  await expect(page.getByTestId("visual-look-kpis")).toBeVisible();
});

// 662 — search input is present
test("662 visual-look-search present", async ({ page }) => {
  await loadVisual(page);
  await expect(page.getByTestId("visual-look-search")).toBeVisible();
});

// 663 — filter controls are present
test("663 visual-look-filter present", async ({ page }) => {
  await loadVisual(page);
  await expect(page.getByTestId("visual-look-filter")).toBeVisible();
});

// 664 — grid is present with at least one card
test("664 visual-look-grid has cards", async ({ page }) => {
  await loadVisual(page);
  await expect(page.getByTestId("visual-look-grid")).toBeVisible();
  await expect(page.getByTestId("visual-look-card").first()).toBeVisible();
});

// 665 — first visual card is visible
test("665 first visual-look-card visible", async ({ page }) => {
  await loadVisual(page);
  await expect(page.getByTestId("visual-look-card").first()).toBeVisible();
});

// 666 — status pill appears on a card
test("666 visual-look-status-pill on card", async ({ page }) => {
  await loadVisual(page);
  await expect(page.getByTestId("visual-look-status-pill").first()).toBeVisible();
});

// 667 — progress bar appears on a card
test("667 visual-look-progress on card", async ({ page }) => {
  await loadVisual(page);
  await expect(page.getByTestId("visual-look-progress").first()).toBeVisible();
});

// 668 — thumbnail visible on shot-framing card
test("668 visual-look-thumb visible", async ({ page }) => {
  await loadVisual(page);
  await expect(page.getByTestId("visual-look-thumb").first()).toBeVisible();
});

// 669 — route tag visible on shot-framing card
test("669 visual-look-route-tag visible", async ({ page }) => {
  await loadVisual(page);
  await expect(page.getByTestId("visual-look-route-tag").first()).toBeVisible();
});

// 670 — inspector shows idle state before selection
test("670 visual-look-inspector idle state", async ({ page }) => {
  await loadVisual(page);
  await expect(page.getByTestId("visual-look-inspector")).toBeVisible();
});

// 671 — clicking a card updates the inspector
test("671 click card opens visual-look-inspector", async ({ page }) => {
  await loadVisual(page);
  await page.getByTestId("visual-look-card").first().getByRole("button").first().click();
  const inspector = page.getByTestId("visual-look-inspector");
  await expect(inspector).toBeVisible();
  await expect(inspector.getByTestId("visual-look-safe-action")).toBeVisible();
});

// 672 — inspector safe-action is enabled
test("672 inspector safe-action is enabled", async ({ page }) => {
  await loadVisual(page);
  await page.getByTestId("visual-look-card").first().getByRole("button").first().click();
  const inspector = page.getByTestId("visual-look-inspector");
  await expect(inspector.getByTestId("visual-look-safe-action")).toBeEnabled();
});

// 673 — card footer safe-action is enabled
test("673 card footer safe-action is enabled", async ({ page }) => {
  await loadVisual(page);
  await expect(page.getByTestId("visual-look-safe-action").first()).toBeEnabled();
});

// 674 — search no-match shows empty state
test("674 search no-match shows visual-look-empty", async ({ page }) => {
  await loadVisual(page);
  await page.getByTestId("visual-look-search").fill("zzznomatch");
  await expect(page.getByTestId("visual-look-empty")).toBeVisible();
});

// 675 — clearing search restores the grid
test("675 clear search restores grid", async ({ page }) => {
  await loadVisual(page);
  await page.getByTestId("visual-look-search").fill("zzznomatch");
  await expect(page.getByTestId("visual-look-empty")).toBeVisible();
  await page.getByTestId("visual-look-search").fill("");
  await expect(page.getByTestId("visual-look-card").first()).toBeVisible();
});

// 676 — filter "ready" reduces or equals full count
test("676 filter ready reduces cards", async ({ page }) => {
  await loadVisual(page);
  const allCount = await page.getByTestId("visual-look-card").count();
  await page.getByTestId("visual-look-filter").getByText("Ready").click();
  const readyCount = await page.getByTestId("visual-look-card").count();
  expect(readyCount).toBeLessThanOrEqual(allCount);
});

// 677 — filter "all" restores full card list
test("677 filter all restores full grid", async ({ page }) => {
  await loadVisual(page);
  const before = await page.getByTestId("visual-look-card").count();
  await page.getByTestId("visual-look-filter").getByText("Ready").click();
  await page.getByTestId("visual-look-filter").getByText("All").click();
  const after = await page.getByTestId("visual-look-card").count();
  expect(after).toBe(before);
});

// 678 — "Generate Stills" button is disabled
test("678 Generate Stills button is disabled", async ({ page }) => {
  await loadVisual(page);
  await expect(page.getByRole("button", { name: "Generate Stills" })).toBeDisabled();
});
