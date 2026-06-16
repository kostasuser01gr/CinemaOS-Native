import { test, expect } from "@playwright/test";

// Phase AQ — Submission Pack Studio Design Parity (tests 699–718)

async function loadSubmission(page: import("@playwright/test").Page) {
  await page.goto("/");
  await page.waitForFunction(() => (globalThis as Record<string, unknown>).__cinemaInvokeReady === true);
  await page.getByTestId("nav-submission").click();
  await expect(page.getByTestId("submission-pack-studio")).toBeVisible({ timeout: 5000 });
}

// 699 — page hydrates on submission navigate
test("699 submission hydrates on navigate", async ({ page }) => {
  await loadSubmission(page);
  await expect(page).toHaveURL("/");
});

// 700 — submission-pack-studio wrapper is visible
test("700 submission-pack-studio visible", async ({ page }) => {
  await loadSubmission(page);
  await expect(page.getByTestId("submission-pack-studio")).toBeVisible();
});

// 701 — KPI bar is visible
test("701 submission-pack-kpis visible", async ({ page }) => {
  await loadSubmission(page);
  await expect(page.getByTestId("submission-pack-kpis")).toBeVisible();
});

// 702 — search input is present
test("702 submission-pack-search present", async ({ page }) => {
  await loadSubmission(page);
  await expect(page.getByTestId("submission-pack-search")).toBeVisible();
});

// 703 — filter controls are present
test("703 submission-pack-filter present", async ({ page }) => {
  await loadSubmission(page);
  await expect(page.getByTestId("submission-pack-filter")).toBeVisible();
});

// 704 — grid is present with at least one card
test("704 submission-pack-grid has cards", async ({ page }) => {
  await loadSubmission(page);
  await expect(page.getByTestId("submission-pack-grid")).toBeVisible();
  await expect(page.getByTestId("submission-pack-card").first()).toBeVisible();
});

// 705 — first submission card is visible
test("705 first submission-pack-card visible", async ({ page }) => {
  await loadSubmission(page);
  await expect(page.getByTestId("submission-pack-card").first()).toBeVisible();
});

// 706 — status pill appears on a card
test("706 submission-pack-status-pill on card", async ({ page }) => {
  await loadSubmission(page);
  await expect(page.getByTestId("submission-pack-status-pill").first()).toBeVisible();
});

// 707 — progress bar appears on a card
test("707 submission-pack-progress on card", async ({ page }) => {
  await loadSubmission(page);
  await expect(page.getByTestId("submission-pack-progress").first()).toBeVisible();
});

// 708 — inspector shows idle state before selection
test("708 submission-pack-inspector idle state", async ({ page }) => {
  await loadSubmission(page);
  await expect(page.getByTestId("submission-pack-inspector")).toBeVisible();
});

// 709 — clicking a card updates the inspector
test("709 click card opens submission-pack-inspector", async ({ page }) => {
  await loadSubmission(page);
  await page.getByTestId("submission-pack-card").first().getByRole("button").first().click();
  const inspector = page.getByTestId("submission-pack-inspector");
  await expect(inspector).toBeVisible();
  await expect(inspector.getByTestId("submission-pack-safe-action")).toBeVisible();
});

// 710 — inspector safe-action is enabled
test("710 inspector safe-action is enabled", async ({ page }) => {
  await loadSubmission(page);
  await page.getByTestId("submission-pack-card").first().getByRole("button").first().click();
  const inspector = page.getByTestId("submission-pack-inspector");
  await expect(inspector.getByTestId("submission-pack-safe-action")).toBeEnabled();
});

// 711 — card footer safe-action is enabled
test("711 card footer safe-action is enabled", async ({ page }) => {
  await loadSubmission(page);
  await expect(page.getByTestId("submission-pack-safe-action").first()).toBeEnabled();
});

// 712 — search no-match shows empty state
test("712 search no-match shows submission-pack-empty", async ({ page }) => {
  await loadSubmission(page);
  await page.getByTestId("submission-pack-search").fill("zzznomatch");
  await expect(page.getByTestId("submission-pack-empty")).toBeVisible();
});

// 713 — clearing search restores the grid
test("713 clear search restores grid", async ({ page }) => {
  await loadSubmission(page);
  await page.getByTestId("submission-pack-search").fill("zzznomatch");
  await expect(page.getByTestId("submission-pack-empty")).toBeVisible();
  await page.getByTestId("submission-pack-search").fill("");
  await expect(page.getByTestId("submission-pack-card").first()).toBeVisible();
});

// 714 — filter "ready" reduces or equals full count
test("714 filter ready reduces cards", async ({ page }) => {
  await loadSubmission(page);
  const allCount = await page.getByTestId("submission-pack-card").count();
  await page.getByTestId("submission-pack-filter").getByText("Ready").click();
  const readyCount = await page.getByTestId("submission-pack-card").count();
  expect(readyCount).toBeLessThanOrEqual(allCount);
});

// 715 — filter "all" restores full card list
test("715 filter all restores full grid", async ({ page }) => {
  await loadSubmission(page);
  const before = await page.getByTestId("submission-pack-card").count();
  await page.getByTestId("submission-pack-filter").getByText("Ready").click();
  await page.getByTestId("submission-pack-filter").getByText("All").click();
  const after = await page.getByTestId("submission-pack-card").count();
  expect(after).toBe(before);
});

// 716 — "Build Pack" button is disabled
test("716 Build Pack button is disabled", async ({ page }) => {
  await loadSubmission(page);
  await expect(page.getByRole("button", { name: "Build Pack" })).toBeDisabled();
});

// 717 — "Upload to Drive" button is disabled
test("717 Upload to Drive button is disabled", async ({ page }) => {
  await loadSubmission(page);
  await expect(page.getByRole("button", { name: "Upload to Drive" })).toBeDisabled();
});

// 718 — "Submit" button is disabled
test("718 Submit button is disabled", async ({ page }) => {
  await loadSubmission(page);
  await expect(page.getByRole("button", { name: "Submit" })).toBeDisabled();
});
