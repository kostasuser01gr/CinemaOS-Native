// Phase BD — Production Module Data Assertions (tests 951–970)
// Verifies that hydrated module content meets expected data quantities and that
// key sub-elements within each module are rendered after navigation.
import { test, expect } from "@playwright/test";

test.describe("Phase BD — Production Module Data Assertions", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/");
    await page.waitForFunction(
      () => (globalThis as unknown as Record<string, unknown>).__cinemaInvokeReady === true,
      undefined,
      { timeout: 10000 }
    );
  });

  // ── 951: Timeline shows exactly 8 timeline-item elements ─────────────────

  test("951 timeline-module shows exactly 8 timeline-item elements after hydration", async ({ page }) => {
    await page.getByTestId("nav-timeline").click();
    await expect(page.locator('[data-testid="timeline-module"]')).toBeVisible({ timeout: 5000 });
    const items = page.locator('[data-testid="timeline-item"]');
    expect(await items.count()).toBe(8);
  });

  // ── 952: Caption module shows exactly 4 preset chips ─────────────────────

  test("952 caption-module shows exactly 4 cap-preset-chip elements", async ({ page }) => {
    await page.getByTestId("nav-captions").click();
    await expect(page.locator('[data-testid="caption-module"]')).toBeVisible({ timeout: 5000 });
    const chips = page.locator('[data-testid^="cap-preset-chip"]');
    expect(await chips.count()).toBe(4);
  });

  // ── 953: Agent Panel shows ≥1 agent cards ────────────────────────────────

  test("953 agent-panel-module shows at least 1 agent-card after hydration", async ({ page }) => {
    await page.getByTestId("nav-agents").click();
    await expect(page.locator('[data-testid="agent-panel-module"]')).toBeVisible({ timeout: 5000 });
    const cards = page.locator('[data-testid^="agent-card-"]');
    expect(await cards.count()).toBeGreaterThanOrEqual(1);
  });

  // ── 954: CommandCenter shows pipeline and readiness ring ──────────────────

  test("954 command-center shows cc-pipeline and readiness-ring after hydration", async ({ page }) => {
    await page.getByTestId("nav-command").click();
    await expect(page.locator('[data-testid="command-center"]')).toBeVisible({ timeout: 5000 });
    await expect(page.locator('[data-testid="cc-pipeline"]')).toBeVisible();
    await expect(page.locator('[data-testid="readiness-ring"]')).toBeVisible();
  });

  // ── 955: QA module shows qa-compliance indicator ──────────────────────────

  test("955 qa-module shows qa-compliance element after hydration", async ({ page }) => {
    await page.getByTestId("nav-qa").click();
    await expect(page.locator('[data-testid="qa-module"]')).toBeVisible({ timeout: 5000 });
    await expect(page.locator('[data-testid="qa-compliance"]')).toBeVisible();
  });

  // ── 956: Render module shows ≥5 preset elements ───────────────────────────

  test("956 render-module shows at least 5 preset elements", async ({ page }) => {
    await page.getByTestId("nav-render").click();
    await expect(page.locator('[data-testid="render-module"]')).toBeVisible({ timeout: 5000 });
    const presets = page.locator(".preset-card, .render-preset, .card-grid .panel-2");
    expect(await presets.count()).toBeGreaterThanOrEqual(5);
  });

  // ── 957: Shot List shows kpis and search controls ────────────────────────

  test("957 shot-list-studio shows shot-list-kpis and shot-list-search", async ({ page }) => {
    await page.getByTestId("nav-shots").click();
    await expect(page.locator('[data-testid="shot-list-studio"]')).toBeVisible({ timeout: 5000 });
    await expect(page.locator('[data-testid="shot-list-kpis"]')).toBeVisible();
    await expect(page.locator('[data-testid="shot-list-search"]')).toBeVisible();
  });

  // ── 958: Scene Planner shows kpis and search controls ────────────────────

  test("958 scene-planner-studio shows scene-planner-kpis and scene-planner-search", async ({ page }) => {
    await page.getByTestId("nav-scenes").click();
    await expect(page.locator('[data-testid="scene-planner-studio"]')).toBeVisible({ timeout: 5000 });
    await expect(page.locator('[data-testid="scene-planner-kpis"]')).toBeVisible();
    await expect(page.locator('[data-testid="scene-planner-search"]')).toBeVisible();
  });

  // ── 959: Script Studio shows kpis and search controls ────────────────────

  test("959 script-studio shows script-studio-kpis and script-studio-search", async ({ page }) => {
    await page.getByTestId("nav-script").click();
    await expect(page.locator('[data-testid="script-studio"]')).toBeVisible({ timeout: 5000 });
    await expect(page.locator('[data-testid="script-studio-kpis"]')).toBeVisible();
    await expect(page.locator('[data-testid="script-studio-search"]')).toBeVisible();
  });

  // ── 960: Generation Queue shows kpis controls ────────────────────────────

  test("960 generation-queue-studio shows generation-queue-kpis", async ({ page }) => {
    await page.getByTestId("nav-queue").click();
    await expect(page.locator('[data-testid="generation-queue-studio"]')).toBeVisible({ timeout: 5000 });
    await expect(page.locator('[data-testid="generation-queue-kpis"]')).toBeVisible();
  });

  // ── 961: Asset Manager shows kpis and search ─────────────────────────────

  test("961 asset-manager-studio shows asset-manager-kpis and search", async ({ page }) => {
    await page.getByTestId("nav-assets").click();
    await expect(page.locator('[data-testid="asset-manager-studio"]')).toBeVisible({ timeout: 5000 });
    await expect(page.locator('[data-testid="asset-manager-kpis"]')).toBeVisible();
    await expect(page.locator('[data-testid="asset-manager-search"]')).toBeVisible();
  });

  // ── 962: Clip Review Board shows kpis ────────────────────────────────────

  test("962 clip-review-board shows clip-review-kpis", async ({ page }) => {
    await page.getByTestId("nav-review").click();
    await expect(page.locator('[data-testid="clip-review-board"]')).toBeVisible({ timeout: 5000 });
    await expect(page.locator('[data-testid="clip-review-kpis"]')).toBeVisible();
  });

  // ── 963: Project Library shows ≥1 library cards ──────────────────────────

  test("963 project-library-studio shows at least 1 project-library-card", async ({ page }) => {
    await page.getByTestId("nav-library").click();
    await expect(page.locator('[data-testid="project-library-studio"]')).toBeVisible({ timeout: 5000 });
    const cards = page.locator('[data-testid="project-library-card"]');
    expect(await cards.count()).toBeGreaterThanOrEqual(1);
  });

  // ── 964: Audio Studio shows kpis and search controls ────────────────────

  test("964 audio-studio shows audio-studio-kpis and audio-studio-search", async ({ page }) => {
    await page.getByTestId("nav-audio").click();
    await expect(page.locator('[data-testid="audio-studio"]')).toBeVisible({ timeout: 5000 });
    await expect(page.locator('[data-testid="audio-studio-kpis"]')).toBeVisible();
    await expect(page.locator('[data-testid="audio-studio-search"]')).toBeVisible();
  });

  // ── 965: Visual Look shows kpis and search controls ─────────────────────

  test("965 visual-look-studio shows visual-look-kpis and visual-look-search", async ({ page }) => {
    await page.getByTestId("nav-visual").click();
    await expect(page.locator('[data-testid="visual-look-studio"]')).toBeVisible({ timeout: 5000 });
    await expect(page.locator('[data-testid="visual-look-kpis"]')).toBeVisible();
    await expect(page.locator('[data-testid="visual-look-search"]')).toBeVisible();
  });

  // ── 966: Process Note shows kpis and search controls ────────────────────

  test("966 process-note-studio shows process-note-kpis and process-note-search", async ({ page }) => {
    await page.getByTestId("nav-process").click();
    await expect(page.locator('[data-testid="process-note-studio"]')).toBeVisible({ timeout: 5000 });
    await expect(page.locator('[data-testid="process-note-kpis"]')).toBeVisible();
    await expect(page.locator('[data-testid="process-note-search"]')).toBeVisible();
  });

  // ── 967: Submission Pack shows kpis and search controls ─────────────────

  test("967 submission-pack-studio shows submission-pack-kpis and submission-pack-search", async ({ page }) => {
    await page.getByTestId("nav-submission").click();
    await expect(page.locator('[data-testid="submission-pack-studio"]')).toBeVisible({ timeout: 5000 });
    await expect(page.locator('[data-testid="submission-pack-kpis"]')).toBeVisible();
    await expect(page.locator('[data-testid="submission-pack-search"]')).toBeVisible();
  });

  // ── 968: NodeGraph shows refresh-workflow and node-graph-grid ────────────

  test("968 node-graph-module shows refresh-workflow and node-graph-grid", async ({ page }) => {
    await page.getByTestId("nav-nodes").click();
    await expect(page.locator('[data-testid="node-graph-module"]')).toBeVisible({ timeout: 5000 });
    await expect(page.locator('[data-testid="refresh-workflow"]')).toBeVisible();
    await expect(page.locator('[data-testid="node-graph-grid"]')).toBeVisible();
  });

  // ── 969: No Loading/Placeholder in 10 production modules ─────────────────

  test("969 no Loading or Placeholder text in 10 production modules", async ({ page }) => {
    const MODULES: [string, string][] = [
      ["nav-command",  "command-center"],
      ["nav-timeline", "timeline-module"],
      ["nav-render",   "render-module"],
      ["nav-qa",       "qa-module"],
      ["nav-agents",   "agent-panel-module"],
      ["nav-nodes",    "node-graph-module"],
      ["nav-captions", "caption-module"],
      ["nav-audio",    "audio-studio"],
      ["nav-visual",   "visual-look-studio"],
      ["nav-library",  "project-library-studio"],
    ];
    for (const [navId, rootId] of MODULES) {
      await page.getByTestId(navId).click();
      await expect(page.locator(`[data-testid="${rootId}"]`)).toBeVisible({ timeout: 5000 });
      const text = await page.locator("main").innerText();
      expect(text).not.toMatch(/^Loading…?$/m);
      expect(text).not.toMatch(/coming soon|not implemented/i);
    }
  });

  // ── 970: BD regression guard — 5-module data sweep, no page errors ───────

  test("970 BD regression guard 5-module data sweep produces no page errors", async ({ page }) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (err) => pageErrors.push(err.message));

    const SWEEP: [string, string][] = [
      ["nav-timeline", "timeline-module"],
      ["nav-captions", "caption-module"],
      ["nav-agents",   "agent-panel-module"],
      ["nav-render",   "render-module"],
      ["nav-qa",       "qa-module"],
    ];
    for (const [navId, rootId] of SWEEP) {
      await page.getByTestId(navId).click();
      await expect(page.locator(`[data-testid="${rootId}"]`)).toBeVisible({ timeout: 5000 });
    }

    // Verify data counts after full sweep
    await page.getByTestId("nav-timeline").click();
    expect(await page.locator('[data-testid="timeline-item"]').count()).toBe(8);

    expect(pageErrors).toHaveLength(0);
  });
});
