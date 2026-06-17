// Phase BF — Native Build Artifact Verification + Install QA Lock (tests 991–1010)
// Regression guard verifying app stability, all 29 modules, safety invariants,
// and data surface completeness after the native build handoff lock.
import { test, expect } from "@playwright/test";

const NAV_ALL = [
  "nav-command", "nav-library", "nav-script", "nav-scenes", "nav-shots",
  "nav-characters", "nav-locations", "nav-prompts", "nav-integration",
  "nav-queue", "nav-assets", "nav-review", "nav-timeline", "nav-captions",
  "nav-audio", "nav-visual", "nav-render", "nav-qa", "nav-process",
  "nav-submission", "nav-nodes", "nav-agents", "nav-health", "nav-audit",
  "nav-delivery", "nav-native", "nav-capability", "nav-gemini_prod", "nav-ai_drafts",
];

test.describe("Phase BF — Native Build Artifact Verification + Install QA Lock", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/");
    await page.waitForFunction(
      () => (globalThis as unknown as Record<string, unknown>).__cinemaInvokeReady === true,
      undefined,
      { timeout: 10000 }
    );
  });

  // ── 991: App shell loads after BE ────────────────────────────────────────

  test("991 app shell loads with expected structure after Phase BE", async ({ page }) => {
    await expect(page.locator('[data-testid="app-shell"]')).toBeVisible();
    await expect(page.locator('[data-testid="cinema-mode-pill"]')).toBeVisible();
  });

  // ── 992: Command center reachable ────────────────────────────────────────

  test("992 command center reachable in native build state", async ({ page }) => {
    await page.getByTestId("nav-command").click();
    await expect(page.locator('[data-testid="command-center"]')).toBeVisible({ timeout: 5000 });
  });

  // ── 993: Project library reachable ──────────────────────────────────────

  test("993 project library reachable in native build state", async ({ page }) => {
    await page.getByTestId("nav-library").click();
    await expect(page.locator('[data-testid="project-library-studio"]')).toBeVisible({ timeout: 5000 });
  });

  // ── 994: Google integration reachable ───────────────────────────────────

  test("994 google integration studio reachable in native build state", async ({ page }) => {
    await page.getByTestId("nav-integration").click();
    await expect(page.locator('[data-testid="google-integration-studio"]')).toBeVisible({ timeout: 5000 });
  });

  // ── 995: Audio/visual/process/submission modules reachable ───────────────

  test("995 deliver-group modules all reachable", async ({ page }) => {
    const DELIVER: [string, string][] = [
      ["nav-audio",      "audio-studio"],
      ["nav-visual",     "visual-look-studio"],
      ["nav-process",    "process-note-studio"],
      ["nav-submission", "submission-pack-studio"],
    ];
    for (const [navId, rootId] of DELIVER) {
      await page.getByTestId(navId).click();
      await expect(page.locator(`[data-testid="${rootId}"]`)).toBeVisible({ timeout: 5000 });
    }
  });

  // ── 996: Render/qa/timeline/captions modules reachable ──────────────────

  test("996 production core modules all reachable", async ({ page }) => {
    const CORE: [string, string][] = [
      ["nav-render",   "render-module"],
      ["nav-qa",       "qa-module"],
      ["nav-timeline", "timeline-module"],
      ["nav-captions", "caption-module"],
    ];
    for (const [navId, rootId] of CORE) {
      await page.getByTestId(navId).click();
      await expect(page.locator(`[data-testid="${rootId}"]`)).toBeVisible({ timeout: 5000 });
    }
  });

  // ── 997: Native/capability/delivery modules reachable ───────────────────

  test("997 system and ops modules all reachable", async ({ page }) => {
    const OPS: [string, string][] = [
      ["nav-native",     "native-readiness-panel"],
      ["nav-capability", "capability-center-panel"],
      ["nav-delivery",   "delivery-panel"],
    ];
    for (const [navId, rootId] of OPS) {
      await page.getByTestId(navId).click();
      await expect(page.locator(`[data-testid="${rootId}"]`)).toBeVisible({ timeout: 5000 });
    }
  });

  // ── 998: All 29 nav buttons visible ────────────────────────────────────

  test("998 all 29 nav buttons remain visible in native build state", async ({ page }) => {
    for (const navId of NAV_ALL) {
      await expect(page.getByTestId(navId)).toBeVisible({ timeout: 3000 });
    }
    expect(NAV_ALL).toHaveLength(29);
  });

  // ── 999: Topbar mode pills visible ─────────────────────────────────────

  test("999 topbar mode pills remain visible in native build state", async ({ page }) => {
    await expect(page.locator('[data-testid="cinema-mode-pill"]')).toBeVisible();
    await expect(page.locator('[data-testid="cinema-mode-manual"]')).toBeVisible();
    await expect(page.locator('[data-testid="cinema-mode-google-api"]')).toBeVisible();
    await expect(page.locator('[data-testid="cinema-mode-auto-pilot"]')).toBeVisible();
  });

  // ── 1000: Command chat input visible and safe ──────────────────────────

  test("1000 command chat input is visible by default and run-command is disabled when empty", async ({ page }) => {
    await expect(page.locator('[data-testid="command-input"]')).toBeVisible({ timeout: 5000 });
    await expect(page.locator('[data-testid="run-command"]')).toBeDisabled();
  });

  // ── 1001: Unsafe buttons disabled ─────────────────────────────────────

  test("1001 unsafe generation upload and publish buttons remain disabled", async ({ page }) => {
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

  // ── 1002: No Placeholder text in primary app shell ─────────────────────

  test("1002 no Placeholder or Coming Soon text in primary app shell", async ({ page }) => {
    const text = await page.locator("main").innerText();
    expect(text).not.toMatch(/coming soon/i);
    expect(text).not.toMatch(/not implemented/i);
  });

  // ── 1003: No console errors during native-build navigation sweep ────────

  test("1003 no page errors during native-build 8-module navigation sweep", async ({ page }) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (err) => pageErrors.push(err.message));

    const SWEEP: [string, string][] = [
      ["nav-command",  "command-center"],
      ["nav-timeline", "timeline-module"],
      ["nav-render",   "render-module"],
      ["nav-qa",       "qa-module"],
      ["nav-agents",   "agent-panel-module"],
      ["nav-nodes",    "node-graph-module"],
      ["nav-library",  "project-library-studio"],
      ["nav-audio",    "audio-studio"],
    ];
    for (const [navId, rootId] of SWEEP) {
      await page.getByTestId(navId).click();
      await expect(page.locator(`[data-testid="${rootId}"]`)).toBeVisible({ timeout: 5000 });
    }
    expect(pageErrors).toHaveLength(0);
  });

  // ── 1004: Module fallback does not remain stuck ─────────────────────────

  test("1004 module fallback does not remain stuck after 5-module navigation", async ({ page }) => {
    const MODULES: [string, string][] = [
      ["nav-command",  "command-center"],
      ["nav-script",   "script-studio"],
      ["nav-scenes",   "scene-planner-studio"],
      ["nav-shots",    "shot-list-studio"],
      ["nav-assets",   "asset-manager-studio"],
    ];
    for (const [navId, rootId] of MODULES) {
      await page.getByTestId(navId).click();
      await expect(page.locator(`[data-testid="${rootId}"]`)).toBeVisible({ timeout: 5000 });
      await expect(page.locator('[data-testid="module-loading"]')).toHaveCount(0);
    }
  });

  // ── 1005: Module error boundary present ────────────────────────────────

  test("1005 module error boundary wrapper is present in DOM", async ({ page }) => {
    await expect(page.locator('[data-testid="module-error-boundary"]')).toHaveCount(1);
    await expect(page.locator('[data-testid="module-error-fallback"]')).toHaveCount(0);
  });

  // ── 1006: Timeline data still shows expected items ──────────────────────

  test("1006 timeline-module still shows exactly 8 timeline-item elements", async ({ page }) => {
    await page.getByTestId("nav-timeline").click();
    await expect(page.locator('[data-testid="timeline-module"]')).toBeVisible({ timeout: 5000 });
    expect(await page.locator('[data-testid="timeline-item"]').count()).toBe(8);
  });

  // ── 1007: Captions still show expected preset chips ─────────────────────

  test("1007 caption-module still shows exactly 4 cap-preset-chip elements", async ({ page }) => {
    await page.getByTestId("nav-captions").click();
    await expect(page.locator('[data-testid="caption-module"]')).toBeVisible({ timeout: 5000 });
    expect(await page.locator('[data-testid^="cap-preset-chip"]').count()).toBe(4);
  });

  // ── 1008: Agent ecosystem shows at least one agent card ─────────────────

  test("1008 agent-panel-module shows at least 1 agent-card", async ({ page }) => {
    await page.getByTestId("nav-agents").click();
    await expect(page.locator('[data-testid="agent-panel-module"]')).toBeVisible({ timeout: 5000 });
    expect(await page.locator('[data-testid^="agent-card-"]').count()).toBeGreaterThanOrEqual(1);
  });

  // ── 1009: Node graph shows node-graph-grid ─────────────────────────────

  test("1009 node-graph-module shows node-graph-grid and refresh-workflow", async ({ page }) => {
    await page.getByTestId("nav-nodes").click();
    await expect(page.locator('[data-testid="node-graph-module"]')).toBeVisible({ timeout: 5000 });
    await expect(page.locator('[data-testid="node-graph-grid"]')).toBeVisible();
    await expect(page.locator('[data-testid="refresh-workflow"]')).toBeVisible();
  });

  // ── 1010: Final native build stability sweep ────────────────────────────

  test("1010 final native build stability sweep across 12 modules completes cleanly", async ({ page }) => {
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

    // Data invariants hold after the full sweep
    await page.getByTestId("nav-timeline").click();
    expect(await page.locator('[data-testid="timeline-item"]').count()).toBe(8);

    expect(pageErrors).toHaveLength(0);
  });
});
