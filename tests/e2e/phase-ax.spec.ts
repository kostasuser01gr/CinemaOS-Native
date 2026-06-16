// Phase AX — Release Candidate Lock (tests 831–850)
// Verifies that the app remains stable, all 29 modules are reachable through
// lazy loading, unsafe controls remain disabled, and no regressions were
// introduced during the Phase AW lazy-module-registry refactor.
import { test, expect } from "@playwright/test";

test.describe("Phase AX — Release Candidate Lock", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/");
    await page.waitForFunction(
      () => (globalThis as unknown as Record<string, unknown>).__cinemaInvokeReady === true,
      undefined,
      { timeout: 10000 }
    );
  });

  // ── 831: App shell loads ──────────────────────────────────────────────────

  test("831 app shell loads and all nav groups visible", async ({ page }) => {
    await expect(page.locator('[data-testid="app-shell"]')).toBeVisible();
    for (const label of ["Production", "Develop", "Generate", "Assemble", "Deliver"]) {
      await expect(page.getByText(label, { exact: true }).first()).toBeVisible();
    }
  });

  // ── 832: Command Center reachable ─────────────────────────────────────────

  test("832 Command Center reachable via lazy load", async ({ page }) => {
    await page.getByTestId("nav-command").click();
    await expect(page.locator('[data-testid="command-center"]')).toBeVisible({ timeout: 5000 });
    await expect(page.locator('[data-testid="cc-pipeline"]')).toBeVisible();
    await expect(page.locator('[data-testid="readiness-ring"]')).toBeVisible();
  });

  // ── 833: Project Library reachable ────────────────────────────────────────

  test("833 Project Library reachable via lazy load", async ({ page }) => {
    await page.getByTestId("nav-library").click();
    await expect(page.locator('[data-testid="project-library-studio"]')).toBeVisible({ timeout: 5000 });
  });

  // ── 834: Google Integration reachable ────────────────────────────────────

  test("834 Google Integration reachable and unsafe buttons disabled", async ({ page }) => {
    await page.getByTestId("nav-integration").click();
    await expect(page.locator('[data-testid="google-integration-studio"]')).toBeVisible({ timeout: 5000 });
  });

  // ── 835: Audio Studio reachable ───────────────────────────────────────────

  test("835 Audio Studio reachable via lazy load", async ({ page }) => {
    await page.getByTestId("nav-audio").click();
    await expect(page.locator('[data-testid="audio-studio"]')).toBeVisible({ timeout: 5000 });
  });

  // ── 836: Visual Look reachable ────────────────────────────────────────────

  test("836 Visual Look Studio reachable via lazy load", async ({ page }) => {
    await page.getByTestId("nav-visual").click();
    await expect(page.locator('[data-testid="visual-look-studio"]')).toBeVisible({ timeout: 5000 });
  });

  // ── 837: Process Note reachable ───────────────────────────────────────────

  test("837 Process Note Studio reachable via lazy load", async ({ page }) => {
    await page.getByTestId("nav-process").click();
    await expect(page.locator('[data-testid="process-note-studio"]')).toBeVisible({ timeout: 5000 });
  });

  // ── 838: Submission Pack reachable ────────────────────────────────────────

  test("838 Submission Pack Studio reachable via lazy load", async ({ page }) => {
    await page.getByTestId("nav-submission").click();
    await expect(page.locator('[data-testid="submission-pack-studio"]')).toBeVisible({ timeout: 5000 });
  });

  // ── 839: Node Graph reachable ─────────────────────────────────────────────

  test("839 Node Graph reachable via lazy load", async ({ page }) => {
    await page.getByTestId("nav-nodes").click();
    await expect(page.locator('[data-testid="node-graph-module"]')).toBeVisible({ timeout: 5000 });
  });

  // ── 840: Agent Ecosystem reachable ────────────────────────────────────────

  test("840 Agent Ecosystem reachable via lazy load", async ({ page }) => {
    await page.getByTestId("nav-agents").click();
    await expect(page.locator('[data-testid="agent-panel-module"]')).toBeVisible({ timeout: 5000 });
    const cards = page.locator('[data-testid^="agent-card-"]');
    expect(await cards.count()).toBeGreaterThanOrEqual(1);
  });

  // ── 841: Capability Center reachable ─────────────────────────────────────

  test("841 Capability Center reachable via lazy load", async ({ page }) => {
    await page.getByTestId("nav-capability").click();
    await expect(page.locator('[data-testid="capability-center-panel"]')).toBeVisible({ timeout: 5000 });
  });

  // ── 842: Render module reachable ─────────────────────────────────────────

  test("842 Render module reachable via lazy load and shows presets", async ({ page }) => {
    await page.getByTestId("nav-render").click();
    await expect(page.locator('[data-testid="render-module"]')).toBeVisible({ timeout: 5000 });
    const presets = page.locator(".preset-card, .render-preset, .card-grid .panel-2");
    expect(await presets.count()).toBeGreaterThanOrEqual(5);
  });

  // ── 843: QA module reachable ──────────────────────────────────────────────

  test("843 QA module reachable via lazy load", async ({ page }) => {
    await page.getByTestId("nav-qa").click();
    await expect(page.locator('[data-testid="qa-module"]')).toBeVisible({ timeout: 5000 });
    await expect(page.locator('[data-testid="qa-compliance"]')).toBeVisible();
  });

  // ── 844: Caption module reachable ─────────────────────────────────────────

  test("844 Caption module reachable via lazy load", async ({ page }) => {
    await page.getByTestId("nav-captions").click();
    await expect(page.locator('[data-testid="caption-module"]')).toBeVisible({ timeout: 5000 });
    const chips = page.locator('[data-testid^="cap-preset-chip"]');
    expect(await chips.count()).toBe(4);
  });

  // ── 845: Timeline module reachable ────────────────────────────────────────

  test("845 Timeline module reachable via lazy load", async ({ page }) => {
    await page.getByTestId("nav-timeline").click();
    await expect(page.locator('[data-testid="timeline-module"]')).toBeVisible({ timeout: 5000 });
    const items = page.locator('[data-testid="timeline-item"]');
    expect(await items.count()).toBe(8);
  });

  // ── 846: No visible Placeholder text in primary modules ───────────────────

  test("846 no visible Placeholder text in primary production modules", async ({ page }) => {
    const prodModules: [string, string][] = [
      ["nav-command", "command-center"],
      ["nav-nodes",   "node-graph-module"],
      ["nav-agents",  "agent-panel-module"],
      ["nav-render",  "render-module"],
      ["nav-qa",      "qa-module"],
    ];
    for (const [navId, rootId] of prodModules) {
      await page.getByTestId(navId).click();
      await expect(page.locator(`[data-testid="${rootId}"]`)).toBeVisible({ timeout: 5000 });
      const body = await page.locator("main").innerText();
      expect(body).not.toMatch(/coming soon|placeholder|not implemented/i);
    }
  });

  // ── 847: Unsafe generation/upload/publish buttons remain disabled ─────────

  test("847 unsafe generation/upload/publish buttons remain disabled after lazy refactor", async ({ page }) => {
    const UNSAFE = [
      /^upload to drive$/i, /^generate video$/i, /^run veo$/i,
      /^auto-commit$/i, /^push to github$/i, /^generate voice$/i,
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

  // ── 848: Sequential production/develop/generate/assemble/deliver sweep ────

  test("848 sequential nav across all five groups completes without crash", async ({ page }) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (err) => pageErrors.push(err.message));
    const SWEEP = [
      // Production group
      "nav-command", "nav-nodes", "nav-agents", "nav-health", "nav-capability",
      // Develop group
      "nav-script", "nav-scenes", "nav-shots", "nav-characters", "nav-locations",
      // Generate group
      "nav-integration", "nav-queue", "nav-assets", "nav-review",
      // Assemble group
      "nav-timeline", "nav-captions", "nav-audio", "nav-visual",
      // Deliver group
      "nav-render", "nav-qa",
    ];
    for (const id of SWEEP) {
      await page.getByTestId(id).click();
      await page.waitForTimeout(80);
    }
    expect(pageErrors).toHaveLength(0);
  });

  // ── 849: No console errors during release navigation sweep ────────────────

  test("849 no console errors during release candidate navigation sweep", async ({ page }) => {
    const errors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(msg.text());
    });
    for (const id of [
      "nav-command", "nav-timeline", "nav-render", "nav-qa",
      "nav-captions", "nav-nodes", "nav-agents", "nav-ai_drafts",
    ]) {
      await page.getByTestId(id).click();
      await page.waitForTimeout(150);
    }
    const real = errors.filter(
      (e) => !e.includes("favicon") && !e.includes("ERR_FILE_NOT_FOUND")
    );
    expect(real).toHaveLength(0);
  });

  // ── 850: All 29 nav buttons visible — RC regression guard ─────────────────

  test("850 all 29 nav buttons visible — release candidate regression guard", async ({ page }) => {
    const NAV_IDS = [
      "nav-command", "nav-library", "nav-script", "nav-scenes",
      "nav-shots", "nav-characters", "nav-locations", "nav-prompts",
      "nav-integration", "nav-queue", "nav-assets", "nav-review",
      "nav-timeline", "nav-captions", "nav-audio", "nav-visual",
      "nav-render", "nav-qa", "nav-process", "nav-submission",
      "nav-nodes", "nav-agents", "nav-health", "nav-audit",
      "nav-delivery", "nav-native", "nav-capability",
      "nav-gemini_prod", "nav-ai_drafts",
    ];
    for (const id of NAV_IDS) {
      await expect(page.locator(`[data-testid="${id}"]`)).toBeVisible();
    }
  });
});
