import { test, expect } from "@playwright/test";

// Phase AN — Audio Studio Design Parity (tests 639–658)

async function loadAudio(page: import("@playwright/test").Page) {
  await page.goto("/");
  await page.waitForFunction(() => (globalThis as Record<string, unknown>).__cinemaInvokeReady === true);
  await page.getByTestId("nav-audio").click();
  await expect(page.getByTestId("audio-studio")).toBeVisible({ timeout: 5000 });
}

// 639 — page hydrates on audio navigate
test("639 audio hydrates on navigate", async ({ page }) => {
  await loadAudio(page);
  await expect(page).toHaveURL("/");
});

// 640 — audio-studio wrapper is visible
test("640 audio-studio visible", async ({ page }) => {
  await loadAudio(page);
  await expect(page.getByTestId("audio-studio")).toBeVisible();
});

// 641 — KPI bar is visible
test("641 audio-studio-kpis visible", async ({ page }) => {
  await loadAudio(page);
  await expect(page.getByTestId("audio-studio-kpis")).toBeVisible();
});

// 642 — search input is present
test("642 audio-studio-search present", async ({ page }) => {
  await loadAudio(page);
  await expect(page.getByTestId("audio-studio-search")).toBeVisible();
});

// 643 — filter controls are present
test("643 audio-studio-filter present", async ({ page }) => {
  await loadAudio(page);
  await expect(page.getByTestId("audio-studio-filter")).toBeVisible();
});

// 644 — grid is present with at least one card
test("644 audio-studio-grid has cards", async ({ page }) => {
  await loadAudio(page);
  await expect(page.getByTestId("audio-studio-grid")).toBeVisible();
  await expect(page.getByTestId("audio-studio-card").first()).toBeVisible();
});

// 645 — first audio card is visible
test("645 first audio-studio-card visible", async ({ page }) => {
  await loadAudio(page);
  await expect(page.getByTestId("audio-studio-card").first()).toBeVisible();
});

// 646 — status pill appears on a card
test("646 audio-studio-status-pill on card", async ({ page }) => {
  await loadAudio(page);
  await expect(page.getByTestId("audio-studio-status-pill").first()).toBeVisible();
});

// 647 — progress bar appears on a card
test("647 audio-studio-progress on card", async ({ page }) => {
  await loadAudio(page);
  await expect(page.getByTestId("audio-studio-progress").first()).toBeVisible();
});

// 648 — inspector shows idle state before selection
test("648 audio-studio-inspector idle state", async ({ page }) => {
  await loadAudio(page);
  await expect(page.getByTestId("audio-studio-inspector")).toBeVisible();
});

// 649 — clicking a card updates the inspector
test("649 click card opens audio-studio-inspector", async ({ page }) => {
  await loadAudio(page);
  await page.getByTestId("audio-studio-card").first().getByRole("button").first().click();
  const inspector = page.getByTestId("audio-studio-inspector");
  await expect(inspector).toBeVisible();
  await expect(inspector.getByTestId("audio-studio-safe-action")).toBeVisible();
});

// 650 — inspector safe-action is enabled
test("650 inspector safe-action is enabled", async ({ page }) => {
  await loadAudio(page);
  await page.getByTestId("audio-studio-card").first().getByRole("button").first().click();
  const inspector = page.getByTestId("audio-studio-inspector");
  await expect(inspector.getByTestId("audio-studio-safe-action")).toBeEnabled();
});

// 651 — card footer safe-action is enabled
test("651 card footer safe-action is enabled", async ({ page }) => {
  await loadAudio(page);
  await expect(page.getByTestId("audio-studio-safe-action").first()).toBeEnabled();
});

// 652 — search no-match shows empty state
test("652 search no-match shows audio-studio-empty", async ({ page }) => {
  await loadAudio(page);
  await page.getByTestId("audio-studio-search").fill("zzznomatch");
  await expect(page.getByTestId("audio-studio-empty")).toBeVisible();
});

// 653 — clearing search restores the grid
test("653 clear search restores grid", async ({ page }) => {
  await loadAudio(page);
  await page.getByTestId("audio-studio-search").fill("zzznomatch");
  await expect(page.getByTestId("audio-studio-empty")).toBeVisible();
  await page.getByTestId("audio-studio-search").fill("");
  await expect(page.getByTestId("audio-studio-card").first()).toBeVisible();
});

// 654 — filter "ready" reduces or equals full count
test("654 filter ready reduces cards", async ({ page }) => {
  await loadAudio(page);
  const allCount = await page.getByTestId("audio-studio-card").count();
  await page.getByTestId("audio-studio-filter").getByText("Ready").click();
  const readyCount = await page.getByTestId("audio-studio-card").count();
  expect(readyCount).toBeLessThanOrEqual(allCount);
});

// 655 — filter "all" restores full card list
test("655 filter all restores full grid", async ({ page }) => {
  await loadAudio(page);
  const before = await page.getByTestId("audio-studio-card").count();
  await page.getByTestId("audio-studio-filter").getByText("Ready").click();
  await page.getByTestId("audio-studio-filter").getByText("All").click();
  const after = await page.getByTestId("audio-studio-card").count();
  expect(after).toBe(before);
});

// 656 — "Generate Voice" button is disabled
test("656 Generate Voice button is disabled", async ({ page }) => {
  await loadAudio(page);
  await expect(page.getByRole("button", { name: "Generate Voice" })).toBeDisabled();
});

// 657 — "Generate Music" button is disabled
test("657 Generate Music button is disabled", async ({ page }) => {
  await loadAudio(page);
  await expect(page.getByRole("button", { name: "Generate Music" })).toBeDisabled();
});

// 658 — "Export Audio" button is disabled
test("658 Export Audio button is disabled", async ({ page }) => {
  await loadAudio(page);
  await expect(page.getByRole("button", { name: "Export Audio" })).toBeDisabled();
});
