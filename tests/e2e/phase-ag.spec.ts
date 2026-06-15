// Phase AG: Script Studio Design Parity — tests 499–518
// Verifies the ScriptStudio placeholder is replaced by the real studio,
// scene cards render from seeded data, primitives render, filters work,
// safe-actions are navigation-only, and no runtime errors.

import { test, expect, expectNoRuntimeErrors } from "./fixtures";

async function loadScript(page: import("@playwright/test").Page) {
  await page.goto("/");
  await page.waitForFunction(
    () => (globalThis as Record<string, unknown>).__cinemaInvokeReady === true,
    { timeout: 10_000 },
  );
  await page.getByTestId("nav-script").click();
  await expect(page.getByTestId("script-studio")).toBeVisible({ timeout: 8_000 });
}

// ─────────────────────────────────────────────────────────────────────────────
// 499. Script Studio module is reachable via nav
// ─────────────────────────────────────────────────────────────────────────────
test("499: Script Studio module is reachable through nav", async ({ page, diagnostics }) => {
  await page.goto("/");
  await page.waitForFunction(
    () => (globalThis as Record<string, unknown>).__cinemaInvokeReady === true,
    { timeout: 10_000 },
  );
  await page.getByTestId("nav-script").click();
  await expect(page.getByTestId("script-studio")).toBeVisible();
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 500. Placeholder is gone — real studio has h1, KPIs, and scene list
// ─────────────────────────────────────────────────────────────────────────────
test("500: placeholder ScriptStudio replaced by real studio", async ({ page, diagnostics }) => {
  await loadScript(page);
  await expect(page.locator("h1").filter({ hasText: "Script Studio" })).toBeVisible();
  await expect(page.getByTestId("script-studio-kpis")).toBeVisible();
  await expect(page.getByTestId("script-studio-scene-list")).toBeVisible();
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 501. KPI bar renders with scene count and duration
// ─────────────────────────────────────────────────────────────────────────────
test("501: script-studio-kpis renders scene count and duration", async ({ page, diagnostics }) => {
  await loadScript(page);
  const kpis = page.getByTestId("script-studio-kpis");
  await expect(kpis).toBeVisible();
  await expect(kpis).toContainText("Scenes");
  await expect(kpis).toContainText("Total dur");
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 502. Scene cards render from seeded data (7 scenes in mock)
// ─────────────────────────────────────────────────────────────────────────────
test("502: scene cards render from seeded scenes", async ({ page, diagnostics }) => {
  await loadScript(page);
  const cards = page.getByTestId("script-studio-scene-card");
  await expect(cards.first()).toBeVisible();
  const count = await cards.count();
  expect(count).toBeGreaterThan(0);
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 503. Scene cards show title text from seed
// ─────────────────────────────────────────────────────────────────────────────
test("503: scene cards contain scene title text", async ({ page, diagnostics }) => {
  await loadScript(page);
  await expect(page.getByTestId("script-studio-scene-card").first()).toContainText("Cold Open");
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 504. SceneTag primitive renders inside scene cards
// ─────────────────────────────────────────────────────────────────────────────
test("504: script-studio-scene-tag renders inside scene cards", async ({ page, diagnostics }) => {
  await loadScript(page);
  await expect(page.getByTestId("script-studio-scene-tag").first()).toBeVisible();
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 505. StatusPill primitive renders inside scene cards
// ─────────────────────────────────────────────────────────────────────────────
test("505: script-studio-status-pill renders inside scene cards", async ({ page, diagnostics }) => {
  await loadScript(page);
  await expect(page.getByTestId("script-studio-status-pill").first()).toBeVisible();
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 506. ProgressBar primitive renders inside scene cards
// ─────────────────────────────────────────────────────────────────────────────
test("506: script-studio-progress renders inside scene cards", async ({ page, diagnostics }) => {
  await loadScript(page);
  await expect(page.getByTestId("script-studio-progress").first()).toBeVisible();
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 507. Action preview (purpose) renders inside scene cards
// ─────────────────────────────────────────────────────────────────────────────
test("507: script-studio-action-preview renders scene purpose text", async ({ page, diagnostics }) => {
  await loadScript(page);
  await expect(page.getByTestId("script-studio-action-preview").first()).toBeVisible();
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 508. Dialogue preview renders for shots with dialogue
// ─────────────────────────────────────────────────────────────────────────────
test("508: script-studio-dialogue-preview renders dialogue lines", async ({ page, diagnostics }) => {
  await loadScript(page);
  const dialogues = page.getByTestId("script-studio-dialogue-preview");
  await expect(dialogues.first()).toBeVisible();
  const count = await dialogues.count();
  expect(count).toBeGreaterThan(0);
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 509. Search input is present and visible
// ─────────────────────────────────────────────────────────────────────────────
test("509: script-studio-search input is visible", async ({ page, diagnostics }) => {
  await loadScript(page);
  await expect(page.getByTestId("script-studio-search")).toBeVisible();
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 510. Search filters scene cards by title
// ─────────────────────────────────────────────────────────────────────────────
test("510: search filters scene cards by title", async ({ page, diagnostics }) => {
  await loadScript(page);
  const search = page.getByTestId("script-studio-search");
  await search.fill("Cold Open");
  const cards = page.getByTestId("script-studio-scene-card");
  await expect(cards.first()).toBeVisible();
  const count = await cards.count();
  expect(count).toBeLessThan(7);
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 511. Search with no match shows empty state
// ─────────────────────────────────────────────────────────────────────────────
test("511: search with no match shows script-studio-empty", async ({ page, diagnostics }) => {
  await loadScript(page);
  await page.getByTestId("script-studio-search").fill("xyznosuchthing99");
  await expect(page.getByTestId("script-studio-empty")).toBeVisible();
  await expect(page.getByTestId("script-studio-scene-card")).toHaveCount(0);
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 512. Status filter is present
// ─────────────────────────────────────────────────────────────────────────────
test("512: script-studio-status-filter is visible", async ({ page, diagnostics }) => {
  await loadScript(page);
  await expect(page.getByTestId("script-studio-status-filter")).toBeVisible();
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 513. Status filter "ready" shows only ready scenes
// ─────────────────────────────────────────────────────────────────────────────
test("513: status filter ready shows ready scenes", async ({ page, diagnostics }) => {
  await loadScript(page);
  await page.getByTestId("script-studio-status-filter").getByRole("button", { name: "ready" }).click();
  const cards = page.getByTestId("script-studio-scene-card");
  await expect(cards.first()).toBeVisible();
  const count = await cards.count();
  // Mock seed has 3 ready scenes (sc1, sc2, sc3); planning = 4
  expect(count).toBeGreaterThan(0);
  expect(count).toBeLessThan(7);
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 514. Status filter "planning" shows only planning scenes
// ─────────────────────────────────────────────────────────────────────────────
test("514: status filter planning shows planning scenes", async ({ page, diagnostics }) => {
  await loadScript(page);
  await page.getByTestId("script-studio-status-filter").getByRole("button", { name: "planning" }).click();
  const cards = page.getByTestId("script-studio-scene-card");
  await expect(cards.first()).toBeVisible();
  const count = await cards.count();
  expect(count).toBeGreaterThan(0);
  expect(count).toBeLessThan(7);
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 515. Version selector is UI-only (v1/v2/v3 buttons present)
// ─────────────────────────────────────────────────────────────────────────────
test("515: version selector v1/v2/v3 buttons are UI-only", async ({ page, diagnostics }) => {
  await loadScript(page);
  const header = page.getByTestId("script-studio");
  await expect(header.getByRole("button", { name: "v1" })).toBeVisible();
  await expect(header.getByRole("button", { name: "v2" })).toBeVisible();
  await expect(header.getByRole("button", { name: "v3" })).toBeVisible();
  // Clicking does not trigger any navigation or error
  await header.getByRole("button", { name: "v1" }).click();
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 516. Re-adapt button is disabled — no Gemini call
// ─────────────────────────────────────────────────────────────────────────────
test("516: Re-adapt button is disabled with no generation call", async ({ page, diagnostics }) => {
  await loadScript(page);
  const reAdapt = page.getByRole("button", { name: /re-adapt/i });
  await expect(reAdapt).toBeVisible();
  await expect(reAdapt).toBeDisabled();
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 517. Safe-action "Open Shot List" navigates to shots module
// ─────────────────────────────────────────────────────────────────────────────
test("517: safe-action Open Shot List navigates to shots module", async ({ page, diagnostics }) => {
  await loadScript(page);
  await page.getByTestId("script-studio-safe-action").click();
  await expect(page.getByTestId("shot-list-studio")).toBeVisible({ timeout: 6_000 });
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 518. No runtime errors on Script Studio load
// ─────────────────────────────────────────────────────────────────────────────
test("518: no runtime errors when loading Script Studio", async ({ page, diagnostics }) => {
  await loadScript(page);
  await expect(page.getByTestId("script-studio")).toBeVisible();
  await expect(page.getByTestId("script-studio-scene-card").first()).toBeVisible();
  expectNoRuntimeErrors(diagnostics);
});
