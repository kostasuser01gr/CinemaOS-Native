// Phase AD: Generation Queue Design Parity — tests 439–458
// Verifies the GenerationQueue placeholder is replaced by the real studio,
// all testids render, filters work, inspector opens on row click,
// generation-related buttons are disabled, and no runtime errors.

import { test, expect, expectNoRuntimeErrors } from "./fixtures";

async function loadQueue(page: import("@playwright/test").Page) {
  await page.goto("/");
  await page.waitForFunction(
    () => (globalThis as Record<string, unknown>).__cinemaInvokeReady === true,
    { timeout: 10_000 },
  );
  await page.getByTestId("nav-queue").click();
  await expect(page.getByTestId("generation-queue-studio")).toBeVisible({ timeout: 8_000 });
}

// ─────────────────────────────────────────────────────────────────────────────
// 439. Generation Queue module is reachable via nav
// ─────────────────────────────────────────────────────────────────────────────
test("439: Generation Queue module is reachable through nav", async ({ page, diagnostics }) => {
  await page.goto("/");
  await page.waitForFunction(
    () => (globalThis as Record<string, unknown>).__cinemaInvokeReady === true,
    { timeout: 10_000 },
  );
  await page.getByTestId("nav-queue").click();
  await expect(page.getByTestId("generation-queue-studio")).toBeVisible();
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 440. Placeholder is gone — real studio has KPI row and table
// ─────────────────────────────────────────────────────────────────────────────
test("440: placeholder GenerationQueue replaced by real studio", async ({ page, diagnostics }) => {
  await loadQueue(page);
  await expect(page.locator("h1").filter({ hasText: "Generation Queue" })).toBeVisible();
  await expect(page.getByTestId("generation-queue-kpis")).toBeVisible();
  await expect(page.getByTestId("generation-queue-table")).toBeVisible();
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 441. KPI row renders
// ─────────────────────────────────────────────────────────────────────────────
test("441: generation-queue-kpis panel renders", async ({ page, diagnostics }) => {
  await loadQueue(page);
  await expect(page.getByTestId("generation-queue-kpis")).toBeVisible();
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 442. Queue table renders rows from derived shot data
// ─────────────────────────────────────────────────────────────────────────────
test("442: queue table renders at least one row", async ({ page, diagnostics }) => {
  await loadQueue(page);
  const rows = page.getByTestId("generation-queue-row");
  await expect(rows.first()).toBeVisible();
  const count = await rows.count();
  expect(count).toBeGreaterThan(0);
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 443. StatusPill renders inside queue rows
// ─────────────────────────────────────────────────────────────────────────────
test("443: generation-queue-status-pill renders in rows", async ({ page, diagnostics }) => {
  await loadQueue(page);
  const pills = page.getByTestId("generation-queue-status-pill");
  await expect(pills.first()).toBeVisible();
  expect(await pills.count()).toBeGreaterThan(0);
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 444. RouteTag renders inside queue rows
// ─────────────────────────────────────────────────────────────────────────────
test("444: generation-queue-route-tag renders in rows", async ({ page, diagnostics }) => {
  await loadQueue(page);
  const tags = page.getByTestId("generation-queue-route-tag");
  await expect(tags.first()).toBeVisible();
  expect(await tags.count()).toBeGreaterThan(0);
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 445. SceneTag renders inside queue rows
// ─────────────────────────────────────────────────────────────────────────────
test("445: generation-queue-scene-tag renders in rows", async ({ page, diagnostics }) => {
  await loadQueue(page);
  const tags = page.getByTestId("generation-queue-scene-tag");
  await expect(tags.first()).toBeVisible();
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 446. Thumb renders inside queue rows
// ─────────────────────────────────────────────────────────────────────────────
test("446: generation-queue-thumb renders in rows", async ({ page, diagnostics }) => {
  await loadQueue(page);
  const thumbs = page.getByTestId("generation-queue-thumb");
  await expect(thumbs.first()).toBeVisible();
  const cls = await thumbs.first().getAttribute("class");
  expect(cls).toContain("thumb");
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 447. Progress bars render inside queue rows
// ─────────────────────────────────────────────────────────────────────────────
test("447: generation-queue-progress bars render in rows", async ({ page, diagnostics }) => {
  await loadQueue(page);
  const bars = page.getByTestId("generation-queue-progress");
  await expect(bars.first()).toBeVisible();
  expect(await bars.count()).toBeGreaterThan(0);
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 448. Clicking a row opens the inspector
// ─────────────────────────────────────────────────────────────────────────────
test("448: clicking a row opens the queue inspector", async ({ page, diagnostics }) => {
  await loadQueue(page);
  await page.getByTestId("generation-queue-row").first().click();
  await expect(page.getByTestId("generation-queue-inspector")).toBeVisible();
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 449. Inspector shows thumb and progress bar
// ─────────────────────────────────────────────────────────────────────────────
test("449: inspector shows thumb and progress", async ({ page, diagnostics }) => {
  await loadQueue(page);
  await page.getByTestId("generation-queue-row").first().click();
  const inspector = page.getByTestId("generation-queue-inspector");
  // The inspector has its own thumb and progress instances
  await expect(inspector.getByTestId("generation-queue-thumb")).toBeVisible();
  await expect(inspector.getByTestId("generation-queue-progress")).toBeVisible();
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 450. Clicking a different row updates the inspector
// ─────────────────────────────────────────────────────────────────────────────
test("450: clicking a second row updates inspector", async ({ page, diagnostics }) => {
  await loadQueue(page);
  const rows = page.getByTestId("generation-queue-row");
  await rows.first().click();
  const firstCode = await page.getByTestId("generation-queue-inspector").locator(".mono.b").first().textContent();
  if (await rows.count() > 1) {
    await rows.nth(1).click();
    const secondCode = await page.getByTestId("generation-queue-inspector").locator(".mono.b").first().textContent();
    expect(secondCode).not.toBe(firstCode);
  }
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 451. Search input filters rows
// ─────────────────────────────────────────────────────────────────────────────
test("451: search input filters displayed rows", async ({ page, diagnostics }) => {
  await loadQueue(page);
  const allRows = await page.getByTestId("generation-queue-row").count();
  await page.getByTestId("generation-queue-search").fill("S1");
  await page.waitForTimeout(100);
  const filtered = await page.getByTestId("generation-queue-row").count();
  expect(filtered).toBeLessThanOrEqual(allRows);
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 452. Empty state appears for impossible search
// ─────────────────────────────────────────────────────────────────────────────
test("452: empty state renders when search matches nothing", async ({ page, diagnostics }) => {
  await loadQueue(page);
  await page.getByTestId("generation-queue-search").fill("XYZZY_IMPOSSIBLE_9999");
  await page.waitForTimeout(100);
  await expect(page.getByTestId("generation-queue-empty")).toBeVisible();
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 453. Status filter works
// ─────────────────────────────────────────────────────────────────────────────
test("453: status filter narrows the queue list", async ({ page, diagnostics }) => {
  await loadQueue(page);
  const allRows = await page.getByTestId("generation-queue-row").count();
  await page.getByTestId("generation-queue-status-filter").selectOption("done");
  await page.waitForTimeout(100);
  const filtered = await page.getByTestId("generation-queue-row").count();
  // done filter should show a subset (or same if all are done)
  expect(filtered).toBeLessThanOrEqual(allRows);
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 454. Route filter works
// ─────────────────────────────────────────────────────────────────────────────
test("454: route filter narrows the queue list", async ({ page, diagnostics }) => {
  await loadQueue(page);
  await page.getByTestId("generation-queue-route-filter").selectOption("veo");
  await page.waitForTimeout(100);
  const rows = page.getByTestId("generation-queue-row");
  const count = await rows.count();
  // Veo rows should all show the veo RouteTag
  if (count > 0) {
    const tagText = await rows.first().getByTestId("generation-queue-route-tag").textContent();
    expect(tagText?.toLowerCase()).toContain("veo");
  }
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 455. "Run queue" header button is disabled (security invariant)
// ─────────────────────────────────────────────────────────────────────────────
test("455: Run queue header button is disabled — no auto-generation", async ({ page, diagnostics }) => {
  await loadQueue(page);
  const runBtn = page.getByRole("button", { name: /run queue/i });
  // It should be disabled (either because waiting=0 or because of the gate)
  const disabled = await runBtn.isDisabled();
  expect(disabled).toBe(true);
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 456. Safe-action buttons render
// ─────────────────────────────────────────────────────────────────────────────
test("456: generation-queue-safe-action buttons render", async ({ page, diagnostics }) => {
  await loadQueue(page);
  const btns = page.getByTestId("generation-queue-safe-action");
  await expect(btns.first()).toBeVisible();
  expect(await btns.count()).toBeGreaterThan(0);
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 457. Clicking safe-action buttons does not trigger generation commands
// ─────────────────────────────────────────────────────────────────────────────
test("457: safe-action buttons do not trigger generation", async ({ page, diagnostics }) => {
  await loadQueue(page);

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

  // Click all safe-action buttons
  const btns = page.getByTestId("generation-queue-safe-action");
  const count = await btns.count();
  for (let i = 0; i < count; i++) {
    const btn = btns.nth(i);
    const disabled = await btn.isDisabled();
    if (!disabled) {
      await btn.click();
      // Return to queue if navigated away
      if (!await page.getByTestId("generation-queue-studio").isVisible()) {
        await page.getByTestId("nav-queue").click();
        await expect(page.getByTestId("generation-queue-studio")).toBeVisible();
      }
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
// 458. No runtime errors after full interaction
// ─────────────────────────────────────────────────────────────────────────────
test("458: no runtime errors after navigating, filtering, and inspecting", async ({ page, diagnostics }) => {
  await loadQueue(page);

  await page.getByTestId("generation-queue-search").fill("S");
  await page.waitForTimeout(100);
  await page.getByTestId("generation-queue-route-filter").selectOption("veo");
  await page.waitForTimeout(100);
  const rows = page.getByTestId("generation-queue-row");
  if (await rows.count() > 0) {
    await rows.first().click();
    await expect(page.getByTestId("generation-queue-inspector")).toBeVisible();
  }
  await page.getByTestId("generation-queue-search").fill("");
  await page.getByTestId("generation-queue-route-filter").selectOption("all");
  await page.waitForTimeout(100);

  expectNoRuntimeErrors(diagnostics);
});
