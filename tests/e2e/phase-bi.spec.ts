// Phase BI — Final Delivery Pack + Post-Ship Verification Lock (tests 1051–1070)
// Regression guard verifying the complete final-ship state, safety invariants,
// and all prior-phase fixtures remain intact after Phase BI.
import { test, expect } from "@playwright/test";

const NAV_ALL = [
  "nav-command", "nav-library", "nav-script", "nav-scenes", "nav-shots",
  "nav-characters", "nav-locations", "nav-prompts", "nav-integration",
  "nav-queue", "nav-assets", "nav-review", "nav-timeline", "nav-captions",
  "nav-audio", "nav-visual", "nav-render", "nav-qa", "nav-process",
  "nav-submission", "nav-nodes", "nav-agents", "nav-health", "nav-audit",
  "nav-delivery", "nav-native", "nav-capability", "nav-gemini_prod", "nav-ai_drafts",
];

test.describe("Phase BI — Final Delivery Pack + Post-Ship Verification Lock", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/");
    await page.waitForFunction(
      () => (globalThis as unknown as Record<string, unknown>).__cinemaInvokeReady === true,
      undefined,
      { timeout: 10000 }
    );
  });

  // ── 1051: App shell loads in final delivery state ─────────────────────────

  test("1051 app shell loads with expected structure in final delivery state", async ({ page }) => {
    await expect(page.locator('[data-testid="app-shell"]')).toBeVisible();
    await expect(page.locator('[data-testid="cinema-mode-pill"]')).toBeVisible();
  });

  // ── 1052: All 29 nav buttons present ─────────────────────────────────────

  test("1052 all 29 nav buttons remain visible in final delivery state", async ({ page }) => {
    for (const navId of NAV_ALL) {
      await expect(page.getByTestId(navId)).toBeVisible({ timeout: 3000 });
    }
    expect(NAV_ALL).toHaveLength(29);
  });

  // ── 1053: Command center reachable ────────────────────────────────────────

  test("1053 command center reachable in final delivery state", async ({ page }) => {
    await page.getByTestId("nav-command").click();
    await expect(page.locator('[data-testid="command-center"]')).toBeVisible({ timeout: 5000 });
    await expect(page.locator('[data-testid="cc-pipeline"]')).toBeVisible();
    await expect(page.locator('[data-testid="readiness-ring"]')).toBeVisible();
  });

  // ── 1054: Project library shows at least one project ─────────────────────

  test("1054 project library shows at least one project card", async ({ page }) => {
    await page.getByTestId("nav-library").click();
    await expect(page.locator('[data-testid="project-library-studio"]')).toBeVisible({ timeout: 5000 });
    expect(await page.locator('[data-testid="project-library-card"]').count()).toBeGreaterThanOrEqual(1);
  });

  // ── 1055: Delivery panel reachable ────────────────────────────────────────

  test("1055 delivery-panel reachable in final delivery state", async ({ page }) => {
    await page.getByTestId("nav-delivery").click();
    await expect(page.locator('[data-testid="delivery-panel"]')).toBeVisible({ timeout: 5000 });
  });

  // ── 1056: Native module reachable ────────────────────────────────────────

  test("1056 native-readiness-panel reachable in final delivery state", async ({ page }) => {
    await page.getByTestId("nav-native").click();
    await expect(page.locator('[data-testid="native-readiness-panel"]')).toBeVisible({ timeout: 5000 });
  });

  // ── 1057: Capability center reachable ────────────────────────────────────

  test("1057 capability-center-panel reachable in final delivery state", async ({ page }) => {
    await page.getByTestId("nav-capability").click();
    await expect(page.locator('[data-testid="capability-center-panel"]')).toBeVisible({ timeout: 5000 });
  });

  // ── 1058: Render module reachable ─────────────────────────────────────────

  test("1058 render-module reachable and shows preset content", async ({ page }) => {
    await page.getByTestId("nav-render").click();
    await expect(page.locator('[data-testid="render-module"]')).toBeVisible({ timeout: 5000 });
    const presets = page.locator(".preset-card, .render-preset, .card-grid .panel-2");
    expect(await presets.count()).toBeGreaterThanOrEqual(5);
  });

  // ── 1059: Unsafe buttons remain disabled ─────────────────────────────────

  test("1059 unsafe generation upload and publish buttons remain disabled", async ({ page }) => {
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

  // ── 1060: Timeline + captions data matches expected counts ────────────────

  test("1060 timeline and captions modules show correct data counts", async ({ page }) => {
    await page.getByTestId("nav-timeline").click();
    await expect(page.locator('[data-testid="timeline-module"]')).toBeVisible({ timeout: 5000 });
    expect(await page.locator('[data-testid="timeline-item"]').count()).toBe(8);

    await page.getByTestId("nav-captions").click();
    await expect(page.locator('[data-testid="caption-module"]')).toBeVisible({ timeout: 5000 });
    expect(await page.locator('[data-testid^="cap-preset-chip"]').count()).toBe(4);
  });

  // ── 1061: QA module reachable and shows compliance ────────────────────────

  test("1061 qa-module reachable and shows qa-compliance element", async ({ page }) => {
    await page.getByTestId("nav-qa").click();
    await expect(page.locator('[data-testid="qa-module"]')).toBeVisible({ timeout: 5000 });
    await expect(page.locator('[data-testid="qa-compliance"]')).toBeVisible();
  });

  // ── 1062: Script studio reachable ────────────────────────────────────────

  test("1062 script-studio reachable and shows kpis and search", async ({ page }) => {
    await page.getByTestId("nav-script").click();
    await expect(page.locator('[data-testid="script-studio"]')).toBeVisible({ timeout: 5000 });
    await expect(page.locator('[data-testid="script-studio-kpis"]')).toBeVisible();
    await expect(page.locator('[data-testid="script-studio-search"]')).toBeVisible();
  });

  // ── 1063: Agent studio reachable ─────────────────────────────────────────

  test("1063 agent-panel-module reachable in final delivery state", async ({ page }) => {
    await page.getByTestId("nav-agents").click();
    await expect(page.locator('[data-testid="agent-panel-module"]')).toBeVisible({ timeout: 5000 });
  });

  // ── 1064: Topbar mode pills visible ──────────────────────────────────────

  test("1064 topbar mode pills remain visible in final delivery state", async ({ page }) => {
    await expect(page.locator('[data-testid="cinema-mode-pill"]')).toBeVisible();
    await expect(page.locator('[data-testid="cinema-mode-manual"]')).toBeVisible();
    await expect(page.locator('[data-testid="cinema-mode-google-api"]')).toBeVisible();
    await expect(page.locator('[data-testid="cinema-mode-auto-pilot"]')).toBeVisible();
  });

  // ── 1065: Command input safe ─────────────────────────────────────────────

  test("1065 command input visible and run-command gated on empty state", async ({ page }) => {
    await expect(page.locator('[data-testid="command-input"]')).toBeVisible({ timeout: 5000 });
    await expect(page.locator('[data-testid="run-command"]')).toBeDisabled();

    await page.locator('[data-testid="command-input"]').fill("test");
    await expect(page.locator('[data-testid="run-command"]')).toBeEnabled();

    await page.locator('[data-testid="command-input"]').clear();
    await expect(page.locator('[data-testid="run-command"]')).toBeDisabled();
  });

  // ── 1066: No placeholder text in main shell ───────────────────────────────

  test("1066 no Coming Soon or Not Implemented text in main app shell", async ({ page }) => {
    const text = await page.locator("main").innerText();
    expect(text).not.toMatch(/coming soon/i);
    expect(text).not.toMatch(/not implemented/i);
  });

  // ── 1067: Scene planner reachable ────────────────────────────────────────

  test("1067 scene-planner-studio reachable and shows kpis and search", async ({ page }) => {
    await page.getByTestId("nav-scenes").click();
    await expect(page.locator('[data-testid="scene-planner-studio"]')).toBeVisible({ timeout: 5000 });
    await expect(page.locator('[data-testid="scene-planner-kpis"]')).toBeVisible();
    await expect(page.locator('[data-testid="scene-planner-search"]')).toBeVisible();
  });

  // ── 1068: No page errors during 12-module final delivery sweep ────────────

  test("1068 no page errors during final delivery 12-module navigation sweep", async ({ page }) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (err) => pageErrors.push(err.message));

    const SWEEP: [string, string][] = [
      ["nav-command",    "command-center"],
      ["nav-library",    "project-library-studio"],
      ["nav-timeline",   "timeline-module"],
      ["nav-captions",   "caption-module"],
      ["nav-render",     "render-module"],
      ["nav-qa",         "qa-module"],
      ["nav-delivery",   "delivery-panel"],
      ["nav-native",     "native-readiness-panel"],
      ["nav-capability", "capability-center-panel"],
      ["nav-audio",      "audio-studio"],
      ["nav-visual",     "visual-look-studio"],
      ["nav-submission", "submission-pack-studio"],
    ];
    for (const [navId, rootId] of SWEEP) {
      await page.getByTestId(navId).click();
      await expect(page.locator(`[data-testid="${rootId}"]`)).toBeVisible({ timeout: 5000 });
    }
    expect(pageErrors).toHaveLength(0);
  });

  // ── 1069: Google integration reachable ───────────────────────────────────

  test("1069 google-integration-studio reachable in final delivery state", async ({ page }) => {
    await page.getByTestId("nav-integration").click();
    await expect(page.locator('[data-testid="google-integration-studio"]')).toBeVisible({ timeout: 5000 });
  });

  // ── 1070: Error boundary module present ──────────────────────────────────

  test("1070 module-error-boundary wrapper present on navigating to agent panel", async ({ page }) => {
    await page.getByTestId("nav-agents").click();
    await expect(page.locator('[data-testid="agent-panel-module"]')).toBeVisible({ timeout: 5000 });
    await expect(page.locator('[data-testid="module-error-boundary"]')).toHaveCount(1);
  });
});
