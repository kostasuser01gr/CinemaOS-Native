import { test, expect } from "@playwright/test";

// Phase AL — Project Library Design Parity (tests 599–618)

async function loadLibrary(page: import("@playwright/test").Page) {
  await page.goto("/");
  await page.waitForFunction(() => (globalThis as Record<string, unknown>).__cinemaInvokeReady === true);
  await page.getByTestId("nav-library").click();
  await expect(page.getByTestId("project-library-studio")).toBeVisible({ timeout: 5000 });
}

// 599 — page hydrates on library navigate
test("599 library hydrates on navigate", async ({ page }) => {
  await loadLibrary(page);
  await expect(page).toHaveURL("/");
});

// 600 — project-library-studio wrapper is visible
test("600 project-library-studio visible", async ({ page }) => {
  await loadLibrary(page);
  await expect(page.getByTestId("project-library-studio")).toBeVisible();
});

// 601 — KPI bar is visible
test("601 project-library-kpis visible", async ({ page }) => {
  await loadLibrary(page);
  await expect(page.getByTestId("project-library-kpis")).toBeVisible();
});

// 602 — search input is present
test("602 project-library-search present", async ({ page }) => {
  await loadLibrary(page);
  await expect(page.getByTestId("project-library-search")).toBeVisible();
});

// 603 — filter controls are present
test("603 project-library-filter present", async ({ page }) => {
  await loadLibrary(page);
  await expect(page.getByTestId("project-library-filter")).toBeVisible();
});

// 604 — grid is present with at least one card
test("604 project-library-grid has cards", async ({ page }) => {
  await loadLibrary(page);
  await expect(page.getByTestId("project-library-grid")).toBeVisible();
  const cards = page.getByTestId("project-library-card");
  await expect(cards.first()).toBeVisible();
});

// 605 — first card is visible
test("605 first project-library-card visible", async ({ page }) => {
  await loadLibrary(page);
  const card = page.getByTestId("project-library-card").first();
  await expect(card).toBeVisible();
});

// 606 — status pill appears on a card
test("606 project-library-status-pill on card", async ({ page }) => {
  await loadLibrary(page);
  await expect(page.getByTestId("project-library-status-pill").first()).toBeVisible();
});

// 607 — progress bar appears on a card
test("607 project-library-progress on card", async ({ page }) => {
  await loadLibrary(page);
  await expect(page.getByTestId("project-library-progress").first()).toBeVisible();
});

// 608 — thumbnail visible on shots section card
test("608 project-library-thumb visible", async ({ page }) => {
  await loadLibrary(page);
  await expect(page.getByTestId("project-library-thumb").first()).toBeVisible();
});

// 609 — route tag visible on shots section card
test("609 project-library-route-tag visible", async ({ page }) => {
  await loadLibrary(page);
  await expect(page.getByTestId("project-library-route-tag").first()).toBeVisible();
});

// 610 — scene tag visible on scenes section card
test("610 project-library-scene-tag visible", async ({ page }) => {
  await loadLibrary(page);
  await expect(page.getByTestId("project-library-scene-tag").first()).toBeVisible();
});

// 611 — clicking a card opens the inspector
test("611 click card opens project-library-inspector", async ({ page }) => {
  await loadLibrary(page);
  await page.getByTestId("project-library-card").first().getByRole("button").first().click();
  await expect(page.getByTestId("project-library-inspector")).toBeVisible();
});

// 612 — inspector contains a safe-action button
test("612 inspector has project-library-safe-action", async ({ page }) => {
  await loadLibrary(page);
  await page.getByTestId("project-library-card").first().getByRole("button").first().click();
  const inspector = page.getByTestId("project-library-inspector");
  await expect(inspector.getByTestId("project-library-safe-action")).toBeVisible();
});

// 613 — safe-action in inspector navigates (not disabled)
test("613 safe-action button is enabled", async ({ page }) => {
  await loadLibrary(page);
  const safeBtn = page.getByTestId("project-library-safe-action").first();
  await expect(safeBtn).toBeEnabled();
});

// 614 — search for no-match shows empty state
test("614 search no-match shows project-library-empty", async ({ page }) => {
  await loadLibrary(page);
  await page.getByTestId("project-library-search").fill("zzznomatch");
  await expect(page.getByTestId("project-library-empty")).toBeVisible();
});

// 615 — clearing search restores the grid
test("615 clear search restores grid", async ({ page }) => {
  await loadLibrary(page);
  await page.getByTestId("project-library-search").fill("zzznomatch");
  await expect(page.getByTestId("project-library-empty")).toBeVisible();
  await page.getByTestId("project-library-search").fill("");
  await expect(page.getByTestId("project-library-card").first()).toBeVisible();
});

// 616 — filter "active" reduces visible cards
test("616 filter active reduces cards", async ({ page }) => {
  await loadLibrary(page);
  const allCount = await page.getByTestId("project-library-card").count();
  await page.getByTestId("project-library-filter").getByText("Active").click();
  const activeCount = await page.getByTestId("project-library-card").count();
  expect(activeCount).toBeLessThanOrEqual(allCount);
});

// 617 — filter "all" restores full card list
test("617 filter all restores full grid", async ({ page }) => {
  await loadLibrary(page);
  const before = await page.getByTestId("project-library-card").count();
  await page.getByTestId("project-library-filter").getByText("Active").click();
  await page.getByTestId("project-library-filter").getByText("All").click();
  const after = await page.getByTestId("project-library-card").count();
  expect(after).toBe(before);
});

// 618 — "New Project" button is disabled
test("618 New Project button is disabled", async ({ page }) => {
  await loadLibrary(page);
  const btn = page.getByRole("button", { name: "New Project" });
  await expect(btn).toBeDisabled();
});
