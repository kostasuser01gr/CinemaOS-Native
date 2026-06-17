// Phase AY — Golden Master Packaging Lock (tests 851–870)
// Verifies that the Golden Master state is stable: all 14 primary modules are
// reachable via lazy load, unsafe controls remain disabled, no console errors,
// and no regressions were introduced during Phase AX/AY hardening.
import { test, expect } from "@playwright/test";

test.describe("Phase AY — Golden Master Packaging Lock", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/");
    await page.waitForFunction(
      () => (globalThis as unknown as Record<string, unknown>).__cinemaInvokeReady === true,
      undefined,
      { timeout: 10000 }
    );
  });

  // ── 851: App shell loads after Golden Master docs/scripts update ─────────

  test("851 app shell loads and all nav groups visible after GM update", async ({ page }) => {
    await expect(page.locator('[data-testid="app-shell"]')).toBeVisible();
    for (const label of ["Production", "Develop", "Generate", "Assemble", "Deliver"]) {
      await expect(page.getByText(label, { exact: true }).first()).toBeVisible();
    }
  });

  // ── 852: Command Center reachable ─────────────────────────────────────────

  test("852 Command Center reachable via lazy load in Golden Master state", async ({ page }) => {
    await page.getByTestId("nav-command").click();
    await expect(page.locator('[data-testid="command-center"]')).toBeVisible({ timeout: 5000 });
    await expect(page.locator('[data-testid="cc-pipeline"]')).toBeVisible();
    await expect(page.locator('[data-testid="readiness-ring"]')).toBeVisible();
  });

  // ── 853: Project Library reachable ────────────────────────────────────────

  test("853 Project Library reachable via lazy load", async ({ page }) => {
    await page.getByTestId("nav-library").click();
    await expect(page.locator('[data-testid="project-library-studio"]')).toBeVisible({ timeout: 5000 });
  });

  // ── 854: Google Integration reachable ─────────────────────────────────────

  test("854 Google Integration Studio reachable via lazy load", async ({ page }) => {
    await page.getByTestId("nav-integration").click();
    await expect(page.locator('[data-testid="google-integration-studio"]')).toBeVisible({ timeout: 5000 });
  });

  // ── 855: Audio Studio reachable ───────────────────────────────────────────

  test("855 Audio Studio reachable via lazy load", async ({ page }) => {
    await page.getByTestId("nav-audio").click();
    await expect(page.locator('[data-testid="audio-studio"]')).toBeVisible({ timeout: 5000 });
  });

  // ── 856: Visual Look reachable ────────────────────────────────────────────

  test("856 Visual Look Studio reachable via lazy load", async ({ page }) => {
    await page.getByTestId("nav-visual").click();
    await expect(page.locator('[data-testid="visual-look-studio"]')).toBeVisible({ timeout: 5000 });
  });

  // ── 857: Process Note reachable ───────────────────────────────────────────

  test("857 Process Note Studio reachable via lazy load", async ({ page }) => {
    await page.getByTestId("nav-process").click();
    await expect(page.locator('[data-testid="process-note-studio"]')).toBeVisible({ timeout: 5000 });
  });

  // ── 858: Submission Pack reachable ────────────────────────────────────────

  test("858 Submission Pack Studio reachable via lazy load", async ({ page }) => {
    await page.getByTestId("nav-submission").click();
    await expect(page.locator('[data-testid="submission-pack-studio"]')).toBeVisible({ timeout: 5000 });
  });

  // ── 859: Node Graph reachable ─────────────────────────────────────────────

  test("859 Node Graph reachable via lazy load", async ({ page }) => {
    await page.getByTestId("nav-nodes").click();
    await expect(page.locator('[data-testid="node-graph-module"]')).toBeVisible({ timeout: 5000 });
  });

  // ── 860: Agent Ecosystem reachable ────────────────────────────────────────

  test("860 Agent Ecosystem reachable via lazy load", async ({ page }) => {
    await page.getByTestId("nav-agents").click();
    await expect(page.locator('[data-testid="agent-panel-module"]')).toBeVisible({ timeout: 5000 });
    const cards = page.locator('[data-testid^="agent-card-"]');
    expect(await cards.count()).toBeGreaterThanOrEqual(1);
  });

  // ── 861: Capability Center reachable ─────────────────────────────────────

  test("861 Capability Center reachable via lazy load", async ({ page }) => {
    await page.getByTestId("nav-capability").click();
    await expect(page.locator('[data-testid="capability-center-panel"]')).toBeVisible({ timeout: 5000 });
  });

  // ── 862: Render module reachable ─────────────────────────────────────────

  test("862 Render module reachable and shows 5 presets", async ({ page }) => {
    await page.getByTestId("nav-render").click();
    await expect(page.locator('[data-testid="render-module"]')).toBeVisible({ timeout: 5000 });
    const presets = page.locator(".preset-card, .render-preset, .card-grid .panel-2");
    expect(await presets.count()).toBeGreaterThanOrEqual(5);
  });

  // ── 863: QA module reachable ──────────────────────────────────────────────

  test("863 QA module reachable via lazy load", async ({ page }) => {
    await page.getByTestId("nav-qa").click();
    await expect(page.locator('[data-testid="qa-module"]')).toBeVisible({ timeout: 5000 });
    await expect(page.locator('[data-testid="qa-compliance"]')).toBeVisible();
  });

  // ── 864: Caption module reachable ─────────────────────────────────────────

  test("864 Caption module reachable via lazy load", async ({ page }) => {
    await page.getByTestId("nav-captions").click();
    await expect(page.locator('[data-testid="caption-module"]')).toBeVisible({ timeout: 5000 });
    const chips = page.locator('[data-testid^="cap-preset-chip"]');
    expect(await chips.count()).toBe(4);
  });

  // ── 865: Timeline module reachable ────────────────────────────────────────

  test("865 Timeline module reachable via lazy load", async ({ page }) => {
    await page.getByTestId("nav-timeline").click();
    await expect(page.locator('[data-testid="timeline-module"]')).toBeVisible({ timeout: 5000 });
    const items = page.locator('[data-testid="timeline-item"]');
    expect(await items.count()).toBe(8);
  });

  // ── 866: Lazy module fallback does not break navigation ───────────────────

  test("866 lazy module fallback resolves without breaking navigation", async ({ page }) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (err) => pageErrors.push(err.message));
    for (const id of ["nav-command", "nav-nodes", "nav-agents", "nav-timeline", "nav-render"]) {
      await page.getByTestId(id).click();
      await page.waitForTimeout(100);
    }
    const fallback = page.locator('[data-testid="module-fallback"]');
    expect(await fallback.count()).toBe(0);
    expect(pageErrors).toHaveLength(0);
  });

  // ── 867: No visible Placeholder text in primary shell ─────────────────────

  test("867 no visible Placeholder text in primary production modules", async ({ page }) => {
    const prodModules: [string, string][] = [
      ["nav-command",    "command-center"],
      ["nav-nodes",      "node-graph-module"],
      ["nav-agents",     "agent-panel-module"],
      ["nav-render",     "render-module"],
      ["nav-qa",         "qa-module"],
      ["nav-capability", "capability-center-panel"],
    ];
    for (const [navId, rootId] of prodModules) {
      await page.getByTestId(navId).click();
      await expect(page.locator(`[data-testid="${rootId}"]`)).toBeVisible({ timeout: 5000 });
      const body = await page.locator("main").innerText();
      expect(body).not.toMatch(/coming soon|placeholder|not implemented/i);
    }
  });

  // ── 868: Unsafe generation/upload/publish buttons remain disabled ─────────

  test("868 unsafe generation/upload/publish buttons remain disabled in Golden Master state", async ({ page }) => {
    const UNSAFE = [
      /^upload to drive$/i, /^generate video$/i, /^run veo$/i,
      /^auto-commit$/i,     /^push to github$/i, /^generate voice$/i,
      /^generate music$/i,
    ];
    for (const navId of ["nav-integration", "nav-audio", "nav-submission"]) {
      await page.getByTestId(navId).click();
      await page.waitForTimeout(250);
      for (const pattern of UNSAFE) {
        const enabled = page.locator("button:not([disabled])").filter({ hasText: pattern });
        expect(await enabled.count()).toBe(0);
      }
    }
  });

  // ── 869: No console errors during Golden Master navigation sweep ──────────

  test("869 no console errors during Golden Master navigation sweep", async ({ page }) => {
    const errors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(msg.text());
    });
    for (const id of [
      "nav-command", "nav-timeline", "nav-render", "nav-qa",
      "nav-captions", "nav-nodes",   "nav-agents", "nav-ai_drafts",
      "nav-library",  "nav-audio",
    ]) {
      await page.getByTestId(id).click();
      await page.waitForTimeout(120);
    }
    const real = errors.filter(
      (e) => !e.includes("favicon") && !e.includes("ERR_FILE_NOT_FOUND")
    );
    expect(real).toHaveLength(0);
  });

  // ── 870: Sequential Golden Master sweep across all five groups ────────────

  test("870 sequential Golden Master sweep across production/develop/generate/assemble/deliver", async ({ page }) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (err) => pageErrors.push(err.message));
    const SWEEP = [
      // Production
      "nav-command", "nav-nodes", "nav-agents", "nav-health", "nav-capability",
      // Develop
      "nav-script", "nav-scenes", "nav-shots", "nav-characters", "nav-locations",
      // Generate
      "nav-integration", "nav-queue", "nav-assets", "nav-review",
      // Assemble
      "nav-timeline", "nav-captions", "nav-audio", "nav-visual",
      // Deliver
      "nav-render", "nav-qa", "nav-process", "nav-submission",
      "nav-audit", "nav-delivery", "nav-native",
      "nav-gemini_prod", "nav-ai_drafts", "nav-prompts", "nav-library",
    ];
    for (const id of SWEEP) {
      await page.getByTestId(id).click();
      await page.waitForTimeout(60);
    }
    expect(pageErrors).toHaveLength(0);
  });
});
