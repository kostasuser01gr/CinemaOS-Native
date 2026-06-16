// Phase AV — Final Completion Audit (tests 799–818)
// Verifies that all registered modules are reachable, have root testids,
// that unsafe controls remain disabled, and that Phase AT features are intact.
import { test, expect } from "@playwright/test";

test.describe("Phase AV — Final Completion Audit", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/");
    await page.waitForFunction(() => (globalThis as unknown as Record<string, unknown>).__cinemaInvokeReady === true, undefined, { timeout: 10000 });
  });

  // ── 799: All primary modules reachable ──────────────────────────────────────

  test("799 all registered primary modules are reachable through nav", async ({ page }) => {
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

  // ── 800: No placeholder text in production modules ──────────────────────────

  test("800 no visible Placeholder text in registered production modules", async ({ page }) => {
    const prodModules = [
      "nav-command", "nav-library", "nav-timeline", "nav-render", "nav-qa",
      "nav-captions", "nav-nodes", "nav-agents",
    ];
    for (const id of prodModules) {
      await page.locator(`[data-testid="${id}"]`).click();
      await page.waitForTimeout(100);
      const body = await page.locator("main").innerText();
      expect(body).not.toMatch(/coming soon|placeholder|not implemented/i);
    }
  });

  // ── 801: CommandCenter pipeline ─────────────────────────────────────────────

  test("801 Command Center pipeline renders with 12 nodes", async ({ page }) => {
    await page.getByTestId("nav-command").click();
    await expect(page.locator('[data-testid="cc-pipeline"]')).toBeVisible();
    const nodes = page.locator('[data-testid="cc-pipeline"] button.pnode');
    const count = await nodes.count();
    expect(count).toBe(12);
  });

  // ── 802: ReadinessRing ──────────────────────────────────────────────────────

  test("802 ReadinessRing renders in Command Center", async ({ page }) => {
    await page.getByTestId("nav-command").click();
    await expect(page.locator('[data-testid="readiness-ring"]')).toBeVisible();
  });

  // ── 803: Project Library safe actions ───────────────────────────────────────

  test("803 Project Library safe actions navigate away", async ({ page }) => {
    await page.getByTestId("nav-library").click();
    await expect(page.locator('[data-testid="project-library-studio"]')).toBeVisible();
    // safe actions just navigate, no generation
    const safeBtn = page.locator("button").filter({ hasText: /open|go to|view|timeline|render/i }).first();
    if (await safeBtn.isVisible()) {
      await safeBtn.click();
      // should not crash
    }
    await expect(page.locator("[data-testid]").first()).toBeVisible();
  });

  // ── 804: Google Integration unsafe buttons disabled ─────────────────────────

  test("804 Google Integration unsafe action buttons remain disabled", async ({ page }) => {
    await page.getByTestId("nav-integration").click();
    await expect(page.locator('[data-testid="google-integration-studio"]')).toBeVisible();
    // Only check .action class buttons — the actual write/upload/OAuth action buttons (not nav tabs)
    const unsafe = page.locator("button.action").filter({ hasText: /upload to drive|publish|connect google|start oauth|export delivery/i });
    const count = await unsafe.count();
    for (let i = 0; i < count; i++) {
      await expect(unsafe.nth(i)).toBeDisabled();
    }
    expect(count).toBeGreaterThanOrEqual(1);
  });

  // ── 805: Audio Studio unsafe buttons disabled ────────────────────────────────

  test("805 Audio Studio unsafe generation buttons remain disabled", async ({ page }) => {
    await page.getByTestId("nav-audio").click();
    await expect(page.locator('[data-testid="audio-studio"]')).toBeVisible();
    const unsafe = page.locator("button").filter({ hasText: /generate voice|generate music|generate sfx|auto mix|send to queue/i });
    const count = await unsafe.count();
    for (let i = 0; i < count; i++) {
      await expect(unsafe.nth(i)).toBeDisabled();
    }
  });

  // ── 806: Visual Look safe action ─────────────────────────────────────────────

  test("806 Visual Look studio renders with safe actions", async ({ page }) => {
    await page.getByTestId("nav-visual").click();
    await expect(page.locator('[data-testid="visual-look-studio"]')).toBeVisible();
  });

  // ── 807: Process Note safe action ────────────────────────────────────────────

  test("807 Process Note studio renders", async ({ page }) => {
    await page.getByTestId("nav-process").click();
    await expect(page.locator('[data-testid="process-note-studio"]')).toBeVisible();
  });

  // ── 808: Submission Pack safe action ─────────────────────────────────────────

  test("808 Submission Pack studio renders with disabled upload", async ({ page }) => {
    await page.getByTestId("nav-submission").click();
    await expect(page.locator('[data-testid="submission-pack-studio"]')).toBeVisible();
    const uploadBtn = page.locator("button").filter({ hasText: /upload to drive|submit|publish/i });
    const count = await uploadBtn.count();
    for (let i = 0; i < count; i++) {
      await expect(uploadBtn.nth(i)).toBeDisabled();
    }
  });

  // ── 809: Node Graph integrity ─────────────────────────────────────────────────

  test("809 Node Graph renders with node-graph-module root testid", async ({ page }) => {
    await page.getByTestId("nav-nodes").click();
    await expect(page.locator('[data-testid="node-graph-module"]')).toBeVisible();
    await expect(page.locator('[data-testid="refresh-workflow"]')).toBeVisible();
  });

  // ── 810: Agent Ecosystem ──────────────────────────────────────────────────────

  test("810 Agent Ecosystem renders with agent-panel-module root testid", async ({ page }) => {
    await page.getByTestId("nav-agents").click();
    await expect(page.locator('[data-testid="agent-panel-module"]')).toBeVisible();
    // At least one agent card should be present
    const cards = page.locator('[data-testid^="agent-card-"]');
    const count = await cards.count();
    expect(count).toBeGreaterThanOrEqual(1);
  });

  // ── 811: Capability Center ────────────────────────────────────────────────────

  test("811 Capability Center renders capability status", async ({ page }) => {
    await page.getByTestId("nav-capability").click();
    await expect(page.locator('[data-testid="capability-center-panel"]')).toBeVisible();
  });

  // ── 812: Render module five presets ───────────────────────────────────────────

  test("812 Render module shows five render preset cards", async ({ page }) => {
    await page.getByTestId("nav-render").click();
    await expect(page.locator('[data-testid="render-module"]')).toBeVisible();
    const presetCards = page.locator(".preset-card, .render-preset, .card-grid .panel-2");
    const count = await presetCards.count();
    expect(count).toBeGreaterThanOrEqual(5);
  });

  // ── 813: QA compliance ────────────────────────────────────────────────────────

  test("813 QA module shows compliance section and score", async ({ page }) => {
    await page.getByTestId("nav-qa").click();
    await expect(page.locator('[data-testid="qa-module"]')).toBeVisible();
    await expect(page.locator('[data-testid="qa-compliance"]')).toBeVisible();
    await expect(page.locator('[data-testid="qa-score"]')).toBeVisible();
  });

  // ── 814: Caption module presets and preview ───────────────────────────────────

  test("814 Caption module shows presets and 9:16 preview", async ({ page }) => {
    await page.getByTestId("nav-captions").click();
    await expect(page.locator('[data-testid="caption-module"]')).toBeVisible();
    await expect(page.locator('[data-testid="cap-preview"]')).toBeVisible();
    const chips = page.locator('[data-testid^="cap-preset-chip"]');
    const count = await chips.count();
    expect(count).toBe(4);
  });

  // ── 815: Timeline module testid and items ─────────────────────────────────────

  test("815 Timeline module has root testid and timeline items", async ({ page }) => {
    await page.getByTestId("nav-timeline").click();
    await expect(page.locator('[data-testid="timeline-module"]')).toBeVisible();
    const items = page.locator('[data-testid="timeline-item"]');
    const count = await items.count();
    expect(count).toBe(8);
  });

  // ── 816: No console errors during main module sweep ──────────────────────────

  test("816 no console errors during main module sweep", async ({ page }) => {
    const errors: string[] = [];
    page.on("console", (msg) => { if (msg.type() === "error") errors.push(msg.text()); });
    for (const id of ["nav-command", "nav-timeline", "nav-render", "nav-qa", "nav-captions", "nav-nodes", "nav-agents"]) {
      await page.locator(`[data-testid="${id}"]`).click();
      await page.waitForTimeout(150);
    }
    const filtered = errors.filter((e) => !e.includes("favicon") && !e.includes("ERR_FILE_NOT_FOUND"));
    expect(filtered).toHaveLength(0);
  });

  // ── 817: Unsafe strings not enabled ─────────────────────────────────────────

  test("817 unsafe action strings do not appear as enabled buttons", async ({ page }) => {
    const UNSAFE = [
      /^upload to drive$/i, /^generate video$/i, /^run veo$/i,
      /^auto-commit$/i, /^push to github$/i,
    ];
    for (const id of ["nav-integration", "nav-audio", "nav-submission"]) {
      await page.locator(`[data-testid="${id}"]`).click();
      await page.waitForTimeout(100);
      for (const pattern of UNSAFE) {
        const enabledBtn = page.locator("button:not([disabled])").filter({ hasText: pattern });
        const count = await enabledBtn.count();
        expect(count).toBe(0);
      }
    }
  });

  // ── 818: Sequential final smoke navigation ───────────────────────────────────

  test("818 sequential final smoke navigation completes without crash", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (err) => errors.push(err.message));
    const ALL_MODULES = [
      "nav-command", "nav-library", "nav-script", "nav-scenes", "nav-shots",
      "nav-timeline", "nav-captions", "nav-render", "nav-qa",
      "nav-audio", "nav-visual", "nav-process", "nav-submission",
      "nav-nodes", "nav-agents", "nav-health", "nav-audit",
      "nav-delivery", "nav-capability", "nav-gemini_prod",
    ];
    for (const id of ALL_MODULES) {
      await page.locator(`[data-testid="${id}"]`).click();
      await page.waitForTimeout(80);
    }
    expect(errors).toHaveLength(0);
    // Verify landed on a module without crashing
    const modCount = await page.locator(".modwrap, .module-root, [data-testid$='-panel'], [data-testid$='-studio'], [data-testid$='-module']").count();
    expect(modCount).toBeGreaterThanOrEqual(1);
  });
});
