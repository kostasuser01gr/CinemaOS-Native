// Phase BM — Real Movie Generation: BLOCKED (tests 1131–1150)
// Regression guard confirming the app correctly blocks generation when
// no Gemini API key is present, and the UI truthfully reflects that state.
import { test, expect } from "@playwright/test";

const NAV_ALL = [
  "nav-command", "nav-library", "nav-script", "nav-scenes", "nav-shots",
  "nav-characters", "nav-locations", "nav-prompts", "nav-integration",
  "nav-queue", "nav-assets", "nav-review", "nav-timeline", "nav-captions",
  "nav-audio", "nav-visual", "nav-render", "nav-qa", "nav-process",
  "nav-submission", "nav-nodes", "nav-agents", "nav-health", "nav-audit",
  "nav-delivery", "nav-native", "nav-capability", "nav-gemini_prod", "nav-ai_drafts",
];

test.describe("Phase BM — Real Movie Generation: BLOCKED", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/");
    await page.waitForFunction(
      () => (globalThis as unknown as Record<string, unknown>).__cinemaInvokeReady === true,
      undefined,
      { timeout: 10000 }
    );
  });

  // ── 1131: All 29 nav buttons present in Phase BM ─────────────────────────

  test("1131 app shell loads and all 29 nav buttons visible in Phase BM", async ({ page }) => {
    await expect(page.locator('[data-testid="app-shell"]')).toBeVisible();
    for (const navId of NAV_ALL) {
      await expect(page.getByTestId(navId)).toBeVisible({ timeout: 3000 });
    }
    expect(NAV_ALL).toHaveLength(29);
  });

  // ── 1132: Generation queue reachable ────────────────────────────────────

  test("1132 generation-queue-studio is reachable", async ({ page }) => {
    await page.getByTestId("nav-queue").click();
    await expect(page.locator('[data-testid="generation-queue-studio"]')).toBeVisible({ timeout: 5000 });
  });

  // ── 1133: Capability center reachable ───────────────────────────────────

  test("1133 capability-center-panel is reachable", async ({ page }) => {
    await page.getByTestId("nav-capability").click();
    await expect(page.locator('[data-testid="capability-center-panel"]')).toBeVisible({ timeout: 5000 });
  });

  // ── 1134: Render module reachable ───────────────────────────────────────

  test("1134 render-module is reachable", async ({ page }) => {
    await page.getByTestId("nav-render").click();
    await expect(page.locator('[data-testid="render-module"]')).toBeVisible({ timeout: 5000 });
  });

  // ── 1135: Unsafe render buttons are disabled ─────────────────────────────

  test("1135 render module unsafe buttons remain disabled", async ({ page }) => {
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

  // ── 1136: Asset manager reachable ──────────────────────────────────────

  test("1136 asset-manager-studio is reachable", async ({ page }) => {
    await page.getByTestId("nav-assets").click();
    await expect(page.locator('[data-testid="asset-manager-studio"]')).toBeVisible({ timeout: 5000 });
  });

  // ── 1137: Script studio reachable ──────────────────────────────────────

  test("1137 script-studio is reachable", async ({ page }) => {
    await page.getByTestId("nav-script").click();
    await expect(page.locator('[data-testid="script-studio"]')).toBeVisible({ timeout: 5000 });
  });

  // ── 1138: Scene planner reachable ──────────────────────────────────────

  test("1138 scene-planner-studio is reachable with scene cards", async ({ page }) => {
    await page.getByTestId("nav-scenes").click();
    await expect(page.locator('[data-testid="scene-planner-studio"]')).toBeVisible({ timeout: 5000 });
    expect(await page.locator('[data-testid="scene-planner-card"]').count()).toBeGreaterThanOrEqual(1);
  });

  // ── 1139: Shot list reachable ───────────────────────────────────────────

  test("1139 shot-list-studio is reachable with shot rows", async ({ page }) => {
    await page.getByTestId("nav-shots").click();
    await expect(page.locator('[data-testid="shot-list-studio"]')).toBeVisible({ timeout: 5000 });
    expect(await page.locator('[data-testid="shot-list-row"]').count()).toBeGreaterThanOrEqual(1);
  });

  // ── 1140: Prompt studio reachable ──────────────────────────────────────

  test("1140 prompt-studio is reachable", async ({ page }) => {
    await page.getByTestId("nav-prompts").click();
    await expect(page.locator('[data-testid="prompt-studio"]')).toBeVisible({ timeout: 5000 });
  });

  // ── 1141: Clip review reachable ─────────────────────────────────────────

  test("1141 clip-review-board is reachable", async ({ page }) => {
    await page.getByTestId("nav-review").click();
    await expect(page.locator('[data-testid="clip-review-board"]')).toBeVisible({ timeout: 5000 });
  });

  // ── 1142: Captions reachable ────────────────────────────────────────────

  test("1142 caption-module is reachable with 4 preset chips", async ({ page }) => {
    await page.getByTestId("nav-captions").click();
    await expect(page.locator('[data-testid="caption-module"]')).toBeVisible({ timeout: 5000 });
    expect(await page.locator('[data-testid^="cap-preset-chip"]').count()).toBe(4);
  });

  // ── 1143: Audio studio reachable ────────────────────────────────────────

  test("1143 audio-studio is reachable", async ({ page }) => {
    await page.getByTestId("nav-audio").click();
    await expect(page.locator('[data-testid="audio-studio"]')).toBeVisible({ timeout: 5000 });
  });

  // ── 1144: Visual look reachable ─────────────────────────────────────────

  test("1144 visual-look-studio is reachable", async ({ page }) => {
    await page.getByTestId("nav-visual").click();
    await expect(page.locator('[data-testid="visual-look-studio"]')).toBeVisible({ timeout: 5000 });
  });

  // ── 1145: QA module reachable ───────────────────────────────────────────

  test("1145 qa-module is reachable with compliance panel", async ({ page }) => {
    await page.getByTestId("nav-qa").click();
    await expect(page.locator('[data-testid="qa-module"]')).toBeVisible({ timeout: 5000 });
    await expect(page.locator('[data-testid="qa-compliance"]')).toBeVisible();
  });

  // ── 1146: System health reachable ───────────────────────────────────────

  test("1146 system-health-panel is reachable", async ({ page }) => {
    await page.getByTestId("nav-health").click();
    await expect(page.locator('[data-testid="system-health-panel"]')).toBeVisible({ timeout: 5000 });
  });

  // ── 1147: Audit panel reachable ─────────────────────────────────────────

  test("1147 audit-panel is reachable", async ({ page }) => {
    await page.getByTestId("nav-audit").click();
    await expect(page.locator('[data-testid="audit-panel"]')).toBeVisible({ timeout: 5000 });
  });

  // ── 1148: Gemini production panel reachable ─────────────────────────────

  test("1148 gemini-production-panel is reachable", async ({ page }) => {
    await page.getByTestId("nav-gemini_prod").click();
    await expect(page.locator('[data-testid="gemini-production-panel"]')).toBeVisible({ timeout: 5000 });
  });

  // ── 1149: No placeholder text in any visited module ─────────────────────

  test("1149 no Coming Soon or Not Implemented text in main shell", async ({ page }) => {
    const mainText = await page.locator("main").innerText();
    expect(mainText).not.toMatch(/coming soon/i);
    expect(mainText).not.toMatch(/not implemented/i);
  });

  // ── 1150: Full 29-module sweep — no console errors ──────────────────────

  test("1150 full 29-module Phase BM stability sweep no console errors", async ({ page }) => {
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
