// Phase AC: Shot List Studio Design Parity — tests 419–438
// Verifies that the ShotList placeholder is replaced by the real studio,
// all testids render, filtering works, inspector opens on row click,
// safe-action buttons do not trigger generation, and no runtime errors.

import { test, expect, expectNoRuntimeErrors } from "./fixtures";

async function loadShots(page: import("@playwright/test").Page) {
  await page.goto("/");
  await page.waitForFunction(
    () => (globalThis as Record<string, unknown>).__cinemaInvokeReady === true,
    { timeout: 10_000 },
  );
  await page.getByTestId("nav-shots").click();
  // Wait for the real studio (not placeholder) to appear
  await expect(page.getByTestId("shot-list-studio")).toBeVisible({ timeout: 8_000 });
}

// ─────────────────────────────────────────────────────────────────────────────
// 419. Shot List module is reachable via nav
// ─────────────────────────────────────────────────────────────────────────────
test("419: Shot List module is reachable through nav", async ({ page, diagnostics }) => {
  await page.goto("/");
  await page.waitForFunction(
    () => (globalThis as Record<string, unknown>).__cinemaInvokeReady === true,
    { timeout: 10_000 },
  );
  await page.getByTestId("nav-shots").click();
  await expect(page.getByTestId("shot-list-studio")).toBeVisible();
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 420. Placeholder is gone — real studio replaces it
// ─────────────────────────────────────────────────────────────────────────────
test("420: placeholder ShotList is replaced by real studio", async ({ page, diagnostics }) => {
  await loadShots(page);
  // Real studio has full h1 header
  await expect(page.locator("h1").filter({ hasText: "Shot List Studio" })).toBeVisible();
  // The placeholder renders ONLY the label — it has no table or KPI row.
  // Verify the KPI row exists (proves this is the real studio, not a stub).
  await expect(page.getByTestId("shot-list-kpis")).toBeVisible();
  await expect(page.getByTestId("shot-list-table")).toBeVisible();
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 421. KPI row renders
// ─────────────────────────────────────────────────────────────────────────────
test("421: shot-list-kpis panel renders", async ({ page, diagnostics }) => {
  await loadShots(page);
  await expect(page.getByTestId("shot-list-kpis")).toBeVisible();
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 422. Shot table renders rows
// ─────────────────────────────────────────────────────────────────────────────
test("422: shot-list-table renders at least one row", async ({ page, diagnostics }) => {
  await loadShots(page);
  await expect(page.getByTestId("shot-list-table")).toBeVisible();
  const rows = page.getByTestId("shot-list-row");
  await expect(rows.first()).toBeVisible();
  const count = await rows.count();
  expect(count).toBeGreaterThan(0);
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 423. StatusPill renders inside table rows
// ─────────────────────────────────────────────────────────────────────────────
test("423: shot-list-status-pill renders in table rows", async ({ page, diagnostics }) => {
  await loadShots(page);
  const pills = page.getByTestId("shot-list-status-pill");
  await expect(pills.first()).toBeVisible();
  const count = await pills.count();
  expect(count).toBeGreaterThan(0);
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 424. RouteTag renders inside table rows
// ─────────────────────────────────────────────────────────────────────────────
test("424: shot-list-route-tag renders in table rows", async ({ page, diagnostics }) => {
  await loadShots(page);
  const tags = page.getByTestId("shot-list-route-tag");
  await expect(tags.first()).toBeVisible();
  const count = await tags.count();
  expect(count).toBeGreaterThan(0);
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 425. Stars renders inside table rows
// ─────────────────────────────────────────────────────────────────────────────
test("425: shot-list-stars renders in table rows", async ({ page, diagnostics }) => {
  await loadShots(page);
  const stars = page.getByTestId("shot-list-stars");
  await expect(stars.first()).toBeVisible();
  const count = await stars.count();
  expect(count).toBeGreaterThan(0);
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 426. SceneTag renders inside table rows
// ─────────────────────────────────────────────────────────────────────────────
test("426: shot-list-scene-tag renders in table rows", async ({ page, diagnostics }) => {
  await loadShots(page);
  const tags = page.getByTestId("shot-list-scene-tag");
  await expect(tags.first()).toBeVisible();
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 427. Inspector opens when a row is clicked
// ─────────────────────────────────────────────────────────────────────────────
test("427: clicking a row opens the shot inspector", async ({ page, diagnostics }) => {
  await loadShots(page);
  await page.getByTestId("shot-list-row").first().click();
  await expect(page.getByTestId("shot-list-inspector")).toBeVisible();
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 428. Inspector shows the shot thumb
// ─────────────────────────────────────────────────────────────────────────────
test("428: inspector renders shot-list-thumb", async ({ page, diagnostics }) => {
  await loadShots(page);
  await page.getByTestId("shot-list-row").first().click();
  await expect(page.getByTestId("shot-list-thumb")).toBeVisible();
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 429. Clicking a different row updates the inspector
// ─────────────────────────────────────────────────────────────────────────────
test("429: clicking a second row updates inspector to new shot", async ({ page, diagnostics }) => {
  await loadShots(page);
  const rows = page.getByTestId("shot-list-row");
  await rows.first().click();
  const firstCode = await page.getByTestId("shot-list-inspector").locator(".mono.b").first().textContent();
  // Click the second row if available
  const count = await rows.count();
  if (count > 1) {
    await rows.nth(1).click();
    const secondCode = await page.getByTestId("shot-list-inspector").locator(".mono.b").first().textContent();
    expect(secondCode).not.toBe(firstCode);
  }
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 430. Search input filters rows
// ─────────────────────────────────────────────────────────────────────────────
test("430: search input filters displayed rows", async ({ page, diagnostics }) => {
  await loadShots(page);
  const allRows = await page.getByTestId("shot-list-row").count();
  await page.getByTestId("shot-list-search").fill("S1");
  await page.waitForTimeout(100);
  const filtered = await page.getByTestId("shot-list-row").count();
  expect(filtered).toBeLessThanOrEqual(allRows);
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 431. Empty state appears for impossible search string
// ─────────────────────────────────────────────────────────────────────────────
test("431: empty state renders when search matches nothing", async ({ page, diagnostics }) => {
  await loadShots(page);
  await page.getByTestId("shot-list-search").fill("XYZZY_IMPOSSIBLE_STRING_9999");
  await page.waitForTimeout(100);
  await expect(page.getByTestId("shot-list-empty")).toBeVisible();
  await expect(page.getByTestId("shot-list-row").first()).not.toBeVisible();
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 432. Status filter works — selecting "approved" shows only approved shots
// ─────────────────────────────────────────────────────────────────────────────
test("432: status filter shows only approved shots", async ({ page, diagnostics }) => {
  await loadShots(page);
  await page.getByTestId("shot-list-status-filter").selectOption("approved");
  await page.waitForTimeout(100);
  // All visible status pills should have "approved" class
  const pills = page.getByTestId("shot-list-status-pill");
  const count = await pills.count();
  for (let i = 0; i < count; i++) {
    const cls = await pills.nth(i).getAttribute("class");
    expect(cls).toContain("approved");
  }
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 433. Status filter "planned" shows only planned shots
// ─────────────────────────────────────────────────────────────────────────────
test("433: status filter shows only planned shots", async ({ page, diagnostics }) => {
  await loadShots(page);
  await page.getByTestId("shot-list-status-filter").selectOption("planned");
  await page.waitForTimeout(100);
  const pills = page.getByTestId("shot-list-status-pill");
  const count = await pills.count();
  expect(count).toBeGreaterThan(0);
  for (let i = 0; i < count; i++) {
    const cls = await pills.nth(i).getAttribute("class");
    expect(cls).toContain("planned");
  }
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 434. Safe-action buttons are present in the studio
// ─────────────────────────────────────────────────────────────────────────────
test("434: shot-list-safe-action buttons render", async ({ page, diagnostics }) => {
  await loadShots(page);
  const buttons = page.getByTestId("shot-list-safe-action");
  await expect(buttons.first()).toBeVisible();
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 435. "Queue planned" header button is disabled (security invariant)
// ─────────────────────────────────────────────────────────────────────────────
test("435: Queue planned button is disabled — no auto-generation", async ({ page, diagnostics }) => {
  await loadShots(page);
  const queueBtn = page.getByRole("button", { name: /queue planned/i });
  await expect(queueBtn).toBeDisabled();
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 436. Inspector "Regenerate" button is disabled (security invariant)
// ─────────────────────────────────────────────────────────────────────────────
test("436: inspector Regenerate button is disabled — capability gate required", async ({ page, diagnostics }) => {
  await loadShots(page);
  await page.getByTestId("shot-list-row").first().click();
  await expect(page.getByTestId("shot-list-inspector")).toBeVisible();
  const regenBtn = page.getByTestId("shot-list-inspector").getByRole("button", { name: /regenerate/i });
  await expect(regenBtn).toBeDisabled();
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 437. Clicking safe-action buttons does NOT invoke generation commands
// ─────────────────────────────────────────────────────────────────────────────
test("437: safe-action buttons do not trigger generation commands", async ({ page, diagnostics }) => {
  await loadShots(page);

  // Intercept all mockInvoke calls and record generation-related ones
  await page.evaluate(() => {
    (globalThis as Record<string, string[]>).__genCalls = [];
    const origConsole = console.log.bind(console);
    console.log = (...args: unknown[]) => {
      const msg = args.map(String).join(" ");
      if (/veo|generate_video|queue_veo|run_queue|image_gen/i.test(msg)) {
        (globalThis as Record<string, string[]>).__genCalls.push(msg);
      }
      origConsole(...args);
    };
  });

  await page.getByTestId("shot-list-row").first().click();
  // Try clicking all safe-action buttons
  const btns = page.getByTestId("shot-list-safe-action");
  const count = await btns.count();
  for (let i = 0; i < count; i++) {
    const btn = btns.nth(i);
    const disabled = await btn.isDisabled();
    if (!disabled) {
      await btn.click();
    }
  }
  await page.waitForTimeout(300);

  const genCalls = await page.evaluate(
    () => (globalThis as Record<string, string[]>).__genCalls ?? [],
  );
  expect(genCalls).toEqual([]);
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 438. No runtime errors after full interaction
// ─────────────────────────────────────────────────────────────────────────────
test("438: no runtime errors after navigating, filtering, and inspecting shots", async ({ page, diagnostics }) => {
  await loadShots(page);

  // Navigate shots, search, filter, click row, clear
  await page.getByTestId("shot-list-search").fill("S2");
  await page.waitForTimeout(100);
  await page.getByTestId("shot-list-status-filter").selectOption("all");
  await page.waitForTimeout(100);
  const rows = page.getByTestId("shot-list-row");
  if (await rows.count() > 0) {
    await rows.first().click();
    await expect(page.getByTestId("shot-list-inspector")).toBeVisible();
  }
  await page.getByTestId("shot-list-search").fill("");
  await page.waitForTimeout(100);

  expectNoRuntimeErrors(diagnostics);
});
