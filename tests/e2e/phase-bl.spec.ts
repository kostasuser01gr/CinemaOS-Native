// Phase BL — Full-Scale Movie Delivery Execution Lock (tests 1111–1130)
// Regression guard verifying the full production pipeline remains intact and
// all 29 modules are reachable with real data after Phase BL delivery docs.
import { test, expect } from "@playwright/test";

const NAV_ALL = [
  "nav-command", "nav-library", "nav-script", "nav-scenes", "nav-shots",
  "nav-characters", "nav-locations", "nav-prompts", "nav-integration",
  "nav-queue", "nav-assets", "nav-review", "nav-timeline", "nav-captions",
  "nav-audio", "nav-visual", "nav-render", "nav-qa", "nav-process",
  "nav-submission", "nav-nodes", "nav-agents", "nav-health", "nav-audit",
  "nav-delivery", "nav-native", "nav-capability", "nav-gemini_prod", "nav-ai_drafts",
];

test.describe("Phase BL — Full-Scale Movie Delivery Execution Lock", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/");
    await page.waitForFunction(
      () => (globalThis as unknown as Record<string, unknown>).__cinemaInvokeReady === true,
      undefined,
      { timeout: 10000 }
    );
  });

  // ── 1111: App shell loads, all 29 navs present ──────────────────────────────

  test("1111 app shell loads and all 29 nav buttons visible in Phase BL", async ({ page }) => {
    await expect(page.locator('[data-testid="app-shell"]')).toBeVisible();
    await expect(page.locator('[data-testid="cinema-mode-pill"]')).toBeVisible();
    for (const navId of NAV_ALL) {
      await expect(page.getByTestId(navId)).toBeVisible({ timeout: 3000 });
    }
    expect(NAV_ALL).toHaveLength(29);
  });

  // ── 1112: Command center reachable ──────────────────────────────────────────

  test("1112 command center reachable with ring pipeline and quick actions", async ({ page }) => {
    await page.getByTestId("nav-command").click();
    await expect(page.locator('[data-testid="command-center"]')).toBeVisible({ timeout: 5000 });
    await expect(page.locator('[data-testid="cc-pipeline"]')).toBeVisible();
    await expect(page.locator('[data-testid="readiness-ring"]')).toBeVisible();
    await expect(page.locator('[data-testid="cc-quick-actions"]')).toBeVisible();
    await expect(page.locator('[data-testid="cc-logs"]')).toBeVisible();
  });

  // ── 1113: Project library shows last_fare_ep1 ───────────────────────────────

  test("1113 project library shows at least one project card", async ({ page }) => {
    await page.getByTestId("nav-library").click();
    await expect(page.locator('[data-testid="project-library-studio"]')).toBeVisible({ timeout: 5000 });
    expect(await page.locator('[data-testid="project-library-card"]').count()).toBeGreaterThanOrEqual(1);
  });

  // ── 1114: Script scenes shots reachable ─────────────────────────────────────

  test("1114 script-studio scene-planner and shot-list-studio all reachable", async ({ page }) => {
    await page.getByTestId("nav-script").click();
    await expect(page.locator('[data-testid="script-studio"]')).toBeVisible({ timeout: 5000 });

    await page.getByTestId("nav-scenes").click();
    await expect(page.locator('[data-testid="scene-planner-studio"]')).toBeVisible({ timeout: 5000 });

    await page.getByTestId("nav-shots").click();
    await expect(page.locator('[data-testid="shot-list-studio"]')).toBeVisible({ timeout: 5000 });
  });

  // ── 1115: Character location prompt reachable ────────────────────────────────

  test("1115 character-bible location-bible and prompt-studio all reachable", async ({ page }) => {
    await page.getByTestId("nav-characters").click();
    await expect(page.locator('[data-testid="character-bible-studio"]')).toBeVisible({ timeout: 5000 });

    await page.getByTestId("nav-locations").click();
    await expect(page.locator('[data-testid="location-bible-studio"]')).toBeVisible({ timeout: 5000 });

    await page.getByTestId("nav-prompts").click();
    await expect(page.locator('[data-testid="prompt-studio"]')).toBeVisible({ timeout: 5000 });
  });

  // ── 1116: Assets review timeline reachable ───────────────────────────────────

  test("1116 asset-manager clip-review and timeline all reachable", async ({ page }) => {
    await page.getByTestId("nav-assets").click();
    await expect(page.locator('[data-testid="asset-manager-studio"]')).toBeVisible({ timeout: 5000 });

    await page.getByTestId("nav-review").click();
    await expect(page.locator('[data-testid="clip-review-board"]')).toBeVisible({ timeout: 5000 });

    await page.getByTestId("nav-timeline").click();
    await expect(page.locator('[data-testid="timeline-module"]')).toBeVisible({ timeout: 5000 });
  });

  // ── 1117: Captions audio visual reachable ────────────────────────────────────

  test("1117 caption-module audio-studio and visual-look-studio all reachable", async ({ page }) => {
    await page.getByTestId("nav-captions").click();
    await expect(page.locator('[data-testid="caption-module"]')).toBeVisible({ timeout: 5000 });

    await page.getByTestId("nav-audio").click();
    await expect(page.locator('[data-testid="audio-studio"]')).toBeVisible({ timeout: 5000 });

    await page.getByTestId("nav-visual").click();
    await expect(page.locator('[data-testid="visual-look-studio"]')).toBeVisible({ timeout: 5000 });
  });

  // ── 1118: Render QA reachable ────────────────────────────────────────────────

  test("1118 render-module and qa-module both reachable", async ({ page }) => {
    await page.getByTestId("nav-render").click();
    await expect(page.locator('[data-testid="render-module"]')).toBeVisible({ timeout: 5000 });

    await page.getByTestId("nav-qa").click();
    await expect(page.locator('[data-testid="qa-module"]')).toBeVisible({ timeout: 5000 });
    await expect(page.locator('[data-testid="qa-compliance"]')).toBeVisible();
  });

  // ── 1119: Process submission delivery reachable ──────────────────────────────

  test("1119 process-note submission-pack and delivery all reachable", async ({ page }) => {
    await page.getByTestId("nav-process").click();
    await expect(page.locator('[data-testid="process-note-studio"]')).toBeVisible({ timeout: 5000 });

    await page.getByTestId("nav-submission").click();
    await expect(page.locator('[data-testid="submission-pack-studio"]')).toBeVisible({ timeout: 5000 });

    await page.getByTestId("nav-delivery").click();
    await expect(page.locator('[data-testid="delivery-panel"]')).toBeVisible({ timeout: 5000 });
  });

  // ── 1120: Native capability reachable ────────────────────────────────────────

  test("1120 native-readiness and capability-center both reachable", async ({ page }) => {
    await page.getByTestId("nav-native").click();
    await expect(page.locator('[data-testid="native-readiness-panel"]')).toBeVisible({ timeout: 5000 });

    await page.getByTestId("nav-capability").click();
    await expect(page.locator('[data-testid="capability-center-panel"]')).toBeVisible({ timeout: 5000 });
  });

  // ── 1121: Agents nodes health audit reachable ────────────────────────────────

  test("1121 agents nodes health and audit all reachable", async ({ page }) => {
    await page.getByTestId("nav-agents").click();
    await expect(page.locator('[data-testid="agent-panel-module"]')).toBeVisible({ timeout: 5000 });

    await page.getByTestId("nav-nodes").click();
    await expect(page.locator('[data-testid="node-graph-module"]')).toBeVisible({ timeout: 5000 });

    await page.getByTestId("nav-health").click();
    await expect(page.locator('[data-testid="system-health-panel"]')).toBeVisible({ timeout: 5000 });

    await page.getByTestId("nav-audit").click();
    await expect(page.locator('[data-testid="audit-panel"]')).toBeVisible({ timeout: 5000 });
  });

  // ── 1122: Command input gated on empty state ─────────────────────────────────

  test("1122 command input visible and disabled when empty enabled when filled", async ({ page }) => {
    await expect(page.locator('[data-testid="command-input"]')).toBeVisible({ timeout: 5000 });
    await expect(page.locator('[data-testid="run-command"]')).toBeDisabled();

    await page.locator('[data-testid="command-input"]').fill("verify last fare delivery");
    await expect(page.locator('[data-testid="run-command"]')).toBeEnabled();

    await page.locator('[data-testid="command-input"]').clear();
    await expect(page.locator('[data-testid="run-command"]')).toBeDisabled();
  });

  // ── 1123: Unsafe generation upload publish buttons disabled ──────────────────

  test("1123 unsafe render generation and upload buttons remain disabled", async ({ page }) => {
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

  // ── 1124: No placeholder text in shell ───────────────────────────────────────

  test("1124 no Coming Soon or Not Implemented text in main shell", async ({ page }) => {
    const mainText = await page.locator("main").innerText();
    expect(mainText).not.toMatch(/coming soon/i);
    expect(mainText).not.toMatch(/not implemented/i);
  });

  // ── 1125: Timeline data — 8 items ────────────────────────────────────────────

  test("1125 timeline-module shows exactly 8 timeline items", async ({ page }) => {
    await page.getByTestId("nav-timeline").click();
    await expect(page.locator('[data-testid="timeline-module"]')).toBeVisible({ timeout: 5000 });
    expect(await page.locator('[data-testid="timeline-item"]').count()).toBe(8);
  });

  // ── 1126: Captions data — 4 preset chips ─────────────────────────────────────

  test("1126 caption-module shows exactly 4 preset chips", async ({ page }) => {
    await page.getByTestId("nav-captions").click();
    await expect(page.locator('[data-testid="caption-module"]')).toBeVisible({ timeout: 5000 });
    expect(await page.locator('[data-testid^="cap-preset-chip"]').count()).toBe(4);
  });

  // ── 1127: Scene cards visible ────────────────────────────────────────────────

  test("1127 scene-planner-studio shows scene-planner-card elements", async ({ page }) => {
    await page.getByTestId("nav-scenes").click();
    await expect(page.locator('[data-testid="scene-planner-studio"]')).toBeVisible({ timeout: 5000 });
    expect(await page.locator('[data-testid="scene-planner-card"]').count()).toBeGreaterThanOrEqual(1);
  });

  // ── 1128: Shot rows visible ───────────────────────────────────────────────────

  test("1128 shot-list-studio shows shot-list-row elements", async ({ page }) => {
    await page.getByTestId("nav-shots").click();
    await expect(page.locator('[data-testid="shot-list-studio"]')).toBeVisible({ timeout: 5000 });
    expect(await page.locator('[data-testid="shot-list-row"]').count()).toBeGreaterThanOrEqual(1);
  });

  // ── 1129: No console errors during 15-module sweep ───────────────────────────

  test("1129 no console errors during 15-module production sweep", async ({ page }) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (err) => pageErrors.push(err.message));

    const SWEEP: [string, string][] = [
      ["nav-command",    "command-center"],
      ["nav-library",    "project-library-studio"],
      ["nav-script",     "script-studio"],
      ["nav-scenes",     "scene-planner-studio"],
      ["nav-shots",      "shot-list-studio"],
      ["nav-timeline",   "timeline-module"],
      ["nav-captions",   "caption-module"],
      ["nav-render",     "render-module"],
      ["nav-qa",         "qa-module"],
      ["nav-delivery",   "delivery-panel"],
      ["nav-native",     "native-readiness-panel"],
      ["nav-capability", "capability-center-panel"],
      ["nav-agents",     "agent-panel-module"],
      ["nav-audio",      "audio-studio"],
      ["nav-submission", "submission-pack-studio"],
    ];
    for (const [navId, rootId] of SWEEP) {
      await page.getByTestId(navId).click();
      await expect(page.locator(`[data-testid="${rootId}"]`)).toBeVisible({ timeout: 5000 });
    }
    expect(pageErrors).toHaveLength(0);
  });

  // ── 1130: Final stability — all 29 modules, no errors ────────────────────────

  test("1130 final stability sweep all 29 modules no console errors", async ({ page }) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (err) => pageErrors.push(err.message));

    const FULL_SWEEP: [string, string][] = [
      ["nav-command",    "command-center"],
      ["nav-library",    "project-library-studio"],
      ["nav-script",     "script-studio"],
      ["nav-scenes",     "scene-planner-studio"],
      ["nav-shots",      "shot-list-studio"],
      ["nav-characters", "character-bible-studio"],
      ["nav-locations",  "location-bible-studio"],
      ["nav-prompts",    "prompt-studio"],
      ["nav-integration","google-integration-studio"],
      ["nav-queue",      "generation-queue-studio"],
      ["nav-assets",     "asset-manager-studio"],
      ["nav-review",     "clip-review-board"],
      ["nav-timeline",   "timeline-module"],
      ["nav-captions",   "caption-module"],
      ["nav-audio",      "audio-studio"],
      ["nav-visual",     "visual-look-studio"],
      ["nav-render",     "render-module"],
      ["nav-qa",         "qa-module"],
      ["nav-process",    "process-note-studio"],
      ["nav-submission", "submission-pack-studio"],
      ["nav-nodes",      "node-graph-module"],
      ["nav-agents",     "agent-panel-module"],
      ["nav-delivery",   "delivery-panel"],
      ["nav-native",     "native-readiness-panel"],
      ["nav-capability", "capability-center-panel"],
      ["nav-audit",      "audit-panel"],
      ["nav-health",     "system-health-panel"],
      ["nav-gemini_prod","gemini-production-panel"],
      ["nav-ai_drafts",  "ai-drafts-panel"],
    ];

    for (const [navId, rootId] of FULL_SWEEP) {
      await page.getByTestId(navId).click();
      await expect(page.locator(`[data-testid="${rootId}"]`)).toBeVisible({ timeout: 5000 });
    }

    expect(pageErrors).toHaveLength(0);
  });
});
