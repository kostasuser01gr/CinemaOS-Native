// Phase AH: Scene Planner Design Parity — tests 519–538
// Verifies ScenePlanner placeholder is replaced by the real studio,
// scene cards render from seeded data, inspector opens on click,
// primitives render, filters work, safe-actions are navigation-only,
// and no runtime errors.

import { test, expect, expectNoRuntimeErrors } from "./fixtures";

async function loadScenes(page: import("@playwright/test").Page) {
  await page.goto("/");
  await page.waitForFunction(
    () => (globalThis as Record<string, unknown>).__cinemaInvokeReady === true,
    { timeout: 10_000 },
  );
  await page.getByTestId("nav-scenes").click();
  await expect(page.getByTestId("scene-planner-studio")).toBeVisible({ timeout: 8_000 });
}

// ─────────────────────────────────────────────────────────────────────────────
// 519. Scene Planner module is reachable via nav
// ─────────────────────────────────────────────────────────────────────────────
test("519: Scene Planner module is reachable through nav", async ({ page, diagnostics }) => {
  await page.goto("/");
  await page.waitForFunction(
    () => (globalThis as Record<string, unknown>).__cinemaInvokeReady === true,
    { timeout: 10_000 },
  );
  await page.getByTestId("nav-scenes").click();
  await expect(page.getByTestId("scene-planner-studio")).toBeVisible();
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 520. Placeholder is gone — real studio has h1, KPIs, and scene list
// ─────────────────────────────────────────────────────────────────────────────
test("520: placeholder ScenePlanner replaced by real studio", async ({ page, diagnostics }) => {
  await loadScenes(page);
  await expect(page.locator("h1").filter({ hasText: "Scene Planner" })).toBeVisible();
  await expect(page.getByTestId("scene-planner-kpis")).toBeVisible();
  await expect(page.getByTestId("scene-planner-list")).toBeVisible();
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 521. KPI bar renders
// ─────────────────────────────────────────────────────────────────────────────
test("521: scene-planner-kpis renders", async ({ page, diagnostics }) => {
  await loadScenes(page);
  const kpis = page.getByTestId("scene-planner-kpis");
  await expect(kpis).toBeVisible();
  await expect(kpis).toContainText("Scenes");
  await expect(kpis).toContainText("Shots");
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 522. Scene cards render from seeded data (7 scenes in mock)
// ─────────────────────────────────────────────────────────────────────────────
test("522: scene cards render from seeded scenes", async ({ page, diagnostics }) => {
  await loadScenes(page);
  const cards = page.getByTestId("scene-planner-card");
  await expect(cards.first()).toBeVisible();
  const count = await cards.count();
  expect(count).toBeGreaterThan(0);
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 523. Scene cards show title text from seed
// ─────────────────────────────────────────────────────────────────────────────
test("523: scene cards contain title text from seed", async ({ page, diagnostics }) => {
  await loadScenes(page);
  await expect(page.getByTestId("scene-planner-card").first()).toContainText("Cold Open");
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 524. SceneTag primitive renders inside scene cards
// ─────────────────────────────────────────────────────────────────────────────
test("524: scene-planner-scene-tag renders inside cards", async ({ page, diagnostics }) => {
  await loadScenes(page);
  await expect(page.getByTestId("scene-planner-scene-tag").first()).toBeVisible();
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 525. StatusPill primitive renders inside scene cards
// ─────────────────────────────────────────────────────────────────────────────
test("525: scene-planner-status-pill renders inside cards", async ({ page, diagnostics }) => {
  await loadScenes(page);
  await expect(page.getByTestId("scene-planner-status-pill").first()).toBeVisible();
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 526. ProgressBar primitive renders inside scene cards
// ─────────────────────────────────────────────────────────────────────────────
test("526: scene-planner-progress renders inside cards", async ({ page, diagnostics }) => {
  await loadScenes(page);
  await expect(page.getByTestId("scene-planner-progress").first()).toBeVisible();
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 527. Clicking a scene card opens the inspector panel
// ─────────────────────────────────────────────────────────────────────────────
test("527: clicking a scene card opens the inspector panel", async ({ page, diagnostics }) => {
  await loadScenes(page);
  await page.getByTestId("scene-planner-card").first().click();
  await expect(page.getByTestId("scene-planner-inspector")).toBeVisible({ timeout: 4_000 });
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 528. Inspector shows related shots for the selected scene
// ─────────────────────────────────────────────────────────────────────────────
test("528: inspector shows related shots for selected scene", async ({ page, diagnostics }) => {
  await loadScenes(page);
  await page.getByTestId("scene-planner-card").first().click();
  await expect(page.getByTestId("scene-planner-inspector")).toBeVisible();
  await expect(page.getByTestId("scene-planner-related-shot").first()).toBeVisible({ timeout: 4_000 });
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 529. Clicking the same card again closes the inspector
// ─────────────────────────────────────────────────────────────────────────────
test("529: clicking the same card again closes the inspector", async ({ page, diagnostics }) => {
  await loadScenes(page);
  const firstCard = page.getByTestId("scene-planner-card").first();
  await firstCard.click();
  await expect(page.getByTestId("scene-planner-inspector")).toBeVisible();
  await firstCard.click();
  await expect(page.getByTestId("scene-planner-inspector")).not.toBeVisible({ timeout: 3_000 });
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 530. Search input is visible
// ─────────────────────────────────────────────────────────────────────────────
test("530: scene-planner-search input is visible", async ({ page, diagnostics }) => {
  await loadScenes(page);
  await expect(page.getByTestId("scene-planner-search")).toBeVisible();
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 531. Search filters scene cards by title
// ─────────────────────────────────────────────────────────────────────────────
test("531: search filters scene cards by title", async ({ page, diagnostics }) => {
  await loadScenes(page);
  await page.getByTestId("scene-planner-search").fill("Cold Open");
  const cards = page.getByTestId("scene-planner-card");
  await expect(cards.first()).toBeVisible();
  const count = await cards.count();
  expect(count).toBeLessThan(7);
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 532. Search with no match shows empty state
// ─────────────────────────────────────────────────────────────────────────────
test("532: search with no match shows scene-planner-empty", async ({ page, diagnostics }) => {
  await loadScenes(page);
  await page.getByTestId("scene-planner-search").fill("xyznosuchthing99");
  await expect(page.getByTestId("scene-planner-empty")).toBeVisible();
  await expect(page.getByTestId("scene-planner-card")).toHaveCount(0);
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 533. Status filter is present
// ─────────────────────────────────────────────────────────────────────────────
test("533: scene-planner-status-filter is visible", async ({ page, diagnostics }) => {
  await loadScenes(page);
  await expect(page.getByTestId("scene-planner-status-filter")).toBeVisible();
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 534. Status filter "ready" shows only ready scenes
// ─────────────────────────────────────────────────────────────────────────────
test("534: status filter ready shows subset of scenes", async ({ page, diagnostics }) => {
  await loadScenes(page);
  await page.getByTestId("scene-planner-status-filter").getByRole("button", { name: "ready" }).click();
  const cards = page.getByTestId("scene-planner-card");
  await expect(cards.first()).toBeVisible();
  const count = await cards.count();
  expect(count).toBeGreaterThan(0);
  expect(count).toBeLessThan(7);
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 535. Status filter "planning" shows only planning scenes
// ─────────────────────────────────────────────────────────────────────────────
test("535: status filter planning shows subset of scenes", async ({ page, diagnostics }) => {
  await loadScenes(page);
  await page.getByTestId("scene-planner-status-filter").getByRole("button", { name: "planning" }).click();
  const cards = page.getByTestId("scene-planner-card");
  await expect(cards.first()).toBeVisible();
  const count = await cards.count();
  expect(count).toBeGreaterThan(0);
  expect(count).toBeLessThan(7);
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 536. Rebuild plan button is disabled
// ─────────────────────────────────────────────────────────────────────────────
test("536: Rebuild plan button is disabled", async ({ page, diagnostics }) => {
  await loadScenes(page);
  const btn = page.getByRole("button", { name: /rebuild plan/i });
  await expect(btn).toBeVisible();
  await expect(btn).toBeDisabled();
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 537. Safe-action "Open Shot List" navigates to shots module
// ─────────────────────────────────────────────────────────────────────────────
test("537: scene-planner-safe-action navigates to shots module", async ({ page, diagnostics }) => {
  await loadScenes(page);
  // Use the header-level safe-action (not the per-card one)
  await page.getByTestId("scene-planner-safe-action").first().click();
  await expect(page.getByTestId("shot-list-studio")).toBeVisible({ timeout: 6_000 });
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 538. No runtime errors on Scene Planner load
// ─────────────────────────────────────────────────────────────────────────────
test("538: no runtime errors when loading Scene Planner", async ({ page, diagnostics }) => {
  await loadScenes(page);
  await expect(page.getByTestId("scene-planner-card").first()).toBeVisible();
  expectNoRuntimeErrors(diagnostics);
});
