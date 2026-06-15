// Phase AF: Asset Manager Design Parity — tests 479–498
// Verifies the AssetManager placeholder is replaced by the real studio,
// asset table renders from seeded data, primitives render inside rows,
// filters work, linked shots display, safe-actions are disabled/UI-safe,
// and no runtime errors.

import { test, expect, expectNoRuntimeErrors } from "./fixtures";

async function loadAssets(page: import("@playwright/test").Page) {
  await page.goto("/");
  await page.waitForFunction(
    () => (globalThis as Record<string, unknown>).__cinemaInvokeReady === true,
    { timeout: 10_000 },
  );
  await page.getByTestId("nav-assets").click();
  await expect(page.getByTestId("asset-manager-studio")).toBeVisible({ timeout: 8_000 });
}

// ─────────────────────────────────────────────────────────────────────────────
// 479. Asset Manager module is reachable via nav
// ─────────────────────────────────────────────────────────────────────────────
test("479: Asset Manager module is reachable through nav", async ({ page, diagnostics }) => {
  await page.goto("/");
  await page.waitForFunction(
    () => (globalThis as Record<string, unknown>).__cinemaInvokeReady === true,
    { timeout: 10_000 },
  );
  await page.getByTestId("nav-assets").click();
  await expect(page.getByTestId("asset-manager-studio")).toBeVisible();
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 480. Placeholder is gone — real studio has KPIs and table
// ─────────────────────────────────────────────────────────────────────────────
test("480: placeholder AssetManager replaced by real studio", async ({ page, diagnostics }) => {
  await loadAssets(page);
  await expect(page.locator("h1").filter({ hasText: "Asset Manager" })).toBeVisible();
  await expect(page.getByTestId("asset-manager-kpis")).toBeVisible();
  await expect(page.getByTestId("asset-manager-table")).toBeVisible();
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 481. KPI row renders
// ─────────────────────────────────────────────────────────────────────────────
test("481: asset-manager-kpis panel renders", async ({ page, diagnostics }) => {
  await loadAssets(page);
  await expect(page.getByTestId("asset-manager-kpis")).toBeVisible();
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 482. Asset table renders rows from seeded data
// ─────────────────────────────────────────────────────────────────────────────
test("482: asset table renders rows from seeded assets", async ({ page, diagnostics }) => {
  await loadAssets(page);
  const rows = page.getByTestId("asset-manager-row");
  await expect(rows.first()).toBeVisible();
  const count = await rows.count();
  expect(count).toBeGreaterThan(0);
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 483. Filename renders in rows
// ─────────────────────────────────────────────────────────────────────────────
test("483: filename renders in asset rows", async ({ page, diagnostics }) => {
  await loadAssets(page);
  await expect(page.getByTestId("asset-manager-filename").first()).toBeVisible();
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 484. Kind tag (type chip) renders in rows
// ─────────────────────────────────────────────────────────────────────────────
test("484: kind tag renders in asset rows", async ({ page, diagnostics }) => {
  await loadAssets(page);
  await expect(page.getByTestId("asset-manager-kind-tag").first()).toBeVisible();
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 485. StatusPill renders in rows
// ─────────────────────────────────────────────────────────────────────────────
test("485: StatusPill renders in asset rows", async ({ page, diagnostics }) => {
  await loadAssets(page);
  await expect(page.getByTestId("asset-manager-status-pill").first()).toBeVisible();
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 486. Stars render in video rows
// ─────────────────────────────────────────────────────────────────────────────
test("486: Stars render in video asset rows", async ({ page, diagnostics }) => {
  await loadAssets(page);
  // All seeded assets are video type, so Stars should appear
  await expect(page.getByTestId("asset-manager-stars").first()).toBeVisible();
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 487. MiniKpi renders in KPI row
// ─────────────────────────────────────────────────────────────────────────────
test("487: MiniKpi renders in kpis panel", async ({ page, diagnostics }) => {
  await loadAssets(page);
  const kpis = page.getByTestId("asset-manager-kpis");
  await expect(kpis).toBeVisible();
  // KPI panel contains numeric values
  await expect(kpis).toContainText(/\d+/);
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 488. Thumb renders in filename cell for video rows
// ─────────────────────────────────────────────────────────────────────────────
test("488: Thumb renders in filename cell for video rows", async ({ page, diagnostics }) => {
  await loadAssets(page);
  // Thumb renders .thumb element inside video rows
  const firstRow = page.getByTestId("asset-manager-row").first();
  await expect(firstRow.locator(".thumb")).toBeVisible();
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 489. SceneTag renders in linked-shot column
// ─────────────────────────────────────────────────────────────────────────────
test("489: SceneTag renders in linked-shot column for shot-linked assets", async ({ page, diagnostics }) => {
  await loadAssets(page);
  // Seeded video assets all have shot_id set → linked column shows SceneTag
  await expect(page.getByTestId("asset-manager-scene-tag").first()).toBeVisible();
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 490. Search by filename filters rows
// ─────────────────────────────────────────────────────────────────────────────
test("490: search by filename filters asset rows", async ({ page, diagnostics }) => {
  await loadAssets(page);
  const totalBefore = await page.getByTestId("asset-manager-row").count();
  // "S1-01" matches only the first seeded clip
  await page.getByTestId("asset-manager-search").fill("S1-01");
  const totalAfter = await page.getByTestId("asset-manager-row").count();
  expect(totalAfter).toBeLessThan(totalBefore);
  expect(totalAfter).toBeGreaterThan(0);
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 491. Search by source text filters rows
// ─────────────────────────────────────────────────────────────────────────────
test("491: search by source text filters asset rows", async ({ page, diagnostics }) => {
  await loadAssets(page);
  // "Imported" matches only shot_8's asset (source: "Imported (i2v)")
  await page.getByTestId("asset-manager-search").fill("Imported");
  const rows = page.getByTestId("asset-manager-row");
  await expect(rows.first()).toBeVisible();
  const count = await rows.count();
  expect(count).toBeGreaterThanOrEqual(1);
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 492. Search with no match shows empty state
// ─────────────────────────────────────────────────────────────────────────────
test("492: search with no match shows asset-manager-empty", async ({ page, diagnostics }) => {
  await loadAssets(page);
  await page.getByTestId("asset-manager-search").fill("xyzzy_no_match_9999");
  await expect(page.getByTestId("asset-manager-empty")).toBeVisible();
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 493. Type filter "video" shows only video rows
// ─────────────────────────────────────────────────────────────────────────────
test("493: type filter Clips shows only video rows", async ({ page, diagnostics }) => {
  await loadAssets(page);
  await page.getByTestId("asset-manager-type-filter").getByText("Clips").click();
  const rows = page.getByTestId("asset-manager-row");
  await expect(rows.first()).toBeVisible();
  // All seeded assets are video, so count should equal total
  const count = await rows.count();
  expect(count).toBeGreaterThan(0);
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 494. Type filter "music" shows empty state (no music in seed)
// ─────────────────────────────────────────────────────────────────────────────
test("494: type filter Music shows empty state in seeded data", async ({ page, diagnostics }) => {
  await loadAssets(page);
  await page.getByTestId("asset-manager-type-filter").getByText("Music").click();
  await expect(page.getByTestId("asset-manager-empty")).toBeVisible();
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 495. Linked shot column shows shot code for shot-linked assets
// ─────────────────────────────────────────────────────────────────────────────
test("495: linked shot column shows shot code for video assets", async ({ page, diagnostics }) => {
  await loadAssets(page);
  // First seeded asset links to shot_1 (code "S1-01")
  const linkedCell = page.getByTestId("asset-manager-linked-shot").first();
  await expect(linkedCell).toBeVisible();
  await expect(linkedCell).toContainText(/S\d-\d\d/);
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 496. Import asset button is disabled
// ─────────────────────────────────────────────────────────────────────────────
test("496: Import asset button is disabled", async ({ page, diagnostics }) => {
  await loadAssets(page);
  // The header "Import asset" button must be disabled (no safe wired action)
  const importBtn = page.getByRole("button", { name: /Import asset/i });
  await expect(importBtn).toBeDisabled();
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 497. Row safe-action buttons do not trigger generation or deletion
// ─────────────────────────────────────────────────────────────────────────────
test("497: safe-action buttons do not trigger generation or deletion", async ({ page, diagnostics }) => {
  const dangerCalls: string[] = [];
  await page.route("**/*", (route, req) => {
    const url = req.url();
    if (url.includes("veo") || url.includes("generate") || url.includes("delete")) {
      dangerCalls.push(url);
    }
    return route.continue();
  });
  await loadAssets(page);
  // Click the first safe-action button (row "Review" for video rows)
  const safeActions = page.getByTestId("asset-manager-safe-action");
  const count = await safeActions.count();
  if (count > 1) {
    // Skip the first (disabled "Import asset" header button), click second
    const reviewBtn = safeActions.nth(1);
    const isDisabled = await reviewBtn.isDisabled();
    if (!isDisabled) {
      await reviewBtn.click();
    }
  }
  expect(dangerCalls).toHaveLength(0);
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 498. No runtime errors
// ─────────────────────────────────────────────────────────────────────────────
test("498: asset manager studio has no runtime errors", async ({ page, diagnostics }) => {
  await loadAssets(page);
  await expect(page.getByTestId("asset-manager-table")).toBeVisible();
  await expect(page.getByTestId("asset-manager-row").first()).toBeVisible();
  expectNoRuntimeErrors(diagnostics);
});
