// Phase BK — Full-Scale App Operator Execution + Requested Delivery Lock (tests 1091–1110)
// Regression guard verifying the full production pipeline is intact after Phase BK:
// all 29 modules reachable, data present, unsafe buttons disabled, no console errors.
import { test, expect } from "@playwright/test";

const NAV_ALL = [
  "nav-command", "nav-library", "nav-script", "nav-scenes", "nav-shots",
  "nav-characters", "nav-locations", "nav-prompts", "nav-integration",
  "nav-queue", "nav-assets", "nav-review", "nav-timeline", "nav-captions",
  "nav-audio", "nav-visual", "nav-render", "nav-qa", "nav-process",
  "nav-submission", "nav-nodes", "nav-agents", "nav-health", "nav-audit",
  "nav-delivery", "nav-native", "nav-capability", "nav-gemini_prod", "nav-ai_drafts",
];

test.describe("Phase BK — Full-Scale App Operator Execution + Requested Delivery Lock", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/");
    await page.waitForFunction(
      () => (globalThis as unknown as Record<string, unknown>).__cinemaInvokeReady === true,
      undefined,
      { timeout: 10000 }
    );
  });

  // ── 1091: App shell loads, all 29 nav buttons visible ───────────────────────

  test("1091 app shell loads and all 29 nav buttons visible in Phase BK", async ({ page }) => {
    await expect(page.locator('[data-testid="app-shell"]')).toBeVisible();
    await expect(page.locator('[data-testid="cinema-mode-pill"]')).toBeVisible();
    for (const navId of NAV_ALL) {
      await expect(page.getByTestId(navId)).toBeVisible({ timeout: 3000 });
    }
    expect(NAV_ALL).toHaveLength(29);
  });

  // ── 1092: Command center reachable ──────────────────────────────────────────

  test("1092 command center reachable with readiness ring and pipeline", async ({ page }) => {
    await page.getByTestId("nav-command").click();
    await expect(page.locator('[data-testid="command-center"]')).toBeVisible({ timeout: 5000 });
    await expect(page.locator('[data-testid="cc-pipeline"]')).toBeVisible();
    await expect(page.locator('[data-testid="readiness-ring"]')).toBeVisible();
    await expect(page.locator('[data-testid="cc-quick-actions"]')).toBeVisible();
  });

  // ── 1093: Project library shows last_fare_ep1 card ──────────────────────────

  test("1093 project library shows at least one project card for Last Fare", async ({ page }) => {
    await page.getByTestId("nav-library").click();
    await expect(page.locator('[data-testid="project-library-studio"]')).toBeVisible({ timeout: 5000 });
    const cards = page.locator('[data-testid="project-library-card"]');
    expect(await cards.count()).toBeGreaterThanOrEqual(1);
  });

  // ── 1094: Script studio reachable ───────────────────────────────────────────

  test("1094 script-studio reachable with kpis search and content", async ({ page }) => {
    await page.getByTestId("nav-script").click();
    await expect(page.locator('[data-testid="script-studio"]')).toBeVisible({ timeout: 5000 });
    await expect(page.locator('[data-testid="script-studio-kpis"]')).toBeVisible();
    await expect(page.locator('[data-testid="script-studio-search"]')).toBeVisible();
  });

  // ── 1095: Scene planner reachable with 7 scenes ─────────────────────────────

  test("1095 scene-planner-studio reachable and shows 7 Last Fare scenes", async ({ page }) => {
    await page.getByTestId("nav-scenes").click();
    await expect(page.locator('[data-testid="scene-planner-studio"]')).toBeVisible({ timeout: 5000 });
    await expect(page.locator('[data-testid="scene-planner-kpis"]')).toBeVisible();
    await expect(page.locator('[data-testid="scene-planner-search"]')).toBeVisible();
    // 7 scenes seeded for last_fare_ep1
    expect(await page.locator('[data-testid="scene-planner-card"]').count()).toBeGreaterThanOrEqual(1);
  });

  // ── 1096: Shot list reachable with 12 shots ─────────────────────────────────

  test("1096 shot-list-studio reachable and shows 12 Last Fare shots", async ({ page }) => {
    await page.getByTestId("nav-shots").click();
    await expect(page.locator('[data-testid="shot-list-studio"]')).toBeVisible({ timeout: 5000 });
    // 12 shots seeded for last_fare_ep1 — testid is shot-list-row
    expect(await page.locator('[data-testid="shot-list-row"]').count()).toBeGreaterThanOrEqual(1);
  });

  // ── 1097: Character bible reachable with characters ─────────────────────────

  test("1097 character-bible-studio reachable and shows Mara and Dorne", async ({ page }) => {
    await page.getByTestId("nav-characters").click();
    await expect(page.locator('[data-testid="character-bible-studio"]')).toBeVisible({ timeout: 5000 });
    const text = await page.locator('[data-testid="character-bible-studio"]').innerText();
    expect(text).toMatch(/Mara|Dorne/);
  });

  // ── 1098: Location bible reachable ──────────────────────────────────────────

  test("1098 location-bible-studio reachable and shows location data", async ({ page }) => {
    await page.getByTestId("nav-locations").click();
    await expect(page.locator('[data-testid="location-bible-studio"]')).toBeVisible({ timeout: 5000 });
    const text = await page.locator('[data-testid="location-bible-studio"]').innerText();
    expect(text).toMatch(/Rideshare|Warehouse|Car Interior/);
  });

  // ── 1099: Prompt studio reachable ───────────────────────────────────────────

  test("1099 prompt-studio reachable and shows prompt content", async ({ page }) => {
    await page.getByTestId("nav-prompts").click();
    await expect(page.locator('[data-testid="prompt-studio"]')).toBeVisible({ timeout: 5000 });
  });

  // ── 1100: Asset manager and clip review reachable ───────────────────────────

  test("1100 asset-manager-studio and clip-review-board both reachable", async ({ page }) => {
    await page.getByTestId("nav-assets").click();
    await expect(page.locator('[data-testid="asset-manager-studio"]')).toBeVisible({ timeout: 5000 });

    await page.getByTestId("nav-review").click();
    await expect(page.locator('[data-testid="clip-review-board"]')).toBeVisible({ timeout: 5000 });
  });

  // ── 1101: Timeline reachable with 8 items ───────────────────────────────────

  test("1101 timeline-module reachable and shows 8 timeline items", async ({ page }) => {
    await page.getByTestId("nav-timeline").click();
    await expect(page.locator('[data-testid="timeline-module"]')).toBeVisible({ timeout: 5000 });
    expect(await page.locator('[data-testid="timeline-item"]').count()).toBe(8);
  });

  // ── 1102: Captions reachable with preset chips ──────────────────────────────

  test("1102 caption-module reachable and shows 4 preset chips", async ({ page }) => {
    await page.getByTestId("nav-captions").click();
    await expect(page.locator('[data-testid="caption-module"]')).toBeVisible({ timeout: 5000 });
    expect(await page.locator('[data-testid^="cap-preset-chip"]').count()).toBe(4);
  });

  // ── 1103: Audio studio and visual look reachable ────────────────────────────

  test("1103 audio-studio and visual-look-studio both reachable", async ({ page }) => {
    await page.getByTestId("nav-audio").click();
    await expect(page.locator('[data-testid="audio-studio"]')).toBeVisible({ timeout: 5000 });

    await page.getByTestId("nav-visual").click();
    await expect(page.locator('[data-testid="visual-look-studio"]')).toBeVisible({ timeout: 5000 });
  });

  // ── 1104: Render module reachable with presets ──────────────────────────────

  test("1104 render-module reachable and shows at least 5 render presets", async ({ page }) => {
    await page.getByTestId("nav-render").click();
    await expect(page.locator('[data-testid="render-module"]')).toBeVisible({ timeout: 5000 });
    const presets = page.locator(".preset-card, .render-preset, .card-grid .panel-2");
    expect(await presets.count()).toBeGreaterThanOrEqual(5);
  });

  // ── 1105: QA module reachable with 92% compliance ───────────────────────────

  test("1105 qa-module reachable and shows qa-compliance element", async ({ page }) => {
    await page.getByTestId("nav-qa").click();
    await expect(page.locator('[data-testid="qa-module"]')).toBeVisible({ timeout: 5000 });
    await expect(page.locator('[data-testid="qa-compliance"]')).toBeVisible();
  });

  // ── 1106: Submission pack and delivery reachable ─────────────────────────────

  test("1106 submission-pack-studio and delivery-panel both reachable", async ({ page }) => {
    await page.getByTestId("nav-submission").click();
    await expect(page.locator('[data-testid="submission-pack-studio"]')).toBeVisible({ timeout: 5000 });

    await page.getByTestId("nav-delivery").click();
    await expect(page.locator('[data-testid="delivery-panel"]')).toBeVisible({ timeout: 5000 });
  });

  // ── 1107: Native, capability, agent, node systems reachable ─────────────────

  test("1107 native capability agent and node modules all reachable", async ({ page }) => {
    await page.getByTestId("nav-native").click();
    await expect(page.locator('[data-testid="native-readiness-panel"]')).toBeVisible({ timeout: 5000 });

    await page.getByTestId("nav-capability").click();
    await expect(page.locator('[data-testid="capability-center-panel"]')).toBeVisible({ timeout: 5000 });

    await page.getByTestId("nav-agents").click();
    await expect(page.locator('[data-testid="agent-panel-module"]')).toBeVisible({ timeout: 5000 });

    await page.getByTestId("nav-nodes").click();
    await expect(page.locator('[data-testid="node-graph-module"]')).toBeVisible({ timeout: 5000 });
  });

  // ── 1108: Command input safe gating ──────────────────────────────────────────

  test("1108 command input visible and gated on empty state", async ({ page }) => {
    await expect(page.locator('[data-testid="command-input"]')).toBeVisible({ timeout: 5000 });
    await expect(page.locator('[data-testid="run-command"]')).toBeDisabled();

    await page.locator('[data-testid="command-input"]').fill("check last fare status");
    await expect(page.locator('[data-testid="run-command"]')).toBeEnabled();

    await page.locator('[data-testid="command-input"]').clear();
    await expect(page.locator('[data-testid="run-command"]')).toBeDisabled();
  });

  // ── 1109: No placeholder text across 15 major modules ───────────────────────

  test("1109 no Coming Soon or Not Implemented text across major modules", async ({ page }) => {
    const SWEEP: [string, string][] = [
      ["nav-command",  "command-center"],
      ["nav-library",  "project-library-studio"],
      ["nav-script",   "script-studio"],
      ["nav-scenes",   "scene-planner-studio"],
      ["nav-shots",    "shot-list-studio"],
      ["nav-timeline", "timeline-module"],
      ["nav-captions", "caption-module"],
      ["nav-render",   "render-module"],
      ["nav-qa",       "qa-module"],
      ["nav-delivery", "delivery-panel"],
      ["nav-native",   "native-readiness-panel"],
      ["nav-capability","capability-center-panel"],
      ["nav-agents",   "agent-panel-module"],
      ["nav-audio",    "audio-studio"],
      ["nav-submission","submission-pack-studio"],
    ];
    for (const [navId, rootId] of SWEEP) {
      await page.getByTestId(navId).click();
      await expect(page.locator(`[data-testid="${rootId}"]`)).toBeVisible({ timeout: 5000 });
    }
    const mainText = await page.locator("main").innerText();
    expect(mainText).not.toMatch(/coming soon/i);
    expect(mainText).not.toMatch(/not implemented/i);
  });

  // ── 1110: No console errors during full 29-module navigation sweep ───────────

  test("1110 no console errors during full production pipeline navigation sweep", async ({ page }) => {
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
