// Phase BG — Native Artifact Inventory + Local Build Execution Lock (tests 1011–1030)
// Regression guard verifying app stability, all module groups, data surface
// completeness, and safety invariants after native build artifact inventory lock.
import { test, expect } from "@playwright/test";

const NAV_ALL = [
  "nav-command", "nav-library", "nav-script", "nav-scenes", "nav-shots",
  "nav-characters", "nav-locations", "nav-prompts", "nav-integration",
  "nav-queue", "nav-assets", "nav-review", "nav-timeline", "nav-captions",
  "nav-audio", "nav-visual", "nav-render", "nav-qa", "nav-process",
  "nav-submission", "nav-nodes", "nav-agents", "nav-health", "nav-audit",
  "nav-delivery", "nav-native", "nav-capability", "nav-gemini_prod", "nav-ai_drafts",
];

test.describe("Phase BG — Native Artifact Inventory + Local Build Execution Lock", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/");
    await page.waitForFunction(
      () => (globalThis as unknown as Record<string, unknown>).__cinemaInvokeReady === true,
      undefined,
      { timeout: 10000 }
    );
  });

  // ── 1011: App shell loads after native artifact phase ─────────────────────

  test("1011 app shell loads with expected structure after Phase BG", async ({ page }) => {
    await expect(page.locator('[data-testid="app-shell"]')).toBeVisible();
    await expect(page.locator('[data-testid="cinema-mode-pill"]')).toBeVisible();
  });

  // ── 1012: Command center reachable ────────────────────────────────────────

  test("1012 command center reachable in artifact inventory state", async ({ page }) => {
    await page.getByTestId("nav-command").click();
    await expect(page.locator('[data-testid="command-center"]')).toBeVisible({ timeout: 5000 });
    await expect(page.locator('[data-testid="cc-pipeline"]')).toBeVisible();
  });

  // ── 1013: Project library reachable ──────────────────────────────────────

  test("1013 project library reachable in artifact inventory state", async ({ page }) => {
    await page.getByTestId("nav-library").click();
    await expect(page.locator('[data-testid="project-library-studio"]')).toBeVisible({ timeout: 5000 });
  });

  // ── 1014: Native readiness module reachable ───────────────────────────────

  test("1014 native readiness panel reachable in artifact inventory state", async ({ page }) => {
    await page.getByTestId("nav-native").click();
    await expect(page.locator('[data-testid="native-readiness-panel"]')).toBeVisible({ timeout: 5000 });
  });

  // ── 1015: Capability center reachable ────────────────────────────────────

  test("1015 capability center reachable in artifact inventory state", async ({ page }) => {
    await page.getByTestId("nav-capability").click();
    await expect(page.locator('[data-testid="capability-center-panel"]')).toBeVisible({ timeout: 5000 });
  });

  // ── 1016: Delivery module reachable ──────────────────────────────────────

  test("1016 delivery panel reachable in artifact inventory state", async ({ page }) => {
    await page.getByTestId("nav-delivery").click();
    await expect(page.locator('[data-testid="delivery-panel"]')).toBeVisible({ timeout: 5000 });
  });

  // ── 1017: Google integration reachable ───────────────────────────────────

  test("1017 google integration studio reachable in artifact inventory state", async ({ page }) => {
    await page.getByTestId("nav-integration").click();
    await expect(page.locator('[data-testid="google-integration-studio"]')).toBeVisible({ timeout: 5000 });
  });

  // ── 1018: Render module reachable ─────────────────────────────────────────

  test("1018 render module reachable and shows preset content", async ({ page }) => {
    await page.getByTestId("nav-render").click();
    await expect(page.locator('[data-testid="render-module"]')).toBeVisible({ timeout: 5000 });
    const presets = page.locator(".preset-card, .render-preset, .card-grid .panel-2");
    expect(await presets.count()).toBeGreaterThanOrEqual(5);
  });

  // ── 1019: QA module reachable ─────────────────────────────────────────────

  test("1019 qa-module reachable and shows qa-compliance element", async ({ page }) => {
    await page.getByTestId("nav-qa").click();
    await expect(page.locator('[data-testid="qa-module"]')).toBeVisible({ timeout: 5000 });
    await expect(page.locator('[data-testid="qa-compliance"]')).toBeVisible();
  });

  // ── 1020: Node graph reachable ────────────────────────────────────────────

  test("1020 node-graph-module reachable and shows grid", async ({ page }) => {
    await page.getByTestId("nav-nodes").click();
    await expect(page.locator('[data-testid="node-graph-module"]')).toBeVisible({ timeout: 5000 });
    await expect(page.locator('[data-testid="node-graph-grid"]')).toBeVisible();
  });

  // ── 1021: All 29 nav buttons visible ─────────────────────────────────────

  test("1021 all 29 nav buttons remain visible in artifact inventory state", async ({ page }) => {
    for (const navId of NAV_ALL) {
      await expect(page.getByTestId(navId)).toBeVisible({ timeout: 3000 });
    }
    expect(NAV_ALL).toHaveLength(29);
  });

  // ── 1022: Topbar mode pills visible ──────────────────────────────────────

  test("1022 topbar mode pills remain visible in artifact inventory state", async ({ page }) => {
    await expect(page.locator('[data-testid="cinema-mode-pill"]')).toBeVisible();
    await expect(page.locator('[data-testid="cinema-mode-manual"]')).toBeVisible();
    await expect(page.locator('[data-testid="cinema-mode-google-api"]')).toBeVisible();
    await expect(page.locator('[data-testid="cinema-mode-auto-pilot"]')).toBeVisible();
  });

  // ── 1023: Command chat input visible and safe ─────────────────────────────

  test("1023 command chat input visible and run-command disabled when empty", async ({ page }) => {
    await expect(page.locator('[data-testid="command-input"]')).toBeVisible({ timeout: 5000 });
    await expect(page.locator('[data-testid="run-command"]')).toBeDisabled();
  });

  // ── 1024: Unsafe buttons disabled ────────────────────────────────────────

  test("1024 unsafe generation upload and publish buttons remain disabled", async ({ page }) => {
    await page.getByTestId("nav-render").click();
    await expect(page.locator('[data-testid="render-module"]')).toBeVisible({ timeout: 5000 });
    const unsafe = page.locator(
      '[data-testid="render-start-btn"],[data-testid="upload-btn"],[data-testid="publish-btn"],[data-testid="auto-pilot-btn"]'
    );
    const count = await unsafe.count();
    for (let i = 0; i < count; i++) {
      await expect(unsafe.nth(i)).toBeDisabled();
    }
  });

  // ── 1025: No Placeholder text in primary shell ────────────────────────────

  test("1025 no Placeholder or Coming Soon text in primary app shell", async ({ page }) => {
    const text = await page.locator("main").innerText();
    expect(text).not.toMatch(/coming soon/i);
    expect(text).not.toMatch(/not implemented/i);
  });

  // ── 1026: No console errors during navigation sweep ──────────────────────

  test("1026 no page errors during native artifact 8-module navigation sweep", async ({ page }) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (err) => pageErrors.push(err.message));

    const SWEEP: [string, string][] = [
      ["nav-command",  "command-center"],
      ["nav-render",   "render-module"],
      ["nav-timeline", "timeline-module"],
      ["nav-qa",       "qa-module"],
      ["nav-agents",   "agent-panel-module"],
      ["nav-nodes",    "node-graph-module"],
      ["nav-library",  "project-library-studio"],
      ["nav-captions", "caption-module"],
    ];
    for (const [navId, rootId] of SWEEP) {
      await page.getByTestId(navId).click();
      await expect(page.locator(`[data-testid="${rootId}"]`)).toBeVisible({ timeout: 5000 });
    }
    expect(pageErrors).toHaveLength(0);
  });

  // ── 1027: Module error boundary remains present ───────────────────────────

  test("1027 module error boundary wrapper is present and no fallback showing", async ({ page }) => {
    await expect(page.locator('[data-testid="module-error-boundary"]')).toHaveCount(1);
    await expect(page.locator('[data-testid="module-error-fallback"]')).toHaveCount(0);
  });

  // ── 1028: Timeline and captions data still render ────────────────────────

  test("1028 timeline shows 8 items and captions shows 4 preset chips", async ({ page }) => {
    await page.getByTestId("nav-timeline").click();
    await expect(page.locator('[data-testid="timeline-module"]')).toBeVisible({ timeout: 5000 });
    expect(await page.locator('[data-testid="timeline-item"]').count()).toBe(8);

    await page.getByTestId("nav-captions").click();
    await expect(page.locator('[data-testid="caption-module"]')).toBeVisible({ timeout: 5000 });
    expect(await page.locator('[data-testid^="cap-preset-chip"]').count()).toBe(4);
  });

  // ── 1029: Agent and node graph data still render ──────────────────────────

  test("1029 agent-panel shows at least 1 agent-card and node-graph shows grid", async ({ page }) => {
    await page.getByTestId("nav-agents").click();
    await expect(page.locator('[data-testid="agent-panel-module"]')).toBeVisible({ timeout: 5000 });
    expect(await page.locator('[data-testid^="agent-card-"]').count()).toBeGreaterThanOrEqual(1);

    await page.getByTestId("nav-nodes").click();
    await expect(page.locator('[data-testid="node-graph-module"]')).toBeVisible({ timeout: 5000 });
    await expect(page.locator('[data-testid="node-graph-grid"]')).toBeVisible();
  });

  // ── 1030: Final native artifact stability sweep ───────────────────────────

  test("1030 final native artifact stability sweep across 12 modules completes cleanly", async ({ page }) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (err) => pageErrors.push(err.message));

    const SWEEP: [string, string][] = [
      ["nav-command",    "command-center"],
      ["nav-library",    "project-library-studio"],
      ["nav-timeline",   "timeline-module"],
      ["nav-captions",   "caption-module"],
      ["nav-render",     "render-module"],
      ["nav-qa",         "qa-module"],
      ["nav-agents",     "agent-panel-module"],
      ["nav-nodes",      "node-graph-module"],
      ["nav-shots",      "shot-list-studio"],
      ["nav-scenes",     "scene-planner-studio"],
      ["nav-audio",      "audio-studio"],
      ["nav-assets",     "asset-manager-studio"],
    ];
    for (const [navId, rootId] of SWEEP) {
      await page.getByTestId(navId).click();
      await expect(page.locator(`[data-testid="${rootId}"]`)).toBeVisible({ timeout: 5000 });
    }

    // Timeline invariant holds after full sweep
    await page.getByTestId("nav-timeline").click();
    expect(await page.locator('[data-testid="timeline-item"]').count()).toBe(8);

    expect(pageErrors).toHaveLength(0);
  });
});
