// Phase BH — Movie Ship Lock (tests 1031–1050)
// Regression guard verifying all deliver-group, system modules, movie ship
// data surfaces, and safety invariants after the final native artifact inventory lock.
import { test, expect } from "@playwright/test";

const NAV_ALL = [
  "nav-command", "nav-library", "nav-script", "nav-scenes", "nav-shots",
  "nav-characters", "nav-locations", "nav-prompts", "nav-integration",
  "nav-queue", "nav-assets", "nav-review", "nav-timeline", "nav-captions",
  "nav-audio", "nav-visual", "nav-render", "nav-qa", "nav-process",
  "nav-submission", "nav-nodes", "nav-agents", "nav-health", "nav-audit",
  "nav-delivery", "nav-native", "nav-capability", "nav-gemini_prod", "nav-ai_drafts",
];

test.describe("Phase BH — Movie Ship Lock", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/");
    await page.waitForFunction(
      () => (globalThis as unknown as Record<string, unknown>).__cinemaInvokeReady === true,
      undefined,
      { timeout: 10000 }
    );
  });

  // ── 1031: App shell loads after movie ship phase ──────────────────────────

  test("1031 app shell loads with expected structure after Phase BH", async ({ page }) => {
    await expect(page.locator('[data-testid="app-shell"]')).toBeVisible();
    await expect(page.locator('[data-testid="cinema-mode-pill"]')).toBeVisible();
  });

  // ── 1032: Command center reachable ────────────────────────────────────────

  test("1032 command center reachable in movie ship state", async ({ page }) => {
    await page.getByTestId("nav-command").click();
    await expect(page.locator('[data-testid="command-center"]')).toBeVisible({ timeout: 5000 });
    await expect(page.locator('[data-testid="cc-pipeline"]')).toBeVisible();
    await expect(page.locator('[data-testid="readiness-ring"]')).toBeVisible();
  });

  // ── 1033: Project library reachable ──────────────────────────────────────

  test("1033 project library reachable in movie ship state", async ({ page }) => {
    await page.getByTestId("nav-library").click();
    await expect(page.locator('[data-testid="project-library-studio"]')).toBeVisible({ timeout: 5000 });
    expect(await page.locator('[data-testid="project-library-card"]').count()).toBeGreaterThanOrEqual(1);
  });

  // ── 1034: Google Integration reachable ───────────────────────────────────

  test("1034 google integration studio reachable in movie ship state", async ({ page }) => {
    await page.getByTestId("nav-integration").click();
    await expect(page.locator('[data-testid="google-integration-studio"]')).toBeVisible({ timeout: 5000 });
  });

  // ── 1035: Audio Studio reachable ─────────────────────────────────────────

  test("1035 audio-studio reachable and shows kpis and search", async ({ page }) => {
    await page.getByTestId("nav-audio").click();
    await expect(page.locator('[data-testid="audio-studio"]')).toBeVisible({ timeout: 5000 });
    await expect(page.locator('[data-testid="audio-studio-kpis"]')).toBeVisible();
    await expect(page.locator('[data-testid="audio-studio-search"]')).toBeVisible();
  });

  // ── 1036: Visual Look reachable ──────────────────────────────────────────

  test("1036 visual-look-studio reachable and shows kpis and search", async ({ page }) => {
    await page.getByTestId("nav-visual").click();
    await expect(page.locator('[data-testid="visual-look-studio"]')).toBeVisible({ timeout: 5000 });
    await expect(page.locator('[data-testid="visual-look-kpis"]')).toBeVisible();
    await expect(page.locator('[data-testid="visual-look-search"]')).toBeVisible();
  });

  // ── 1037: Process Note reachable ─────────────────────────────────────────

  test("1037 process-note-studio reachable and shows kpis and search", async ({ page }) => {
    await page.getByTestId("nav-process").click();
    await expect(page.locator('[data-testid="process-note-studio"]')).toBeVisible({ timeout: 5000 });
    await expect(page.locator('[data-testid="process-note-kpis"]')).toBeVisible();
    await expect(page.locator('[data-testid="process-note-search"]')).toBeVisible();
  });

  // ── 1038: Submission Pack reachable ──────────────────────────────────────

  test("1038 submission-pack-studio reachable and shows kpis and search", async ({ page }) => {
    await page.getByTestId("nav-submission").click();
    await expect(page.locator('[data-testid="submission-pack-studio"]')).toBeVisible({ timeout: 5000 });
    await expect(page.locator('[data-testid="submission-pack-kpis"]')).toBeVisible();
    await expect(page.locator('[data-testid="submission-pack-search"]')).toBeVisible();
  });

  // ── 1039: Render module reachable ────────────────────────────────────────

  test("1039 render-module reachable and shows preset content", async ({ page }) => {
    await page.getByTestId("nav-render").click();
    await expect(page.locator('[data-testid="render-module"]')).toBeVisible({ timeout: 5000 });
    const presets = page.locator(".preset-card, .render-preset, .card-grid .panel-2");
    expect(await presets.count()).toBeGreaterThanOrEqual(5);
  });

  // ── 1040: Delivery module reachable ──────────────────────────────────────

  test("1040 delivery-panel reachable in movie ship state", async ({ page }) => {
    await page.getByTestId("nav-delivery").click();
    await expect(page.locator('[data-testid="delivery-panel"]')).toBeVisible({ timeout: 5000 });
  });

  // ── 1041: Timeline and captions reachable ────────────────────────────────

  test("1041 timeline and captions modules reachable with correct data counts", async ({ page }) => {
    await page.getByTestId("nav-timeline").click();
    await expect(page.locator('[data-testid="timeline-module"]')).toBeVisible({ timeout: 5000 });
    expect(await page.locator('[data-testid="timeline-item"]').count()).toBe(8);

    await page.getByTestId("nav-captions").click();
    await expect(page.locator('[data-testid="caption-module"]')).toBeVisible({ timeout: 5000 });
    expect(await page.locator('[data-testid^="cap-preset-chip"]').count()).toBe(4);
  });

  // ── 1042: QA module reachable ─────────────────────────────────────────────

  test("1042 qa-module reachable and shows qa-compliance element", async ({ page }) => {
    await page.getByTestId("nav-qa").click();
    await expect(page.locator('[data-testid="qa-module"]')).toBeVisible({ timeout: 5000 });
    await expect(page.locator('[data-testid="qa-compliance"]')).toBeVisible();
  });

  // ── 1043: Asset manager reachable ─────────────────────────────────────────

  test("1043 asset-manager-studio reachable and shows kpis and search", async ({ page }) => {
    await page.getByTestId("nav-assets").click();
    await expect(page.locator('[data-testid="asset-manager-studio"]')).toBeVisible({ timeout: 5000 });
    await expect(page.locator('[data-testid="asset-manager-kpis"]')).toBeVisible();
    await expect(page.locator('[data-testid="asset-manager-search"]')).toBeVisible();
  });

  // ── 1044: Node graph reachable ────────────────────────────────────────────

  test("1044 node-graph-module reachable and shows grid and refresh control", async ({ page }) => {
    await page.getByTestId("nav-nodes").click();
    await expect(page.locator('[data-testid="node-graph-module"]')).toBeVisible({ timeout: 5000 });
    await expect(page.locator('[data-testid="node-graph-grid"]')).toBeVisible();
    await expect(page.locator('[data-testid="refresh-workflow"]')).toBeVisible();
  });

  // ── 1045: Topbar mode pills visible ──────────────────────────────────────

  test("1045 topbar mode pills remain visible in movie ship state", async ({ page }) => {
    await expect(page.locator('[data-testid="cinema-mode-pill"]')).toBeVisible();
    await expect(page.locator('[data-testid="cinema-mode-manual"]')).toBeVisible();
    await expect(page.locator('[data-testid="cinema-mode-google-api"]')).toBeVisible();
    await expect(page.locator('[data-testid="cinema-mode-auto-pilot"]')).toBeVisible();
  });

  // ── 1046: Command chat opens and closes correctly ─────────────────────────

  test("1046 command chat input visible and run-command safe in movie ship state", async ({ page }) => {
    await expect(page.locator('[data-testid="command-input"]')).toBeVisible({ timeout: 5000 });
    await expect(page.locator('[data-testid="run-command"]')).toBeDisabled();

    await page.locator('[data-testid="command-input"]').fill("test");
    await expect(page.locator('[data-testid="run-command"]')).toBeEnabled();

    await page.locator('[data-testid="command-input"]').clear();
    await expect(page.locator('[data-testid="run-command"]')).toBeDisabled();
  });

  // ── 1047: Unsafe buttons disabled ────────────────────────────────────────

  test("1047 unsafe generation upload and publish buttons remain disabled", async ({ page }) => {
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

  // ── 1048: No placeholder text in main shell ───────────────────────────────

  test("1048 no Placeholder or Coming Soon text in primary app shell", async ({ page }) => {
    const text = await page.locator("main").innerText();
    expect(text).not.toMatch(/coming soon/i);
    expect(text).not.toMatch(/not implemented/i);
  });

  // ── 1049: No console errors during movie ship navigation sweep ────────────

  test("1049 no page errors during movie ship 10-module navigation sweep", async ({ page }) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (err) => pageErrors.push(err.message));

    const SWEEP: [string, string][] = [
      ["nav-command",    "command-center"],
      ["nav-library",    "project-library-studio"],
      ["nav-timeline",   "timeline-module"],
      ["nav-captions",   "caption-module"],
      ["nav-render",     "render-module"],
      ["nav-qa",         "qa-module"],
      ["nav-audio",      "audio-studio"],
      ["nav-visual",     "visual-look-studio"],
      ["nav-submission", "submission-pack-studio"],
      ["nav-delivery",   "delivery-panel"],
    ];
    for (const [navId, rootId] of SWEEP) {
      await page.getByTestId(navId).click();
      await expect(page.locator(`[data-testid="${rootId}"]`)).toBeVisible({ timeout: 5000 });
    }
    expect(pageErrors).toHaveLength(0);
  });

  // ── 1050: All 29 nav buttons visible ─────────────────────────────────────

  test("1050 all 29 nav buttons remain visible after Phase BH movie ship lock", async ({ page }) => {
    for (const navId of NAV_ALL) {
      await expect(page.getByTestId(navId)).toBeVisible({ timeout: 3000 });
    }
    expect(NAV_ALL).toHaveLength(29);
  });
});
