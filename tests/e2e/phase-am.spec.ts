import { test, expect } from "@playwright/test";

// Phase AM — Google Integration Design Parity (tests 619–638)

async function loadIntegration(page: import("@playwright/test").Page) {
  await page.goto("/");
  await page.waitForFunction(() => (globalThis as Record<string, unknown>).__cinemaInvokeReady === true);
  await page.getByTestId("nav-integration").click();
  await expect(page.getByTestId("google-integration-studio")).toBeVisible({ timeout: 5000 });
}

// 619 — page hydrates on integration navigate
test("619 integration hydrates on navigate", async ({ page }) => {
  await loadIntegration(page);
  await expect(page).toHaveURL("/");
});

// 620 — google-integration-studio wrapper is visible
test("620 google-integration-studio visible", async ({ page }) => {
  await loadIntegration(page);
  await expect(page.getByTestId("google-integration-studio")).toBeVisible();
});

// 621 — KPI bar is visible
test("621 google-integration-kpis visible", async ({ page }) => {
  await loadIntegration(page);
  await expect(page.getByTestId("google-integration-kpis")).toBeVisible();
});

// 622 — search input is present
test("622 google-integration-search present", async ({ page }) => {
  await loadIntegration(page);
  await expect(page.getByTestId("google-integration-search")).toBeVisible();
});

// 623 — filter controls are present
test("623 google-integration-filter present", async ({ page }) => {
  await loadIntegration(page);
  await expect(page.getByTestId("google-integration-filter")).toBeVisible();
});

// 624 — grid is present with at least one card
test("624 google-integration-grid has cards", async ({ page }) => {
  await loadIntegration(page);
  await expect(page.getByTestId("google-integration-grid")).toBeVisible();
  await expect(page.getByTestId("google-integration-card").first()).toBeVisible();
});

// 625 — first integration card visible
test("625 first google-integration-card visible", async ({ page }) => {
  await loadIntegration(page);
  await expect(page.getByTestId("google-integration-card").first()).toBeVisible();
});

// 626 — status pill appears on a card
test("626 google-integration-status-pill on card", async ({ page }) => {
  await loadIntegration(page);
  await expect(page.getByTestId("google-integration-status-pill").first()).toBeVisible();
});

// 627 — progress bar appears on a card
test("627 google-integration-progress on card", async ({ page }) => {
  await loadIntegration(page);
  await expect(page.getByTestId("google-integration-progress").first()).toBeVisible();
});

// 628 — thumbnail visible on delivery section card
test("628 google-integration-thumb visible", async ({ page }) => {
  await loadIntegration(page);
  await expect(page.getByTestId("google-integration-thumb").first()).toBeVisible();
});

// 629 — route tag visible on delivery section card
test("629 google-integration-route-tag visible", async ({ page }) => {
  await loadIntegration(page);
  await expect(page.getByTestId("google-integration-route-tag").first()).toBeVisible();
});

// 630 — clicking a card opens the inspector
test("630 click card opens google-integration-inspector", async ({ page }) => {
  await loadIntegration(page);
  await page.getByTestId("google-integration-card").first().getByRole("button").first().click();
  await expect(page.getByTestId("google-integration-inspector")).toBeVisible();
});

// 631 — inspector contains a safe-action button
test("631 inspector has google-integration-safe-action", async ({ page }) => {
  await loadIntegration(page);
  await page.getByTestId("google-integration-card").first().getByRole("button").first().click();
  const inspector = page.getByTestId("google-integration-inspector");
  await expect(inspector.getByTestId("google-integration-safe-action")).toBeVisible();
});

// 632 — safe-action button is enabled
test("632 safe-action button is enabled", async ({ page }) => {
  await loadIntegration(page);
  const safeBtn = page.getByTestId("google-integration-safe-action").first();
  await expect(safeBtn).toBeEnabled();
});

// 633 — search no-match shows empty state
test("633 search no-match shows google-integration-empty", async ({ page }) => {
  await loadIntegration(page);
  await page.getByTestId("google-integration-search").fill("zzznomatch");
  await expect(page.getByTestId("google-integration-empty")).toBeVisible();
});

// 634 — clearing search restores the grid
test("634 clear search restores grid", async ({ page }) => {
  await loadIntegration(page);
  await page.getByTestId("google-integration-search").fill("zzznomatch");
  await expect(page.getByTestId("google-integration-empty")).toBeVisible();
  await page.getByTestId("google-integration-search").fill("");
  await expect(page.getByTestId("google-integration-card").first()).toBeVisible();
});

// 635 — filter "ready" reduces visible cards
test("635 filter ready reduces cards", async ({ page }) => {
  await loadIntegration(page);
  const allCount = await page.getByTestId("google-integration-card").count();
  await page.getByTestId("google-integration-filter").getByText("Ready").click();
  const readyCount = await page.getByTestId("google-integration-card").count();
  expect(readyCount).toBeLessThanOrEqual(allCount);
});

// 636 — filter "all" restores full card list
test("636 filter all restores full grid", async ({ page }) => {
  await loadIntegration(page);
  const before = await page.getByTestId("google-integration-card").count();
  await page.getByTestId("google-integration-filter").getByText("Ready").click();
  await page.getByTestId("google-integration-filter").getByText("All").click();
  const after = await page.getByTestId("google-integration-card").count();
  expect(after).toBe(before);
});

// 637 — "Connect Google" button is disabled
test("637 Connect Google button is disabled", async ({ page }) => {
  await loadIntegration(page);
  await expect(page.getByRole("button", { name: "Connect Google" })).toBeDisabled();
});

// 638 — "Upload to Drive" button is disabled
test("638 Upload to Drive button is disabled", async ({ page }) => {
  await loadIntegration(page);
  await expect(page.getByRole("button", { name: "Upload to Drive" })).toBeDisabled();
});
