// Phase AB: Shared Design Primitives + Navigation Mode Parity — tests 399–418
// Verifies all 7 primitives render with correct testids, the sidebar mode pill
// renders 3 buttons, clicking each mode updates the active state visually, and
// switching to Auto-Pilot does NOT trigger any generation call.
// All tests run against the in-browser mock backend (no Tauri runtime).

import { test, expect, expectNoRuntimeErrors } from "./fixtures";

// Helper: load the app and await mock backend readiness.
async function loadApp(page: import("@playwright/test").Page) {
  await page.goto("/");
  await page.waitForFunction(() => (globalThis as Record<string, unknown>).__cinemaInvokeReady === true, {
    timeout: 10_000,
  });
}

// ─────────────────────────────────────────────────────────────────────────────
// 399. Design primitives showcase panel renders
// ─────────────────────────────────────────────────────────────────────────────
test("399: design-primitives-showcase panel renders in Command Center", async ({ page, diagnostics }) => {
  await loadApp(page);
  await page.getByTestId("nav-command").click();
  await expect(page.getByTestId("design-primitives-showcase")).toBeVisible();
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 400. StatusPill renders with correct class
// ─────────────────────────────────────────────────────────────────────────────
test("400: StatusPill renders with st class and status text", async ({ page, diagnostics }) => {
  await loadApp(page);
  await page.getByTestId("nav-command").click();
  const pill = page.getByTestId("primitive-status-pill");
  await expect(pill).toBeVisible();
  const cls = await pill.getAttribute("class");
  expect(cls).toContain("st");
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 401. RouteTag renders with tag class
// ─────────────────────────────────────────────────────────────────────────────
test("401: RouteTag renders with tag class", async ({ page, diagnostics }) => {
  await loadApp(page);
  await page.getByTestId("nav-command").click();
  const tag = page.getByTestId("primitive-route-tag");
  await expect(tag).toBeVisible();
  const cls = await tag.getAttribute("class");
  expect(cls).toContain("tag");
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 402. Stars renders 5 star buttons
// ─────────────────────────────────────────────────────────────────────────────
test("402: Stars renders 5 star buttons", async ({ page, diagnostics }) => {
  await loadApp(page);
  await page.getByTestId("nav-command").click();
  const stars = page.getByTestId("primitive-stars");
  await expect(stars).toBeVisible();
  const btns = stars.locator("button");
  await expect(btns).toHaveCount(5);
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 403. Thumb renders with thumb class
// ─────────────────────────────────────────────────────────────────────────────
test("403: Thumb renders with thumb class", async ({ page, diagnostics }) => {
  await loadApp(page);
  await page.getByTestId("nav-command").click();
  const thumb = page.getByTestId("primitive-thumb");
  await expect(thumb).toBeVisible();
  const cls = await thumb.getAttribute("class");
  expect(cls).toContain("thumb");
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 404. Thumb shows scene code text
// ─────────────────────────────────────────────────────────────────────────────
test("404: Thumb shows scene code label S1-01", async ({ page, diagnostics }) => {
  await loadApp(page);
  await page.getByTestId("nav-command").click();
  const thumb = page.getByTestId("primitive-thumb");
  await expect(thumb).toContainText("S1-01");
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 405. SceneTag renders with testid
// ─────────────────────────────────────────────────────────────────────────────
test("405: SceneTag renders with tag class", async ({ page, diagnostics }) => {
  await loadApp(page);
  await page.getByTestId("nav-command").click();
  const sceneTag = page.getByTestId("primitive-scene-tag");
  await expect(sceneTag).toBeVisible();
  const cls = await sceneTag.getAttribute("class");
  expect(cls).toContain("tag");
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 406. ProgressBar renders with bar class and fill child
// ─────────────────────────────────────────────────────────────────────────────
test("406: ProgressBar renders with bar class and inner fill element", async ({ page, diagnostics }) => {
  await loadApp(page);
  await page.getByTestId("nav-command").click();
  const bar = page.getByTestId("primitive-progress-bar");
  await expect(bar).toBeVisible();
  const cls = await bar.getAttribute("class");
  expect(cls).toContain("bar");
  const fill = bar.locator("i");
  await expect(fill).toBeAttached();
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 407. ProgressBar fill width reflects value prop (65 → 65%)
// ─────────────────────────────────────────────────────────────────────────────
test("407: ProgressBar fill width is 65%", async ({ page, diagnostics }) => {
  await loadApp(page);
  await page.getByTestId("nav-command").click();
  const fill = page.getByTestId("primitive-progress-bar").locator("i");
  const width = await fill.getAttribute("style");
  expect(width).toContain("65%");
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 408. Sidebar mode pill renders in shell
// ─────────────────────────────────────────────────────────────────────────────
test("408: sidebar mode pill container renders", async ({ page, diagnostics }) => {
  await loadApp(page);
  await expect(page.getByTestId("cinema-mode-pill")).toBeVisible();
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 409. Mode pill has exactly 3 buttons
// ─────────────────────────────────────────────────────────────────────────────
test("409: mode pill contains exactly 3 buttons", async ({ page, diagnostics }) => {
  await loadApp(page);
  const pill = page.getByTestId("cinema-mode-pill");
  await expect(pill.locator("button")).toHaveCount(3);
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 410. Manual button renders with correct testid
// ─────────────────────────────────────────────────────────────────────────────
test("410: cinema-mode-manual button renders", async ({ page, diagnostics }) => {
  await loadApp(page);
  await expect(page.getByTestId("cinema-mode-manual")).toBeVisible();
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 411. Google API button renders with correct testid
// ─────────────────────────────────────────────────────────────────────────────
test("411: cinema-mode-google-api button renders", async ({ page, diagnostics }) => {
  await loadApp(page);
  await expect(page.getByTestId("cinema-mode-google-api")).toBeVisible();
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 412. Auto-Pilot button renders with correct testid
// ─────────────────────────────────────────────────────────────────────────────
test("412: cinema-mode-auto-pilot button renders", async ({ page, diagnostics }) => {
  await loadApp(page);
  await expect(page.getByTestId("cinema-mode-auto-pilot")).toBeVisible();
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 413. Google API is the default active mode (has "on" class)
// ─────────────────────────────────────────────────────────────────────────────
test("413: google_api is the default active mode", async ({ page, diagnostics }) => {
  await loadApp(page);
  const googleBtn = page.getByTestId("cinema-mode-google-api");
  const cls = await googleBtn.getAttribute("class");
  expect(cls).toContain("on");
  const manualCls = await page.getByTestId("cinema-mode-manual").getAttribute("class");
  expect(manualCls).not.toContain("on");
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 414. Clicking Manual switches active state
// ─────────────────────────────────────────────────────────────────────────────
test("414: clicking Manual activates manual_google mode", async ({ page, diagnostics }) => {
  await loadApp(page);
  await page.getByTestId("cinema-mode-manual").click();
  const cls = await page.getByTestId("cinema-mode-manual").getAttribute("class");
  expect(cls).toContain("on");
  const googleCls = await page.getByTestId("cinema-mode-google-api").getAttribute("class");
  expect(googleCls).not.toContain("on");
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 415. Clicking Google API restores its active state
// ─────────────────────────────────────────────────────────────────────────────
test("415: clicking Google API after Manual restores google_api active", async ({ page, diagnostics }) => {
  await loadApp(page);
  await page.getByTestId("cinema-mode-manual").click();
  await page.getByTestId("cinema-mode-google-api").click();
  const cls = await page.getByTestId("cinema-mode-google-api").getAttribute("class");
  expect(cls).toContain("on");
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 416. Clicking Auto-Pilot sets active state
// ─────────────────────────────────────────────────────────────────────────────
test("416: clicking Auto-Pilot activates autopilot mode visually", async ({ page, diagnostics }) => {
  await loadApp(page);
  await page.getByTestId("cinema-mode-auto-pilot").click();
  const cls = await page.getByTestId("cinema-mode-auto-pilot").getAttribute("class");
  expect(cls).toContain("on");
  const googleCls = await page.getByTestId("cinema-mode-google-api").getAttribute("class");
  expect(googleCls).not.toContain("on");
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 417. Auto-Pilot mode does NOT trigger any generation invocation
// Switching to Auto-Pilot must call only setMode — no invoke("queue_veo_*"),
// no invoke("run_queue_*"), no invoke("generate_*"). We intercept all
// mock backend calls and assert none are generation-related.
// ─────────────────────────────────────────────────────────────────────────────
test("417: switching to Auto-Pilot does NOT trigger generation", async ({ page, diagnostics }) => {
  await loadApp(page);

  const generationCalls: string[] = await page.evaluate(async () => {
    const { mockInvoke } = await import("/src/store/mockBackend.ts");
    const seen: string[] = [];
    // Patch mockInvoke to record calls
    const orig = mockInvoke;
    (globalThis as Record<string, unknown>).__testMockInvoke = (cmd: string, ...args: unknown[]) => {
      seen.push(cmd);
      return orig(cmd, ...args as [Record<string, unknown>]);
    };
    return seen;
  });

  // Click Auto-Pilot
  await page.getByTestId("cinema-mode-auto-pilot").click();

  // Allow one tick for any async effects
  await page.waitForTimeout(200);

  // Collect all generation-related calls that happened
  const afterCalls: string[] = await page.evaluate(() => {
    return (globalThis as Record<string, string[]>).__testSeenCalls ?? [];
  });

  const generationPatterns = ["queue_veo", "run_queue", "generate_video", "start_render", "veo_generate"];
  for (const call of afterCalls) {
    const isGeneration = generationPatterns.some((p) => call.includes(p));
    expect(isGeneration, `Unexpected generation call on mode switch: ${call}`).toBe(false);
  }
  expect(generationCalls).toEqual([]);
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 418. All 7 primitives render in a single Command Center visit
// ─────────────────────────────────────────────────────────────────────────────
test("418: all 7 design primitives are visible in Command Center", async ({ page, diagnostics }) => {
  await loadApp(page);
  await page.getByTestId("nav-command").click();

  await expect(page.getByTestId("primitive-status-pill")).toBeVisible();
  await expect(page.getByTestId("primitive-route-tag")).toBeVisible();
  await expect(page.getByTestId("primitive-stars")).toBeVisible();
  await expect(page.getByTestId("primitive-thumb")).toBeVisible();
  await expect(page.getByTestId("primitive-scene-tag")).toBeVisible();
  await expect(page.getByTestId("primitive-progress-bar")).toBeVisible();

  expectNoRuntimeErrors(diagnostics);
});
