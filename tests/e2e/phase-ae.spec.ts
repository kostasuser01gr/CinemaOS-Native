// Phase AE: Clip Review Board Design Parity — tests 459–478
// Verifies the ClipReview placeholder is replaced by the real board,
// shot groups expand/collapse, clip cards render primitives, filters work,
// reject UI toggles locally, safe-action buttons do not trigger generation.

import { test, expect, expectNoRuntimeErrors } from "./fixtures";

async function loadReview(page: import("@playwright/test").Page) {
  await page.goto("/");
  await page.waitForFunction(
    () => (globalThis as Record<string, unknown>).__cinemaInvokeReady === true,
    { timeout: 10_000 },
  );
  await page.getByTestId("nav-review").click();
  await expect(page.getByTestId("clip-review-board")).toBeVisible({ timeout: 8_000 });
}

// ─────────────────────────────────────────────────────────────────────────────
// 459. Clip Review module is reachable via nav
// ─────────────────────────────────────────────────────────────────────────────
test("459: Clip Review module is reachable through nav", async ({ page, diagnostics }) => {
  await page.goto("/");
  await page.waitForFunction(
    () => (globalThis as Record<string, unknown>).__cinemaInvokeReady === true,
    { timeout: 10_000 },
  );
  await page.getByTestId("nav-review").click();
  await expect(page.getByTestId("clip-review-board")).toBeVisible();
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 460. Placeholder is gone — real board has KPIs and shot groups
// ─────────────────────────────────────────────────────────────────────────────
test("460: placeholder ClipReview replaced by real board", async ({ page, diagnostics }) => {
  await loadReview(page);
  await expect(page.locator("h1").filter({ hasText: "Clip Review Board" })).toBeVisible();
  await expect(page.getByTestId("clip-review-kpis")).toBeVisible();
  await expect(page.getByTestId("clip-review-shot-group").first()).toBeVisible();
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 461. KPI row renders
// ─────────────────────────────────────────────────────────────────────────────
test("461: clip-review-kpis panel renders", async ({ page, diagnostics }) => {
  await loadReview(page);
  await expect(page.getByTestId("clip-review-kpis")).toBeVisible();
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 462. Shot groups render from seeded data
// ─────────────────────────────────────────────────────────────────────────────
test("462: shot groups render from seeded data", async ({ page, diagnostics }) => {
  await loadReview(page);
  const groups = page.getByTestId("clip-review-shot-group");
  await expect(groups.first()).toBeVisible();
  const count = await groups.count();
  expect(count).toBeGreaterThan(0);
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 463. Clip cards render after expanding a shot group
// ─────────────────────────────────────────────────────────────────────────────
test("463: clip cards render inside expanded shot group", async ({ page, diagnostics }) => {
  await loadReview(page);
  await page.getByTestId("clip-review-shot-toggle").first().click();
  await expect(page.getByTestId("clip-review-clip-card").first()).toBeVisible();
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 464. StatusPill renders inside clip cards
// ─────────────────────────────────────────────────────────────────────────────
test("464: StatusPill renders inside clip cards", async ({ page, diagnostics }) => {
  await loadReview(page);
  await page.getByTestId("clip-review-shot-toggle").first().click();
  await expect(page.getByTestId("clip-review-status-pill").first()).toBeVisible();
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 465. RouteTag renders in shot group header
// ─────────────────────────────────────────────────────────────────────────────
test("465: RouteTag renders in shot group header", async ({ page, diagnostics }) => {
  await loadReview(page);
  // RouteTag is in the shot group toggle header — visible without expanding
  await expect(page.getByTestId("clip-review-route-tag").first()).toBeVisible();
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 466. Stars renders inside clip cards
// ─────────────────────────────────────────────────────────────────────────────
test("466: Stars renders inside clip cards", async ({ page, diagnostics }) => {
  await loadReview(page);
  await page.getByTestId("clip-review-shot-toggle").first().click();
  await expect(page.getByTestId("clip-review-stars").first()).toBeVisible();
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 467. SceneTag renders in shot group header
// ─────────────────────────────────────────────────────────────────────────────
test("467: SceneTag renders in shot group header", async ({ page, diagnostics }) => {
  await loadReview(page);
  // SceneTag is in the shot group toggle header — visible without expanding
  await expect(page.getByTestId("clip-review-scene-tag").first()).toBeVisible();
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 468. Thumb renders inside clip cards
// ─────────────────────────────────────────────────────────────────────────────
test("468: Thumb renders inside clip cards", async ({ page, diagnostics }) => {
  await loadReview(page);
  await page.getByTestId("clip-review-shot-toggle").first().click();
  await expect(page.getByTestId("clip-review-thumb").first()).toBeVisible();
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 469. Clicking shot group toggle expands it
// ─────────────────────────────────────────────────────────────────────────────
test("469: clicking shot group toggle expands clip cards", async ({ page, diagnostics }) => {
  await loadReview(page);
  // Initially all groups are collapsed — no clip cards visible
  await expect(page.getByTestId("clip-review-clip-card")).not.toBeVisible();
  await page.getByTestId("clip-review-shot-toggle").first().click();
  await expect(page.getByTestId("clip-review-clip-card").first()).toBeVisible();
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 470. Clicking the open toggle collapses the group
// ─────────────────────────────────────────────────────────────────────────────
test("470: clicking expanded shot group toggle collapses it", async ({ page, diagnostics }) => {
  await loadReview(page);
  const toggle = page.getByTestId("clip-review-shot-toggle").first();
  await toggle.click();
  await expect(page.getByTestId("clip-review-clip-card").first()).toBeVisible();
  // Click again to collapse
  await toggle.click();
  await expect(page.getByTestId("clip-review-clip-card")).not.toBeVisible();
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 471. Search by shot code filters groups
// ─────────────────────────────────────────────────────────────────────────────
test("471: search by shot code filters shot groups", async ({ page, diagnostics }) => {
  await loadReview(page);
  const totalBefore = await page.getByTestId("clip-review-shot-group").count();
  await page.getByTestId("clip-review-search").fill("S1");
  await expect(page.getByTestId("clip-review-shot-group")).toHaveCount(
    await page.getByTestId("clip-review-shot-group").count(),
  );
  const totalAfter = await page.getByTestId("clip-review-shot-group").count();
  expect(totalAfter).toBeLessThan(totalBefore);
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 472. Search by action text filters groups
// ─────────────────────────────────────────────────────────────────────────────
test("472: search by action text filters shot groups", async ({ page, diagnostics }) => {
  await loadReview(page);
  // "glows" matches only shot_2: "Mara waits; phone app glows '1 ride left'"
  await page.getByTestId("clip-review-search").fill("glows");
  const groups = page.getByTestId("clip-review-shot-group");
  await expect(groups.first()).toBeVisible();
  const count = await groups.count();
  expect(count).toBeGreaterThanOrEqual(1);
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 473. Impossible search shows empty state
// ─────────────────────────────────────────────────────────────────────────────
test("473: search with no match shows clip-review-empty", async ({ page, diagnostics }) => {
  await loadReview(page);
  await page.getByTestId("clip-review-search").fill("xyzzy_no_match_9999");
  await expect(page.getByTestId("clip-review-empty")).toBeVisible();
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 474. Status filter "approved" shows only approved shots
// ─────────────────────────────────────────────────────────────────────────────
test("474: status filter approved shows approved shots", async ({ page, diagnostics }) => {
  await loadReview(page);
  await page.getByTestId("clip-review-status-filter").selectOption("approved");
  // All seeded shots with clips are approved, so groups should still render
  await expect(page.getByTestId("clip-review-shot-group").first()).toBeVisible();
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 475. Status filter "generated" shows empty state (seeded data has none)
// ─────────────────────────────────────────────────────────────────────────────
test("475: status filter generated shows empty state in seeded data", async ({ page, diagnostics }) => {
  await loadReview(page);
  await page.getByTestId("clip-review-status-filter").selectOption("generated");
  await expect(page.getByTestId("clip-review-empty")).toBeVisible();
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 476. Reject toggle shows reject reason panel
// ─────────────────────────────────────────────────────────────────────────────
test("476: reject toggle opens reject reason panel locally", async ({ page, diagnostics }) => {
  await loadReview(page);
  // Expand the first shot group
  await page.getByTestId("clip-review-shot-toggle").first().click();
  await expect(page.getByTestId("clip-review-clip-card").first()).toBeVisible();
  // Click the reject toggle
  await page.getByTestId("clip-review-reject-toggle").first().click();
  // Reject reason panel should appear
  await expect(page.getByTestId("clip-review-reject-reason").first()).toBeVisible();
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 477. Safe-action buttons do not trigger generation
// ─────────────────────────────────────────────────────────────────────────────
test("477: safe-action buttons do not trigger generation", async ({ page, diagnostics }) => {
  const generationCalls: string[] = [];
  await page.route("**/*", (route, req) => {
    const url = req.url();
    if (url.includes("veo") || url.includes("generate") || url.includes("image_gen")) {
      generationCalls.push(url);
    }
    return route.continue();
  });
  await loadReview(page);
  // Click the header "Open timeline" safe action
  await page.getByTestId("clip-review-safe-action").first().click();
  // Should navigate to timeline — not trigger generation
  expect(generationCalls).toHaveLength(0);
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 478. No runtime errors
// ─────────────────────────────────────────────────────────────────────────────
test("478: clip review board has no runtime errors", async ({ page, diagnostics }) => {
  await loadReview(page);
  await page.getByTestId("clip-review-shot-toggle").first().click();
  await expect(page.getByTestId("clip-review-clip-card").first()).toBeVisible();
  expectNoRuntimeErrors(diagnostics);
});
