import { test, expect } from "@playwright/test";

// Phase AP — Process Note Studio Design Parity (tests 679–698)

async function loadProcess(page: import("@playwright/test").Page) {
  await page.goto("/");
  await page.waitForFunction(() => (globalThis as Record<string, unknown>).__cinemaInvokeReady === true);
  await page.getByTestId("nav-process").click();
  await expect(page.getByTestId("process-note-studio")).toBeVisible({ timeout: 5000 });
}

// 679 — page hydrates on process navigate
test("679 process hydrates on navigate", async ({ page }) => {
  await loadProcess(page);
  await expect(page).toHaveURL("/");
});

// 680 — process-note-studio wrapper is visible
test("680 process-note-studio visible", async ({ page }) => {
  await loadProcess(page);
  await expect(page.getByTestId("process-note-studio")).toBeVisible();
});

// 681 — KPI bar is visible
test("681 process-note-kpis visible", async ({ page }) => {
  await loadProcess(page);
  await expect(page.getByTestId("process-note-kpis")).toBeVisible();
});

// 682 — search input is present
test("682 process-note-search present", async ({ page }) => {
  await loadProcess(page);
  await expect(page.getByTestId("process-note-search")).toBeVisible();
});

// 683 — filter controls are present
test("683 process-note-filter present", async ({ page }) => {
  await loadProcess(page);
  await expect(page.getByTestId("process-note-filter")).toBeVisible();
});

// 684 — grid is present with at least one card
test("684 process-note-grid has cards", async ({ page }) => {
  await loadProcess(page);
  await expect(page.getByTestId("process-note-grid")).toBeVisible();
  await expect(page.getByTestId("process-note-card").first()).toBeVisible();
});

// 685 — first process card is visible
test("685 first process-note-card visible", async ({ page }) => {
  await loadProcess(page);
  await expect(page.getByTestId("process-note-card").first()).toBeVisible();
});

// 686 — status pill appears on a card
test("686 process-note-status-pill on card", async ({ page }) => {
  await loadProcess(page);
  await expect(page.getByTestId("process-note-status-pill").first()).toBeVisible();
});

// 687 — progress bar appears on a card
test("687 process-note-progress on card", async ({ page }) => {
  await loadProcess(page);
  await expect(page.getByTestId("process-note-progress").first()).toBeVisible();
});

// 688 — inspector shows idle state before selection
test("688 process-note-inspector idle state", async ({ page }) => {
  await loadProcess(page);
  await expect(page.getByTestId("process-note-inspector")).toBeVisible();
});

// 689 — clicking a card updates the inspector
test("689 click card opens process-note-inspector", async ({ page }) => {
  await loadProcess(page);
  await page.getByTestId("process-note-card").first().getByRole("button").first().click();
  const inspector = page.getByTestId("process-note-inspector");
  await expect(inspector).toBeVisible();
  await expect(inspector.getByTestId("process-note-safe-action")).toBeVisible();
});

// 690 — inspector safe-action is enabled
test("690 inspector safe-action is enabled", async ({ page }) => {
  await loadProcess(page);
  await page.getByTestId("process-note-card").first().getByRole("button").first().click();
  const inspector = page.getByTestId("process-note-inspector");
  await expect(inspector.getByTestId("process-note-safe-action")).toBeEnabled();
});

// 691 — card footer safe-action is enabled
test("691 card footer safe-action is enabled", async ({ page }) => {
  await loadProcess(page);
  await expect(page.getByTestId("process-note-safe-action").first()).toBeEnabled();
});

// 692 — search no-match shows empty state
test("692 search no-match shows process-note-empty", async ({ page }) => {
  await loadProcess(page);
  await page.getByTestId("process-note-search").fill("zzznomatch");
  await expect(page.getByTestId("process-note-empty")).toBeVisible();
});

// 693 — clearing search restores the grid
test("693 clear search restores grid", async ({ page }) => {
  await loadProcess(page);
  await page.getByTestId("process-note-search").fill("zzznomatch");
  await expect(page.getByTestId("process-note-empty")).toBeVisible();
  await page.getByTestId("process-note-search").fill("");
  await expect(page.getByTestId("process-note-card").first()).toBeVisible();
});

// 694 — filter "done" reduces or equals full count
test("694 filter done reduces cards", async ({ page }) => {
  await loadProcess(page);
  const allCount = await page.getByTestId("process-note-card").count();
  await page.getByTestId("process-note-filter").getByText("Done").click();
  const doneCount = await page.getByTestId("process-note-card").count();
  expect(doneCount).toBeLessThanOrEqual(allCount);
});

// 695 — filter "all" restores full card list
test("695 filter all restores full grid", async ({ page }) => {
  await loadProcess(page);
  const before = await page.getByTestId("process-note-card").count();
  await page.getByTestId("process-note-filter").getByText("Done").click();
  await page.getByTestId("process-note-filter").getByText("All").click();
  const after = await page.getByTestId("process-note-card").count();
  expect(after).toBe(before);
});

// 696 — "Add Note" button is disabled
test("696 Add Note button is disabled", async ({ page }) => {
  await loadProcess(page);
  await expect(page.getByRole("button", { name: "Add Note" })).toBeDisabled();
});

// 697 — "Export Log" button is disabled
test("697 Export Log button is disabled", async ({ page }) => {
  await loadProcess(page);
  await expect(page.getByRole("button", { name: "Export Log" })).toBeDisabled();
});

// 698 — "Publish" button is disabled
test("698 Publish button is disabled", async ({ page }) => {
  await loadProcess(page);
  await expect(page.getByRole("button", { name: "Publish" })).toBeDisabled();
});
