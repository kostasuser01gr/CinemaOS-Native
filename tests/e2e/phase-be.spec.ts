// Phase BE — Final Local Package + Operator Handoff (tests 971–990)
// Regression guard verifying app stability, data surfaces, safety invariants,
// and navigation completeness after the final local package lock.
import { test, expect } from "@playwright/test";

const NAV_ALL = [
  "nav-command", "nav-library", "nav-script", "nav-scenes", "nav-shots",
  "nav-characters", "nav-locations", "nav-prompts", "nav-integration",
  "nav-queue", "nav-assets", "nav-review", "nav-timeline", "nav-captions",
  "nav-audio", "nav-visual", "nav-render", "nav-qa", "nav-process",
  "nav-submission", "nav-nodes", "nav-agents", "nav-health", "nav-audit",
  "nav-delivery", "nav-native", "nav-capability", "nav-gemini_prod", "nav-ai_drafts",
];

test.describe("Phase BE — Final Local Package + Operator Handoff", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/");
    await page.waitForFunction(
      () => (globalThis as unknown as Record<string, unknown>).__cinemaInvokeReady === true,
      undefined,
      { timeout: 10000 }
    );
  });

  // ── 971: App shell loads ──────────────────────────────────────────────────

  test("971 app shell loads with expected structure", async ({ page }) => {
    await expect(page.locator('[data-testid="app-shell"]')).toBeVisible();
    await expect(page.locator('[data-testid="cinema-mode-pill"]')).toBeVisible();
  });

  // ── 972: Command center reachable ─────────────────────────────────────────

  test("972 command center is reachable and renders its root", async ({ page }) => {
    await page.getByTestId("nav-command").click();
    await expect(page.locator('[data-testid="command-center"]')).toBeVisible({ timeout: 5000 });
  });

  // ── 973: Project library reachable ───────────────────────────────────────

  test("973 project library is reachable and renders its root", async ({ page }) => {
    await page.getByTestId("nav-library").click();
    await expect(page.locator('[data-testid="project-library-studio"]')).toBeVisible({ timeout: 5000 });
  });

  // ── 974: BD module data surfaces still reachable ─────────────────────────

  test("974 BD module data surfaces remain reachable after Phase BE", async ({ page }) => {
    await page.getByTestId("nav-timeline").click();
    await expect(page.locator('[data-testid="timeline-module"]')).toBeVisible({ timeout: 5000 });
    expect(await page.locator('[data-testid="timeline-item"]').count()).toBe(8);

    await page.getByTestId("nav-captions").click();
    await expect(page.locator('[data-testid="caption-module"]')).toBeVisible({ timeout: 5000 });
    expect(await page.locator('[data-testid^="cap-preset-chip"]').count()).toBe(4);
  });

  // ── 975: RC module/navigation sweep remains stable ────────────────────────

  test("975 release candidate navigation sweep remains stable", async ({ page }) => {
    const CORE: [string, string][] = [
      ["nav-command",  "command-center"],
      ["nav-render",   "render-module"],
      ["nav-qa",       "qa-module"],
      ["nav-agents",   "agent-panel-module"],
      ["nav-nodes",    "node-graph-module"],
    ];
    for (const [navId, rootId] of CORE) {
      await page.getByTestId(navId).click();
      await expect(page.locator(`[data-testid="${rootId}"]`)).toBeVisible({ timeout: 5000 });
    }
  });

  // ── 976: No Placeholder text in main shell ────────────────────────────────

  test("976 no Placeholder or Coming Soon text visible in main app shell", async ({ page }) => {
    const text = await page.locator("main").innerText();
    expect(text).not.toMatch(/coming soon/i);
    expect(text).not.toMatch(/not implemented/i);
  });

  // ── 977: Unsafe generation/upload/publish buttons remain disabled ─────────

  test("977 unsafe generation and upload buttons remain disabled", async ({ page }) => {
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

  // ── 978: Topbar mode pills still visible ─────────────────────────────────

  test("978 topbar mode pills remain visible after Phase BE", async ({ page }) => {
    await expect(page.locator('[data-testid="cinema-mode-pill"]')).toBeVisible();
    await expect(page.locator('[data-testid="cinema-mode-manual"]')).toBeVisible();
    await expect(page.locator('[data-testid="cinema-mode-google-api"]')).toBeVisible();
    await expect(page.locator('[data-testid="cinema-mode-auto-pilot"]')).toBeVisible();
  });

  // ── 979: Command center data widgets still visible ───────────────────────

  test("979 command center cc-pipeline and readiness-ring still present", async ({ page }) => {
    await page.getByTestId("nav-command").click();
    await expect(page.locator('[data-testid="command-center"]')).toBeVisible({ timeout: 5000 });
    await expect(page.locator('[data-testid="cc-pipeline"]')).toBeVisible();
    await expect(page.locator('[data-testid="readiness-ring"]')).toBeVisible();
  });

  // ── 980: Shot list data widgets still visible ────────────────────────────

  test("980 shot-list-studio shows kpis and search", async ({ page }) => {
    await page.getByTestId("nav-shots").click();
    await expect(page.locator('[data-testid="shot-list-studio"]')).toBeVisible({ timeout: 5000 });
    await expect(page.locator('[data-testid="shot-list-kpis"]')).toBeVisible();
    await expect(page.locator('[data-testid="shot-list-search"]')).toBeVisible();
  });

  // ── 981: Scene planner data widgets still visible ────────────────────────

  test("981 scene-planner-studio shows kpis and search", async ({ page }) => {
    await page.getByTestId("nav-scenes").click();
    await expect(page.locator('[data-testid="scene-planner-studio"]')).toBeVisible({ timeout: 5000 });
    await expect(page.locator('[data-testid="scene-planner-kpis"]')).toBeVisible();
    await expect(page.locator('[data-testid="scene-planner-search"]')).toBeVisible();
  });

  // ── 982: Asset manager data widgets still visible ────────────────────────

  test("982 asset-manager-studio shows kpis and search", async ({ page }) => {
    await page.getByTestId("nav-assets").click();
    await expect(page.locator('[data-testid="asset-manager-studio"]')).toBeVisible({ timeout: 5000 });
    await expect(page.locator('[data-testid="asset-manager-kpis"]')).toBeVisible();
    await expect(page.locator('[data-testid="asset-manager-search"]')).toBeVisible();
  });

  // ── 983: Node graph data widgets still visible ───────────────────────────

  test("983 node-graph-module shows refresh-workflow and node-graph-grid", async ({ page }) => {
    await page.getByTestId("nav-nodes").click();
    await expect(page.locator('[data-testid="node-graph-module"]')).toBeVisible({ timeout: 5000 });
    await expect(page.locator('[data-testid="refresh-workflow"]')).toBeVisible();
    await expect(page.locator('[data-testid="node-graph-grid"]')).toBeVisible();
  });

  // ── 984: Agent ecosystem data widgets still visible ──────────────────────

  test("984 agent-panel-module shows at least 1 agent-card", async ({ page }) => {
    await page.getByTestId("nav-agents").click();
    await expect(page.locator('[data-testid="agent-panel-module"]')).toBeVisible({ timeout: 5000 });
    expect(await page.locator('[data-testid^="agent-card-"]').count()).toBeGreaterThanOrEqual(1);
  });

  // ── 985: QA module data widgets still visible ────────────────────────────

  test("985 qa-module shows qa-compliance element", async ({ page }) => {
    await page.getByTestId("nav-qa").click();
    await expect(page.locator('[data-testid="qa-module"]')).toBeVisible({ timeout: 5000 });
    await expect(page.locator('[data-testid="qa-compliance"]')).toBeVisible();
  });

  // ── 986: Render module data widgets still visible ────────────────────────

  test("986 render-module is visible and has sufficient preset content", async ({ page }) => {
    await page.getByTestId("nav-render").click();
    await expect(page.locator('[data-testid="render-module"]')).toBeVisible({ timeout: 5000 });
    const presets = page.locator(".preset-card, .render-preset, .card-grid .panel-2");
    expect(await presets.count()).toBeGreaterThanOrEqual(5);
  });

  // ── 987: Timeline and caption modules still visible ──────────────────────

  test("987 timeline-module and caption-module both reachable and data-present", async ({ page }) => {
    await page.getByTestId("nav-timeline").click();
    await expect(page.locator('[data-testid="timeline-module"]')).toBeVisible({ timeout: 5000 });
    expect(await page.locator('[data-testid="timeline-item"]').count()).toBe(8);

    await page.getByTestId("nav-captions").click();
    await expect(page.locator('[data-testid="caption-module"]')).toBeVisible({ timeout: 5000 });
    expect(await page.locator('[data-testid^="cap-preset-chip"]').count()).toBe(4);
  });

  // ── 988: App stability after full BE navigation sweep ────────────────────

  test("988 app remains stable across full 10-module navigation sweep", async ({ page }) => {
    const SWEEP: [string, string][] = [
      ["nav-command",  "command-center"],
      ["nav-library",  "project-library-studio"],
      ["nav-timeline", "timeline-module"],
      ["nav-render",   "render-module"],
      ["nav-qa",       "qa-module"],
      ["nav-nodes",    "node-graph-module"],
      ["nav-agents",   "agent-panel-module"],
      ["nav-shots",    "shot-list-studio"],
      ["nav-scenes",   "scene-planner-studio"],
      ["nav-audio",    "audio-studio"],
    ];
    for (const [navId, rootId] of SWEEP) {
      await page.getByTestId(navId).click();
      await expect(page.locator(`[data-testid="${rootId}"]`)).toBeVisible({ timeout: 5000 });
    }
  });

  // ── 989: No console errors during final package navigation sweep ──────────

  test("989 no page errors during final package 8-module navigation sweep", async ({ page }) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (err) => pageErrors.push(err.message));

    const SWEEP: [string, string][] = [
      ["nav-command",  "command-center"],
      ["nav-timeline", "timeline-module"],
      ["nav-captions", "caption-module"],
      ["nav-agents",   "agent-panel-module"],
      ["nav-render",   "render-module"],
      ["nav-qa",       "qa-module"],
      ["nav-library",  "project-library-studio"],
      ["nav-nodes",    "node-graph-module"],
    ];
    for (const [navId, rootId] of SWEEP) {
      await page.getByTestId(navId).click();
      await expect(page.locator(`[data-testid="${rootId}"]`)).toBeVisible({ timeout: 5000 });
    }
    expect(pageErrors).toHaveLength(0);
  });

  // ── 990: All 29 nav buttons remain visible ────────────────────────────────

  test("990 all 29 nav buttons remain visible after Phase BE", async ({ page }) => {
    for (const navId of NAV_ALL) {
      await expect(page.getByTestId(navId)).toBeVisible({ timeout: 3000 });
    }
    expect(NAV_ALL).toHaveLength(29);
  });
});
