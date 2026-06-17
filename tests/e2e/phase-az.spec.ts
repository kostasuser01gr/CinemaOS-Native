// Phase AZ — Rapid-Switch Stress + Second-Visit Cache Validation (tests 871–890)
// Verifies that the lazy module registry holds up under rapid sequential navigation:
// no Suspense fallback flashes on second visits, no page errors under stress sweep,
// no state bleed across modules, and all safety invariants survive switching.
import { test, expect } from "@playwright/test";

test.describe("Phase AZ — Rapid-Switch Stress + Second-Visit Cache Validation", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/");
    await page.waitForFunction(
      () => (globalThis as unknown as Record<string, unknown>).__cinemaInvokeReady === true,
      undefined,
      { timeout: 10000 }
    );
  });

  // ── 871: Full 3-cycle rapid sweep — no page errors ────────────────────────

  test("871 full 3-cycle rapid sweep of all 29 nav buttons produces no page errors", async ({ page }) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (err) => pageErrors.push(err.message));
    const ALL = [
      "nav-command", "nav-library", "nav-script", "nav-scenes",
      "nav-shots", "nav-characters", "nav-locations", "nav-prompts",
      "nav-integration", "nav-queue", "nav-assets", "nav-review",
      "nav-timeline", "nav-captions", "nav-audio", "nav-visual",
      "nav-render", "nav-qa", "nav-process", "nav-submission",
      "nav-nodes", "nav-agents", "nav-health", "nav-audit",
      "nav-delivery", "nav-native", "nav-capability",
      "nav-gemini_prod", "nav-ai_drafts",
    ];
    for (let cycle = 0; cycle < 3; cycle++) {
      for (const id of ALL) {
        await page.getByTestId(id).click();
        await page.waitForTimeout(30);
      }
    }
    expect(pageErrors).toHaveLength(0);
  });

  // ── 872: No fallback flash on second visit — CommandCenter ────────────────

  test("872 CommandCenter shows no module-fallback on second visit", async ({ page }) => {
    await page.getByTestId("nav-command").click();
    await expect(page.locator('[data-testid="command-center"]')).toBeVisible({ timeout: 5000 });
    await page.getByTestId("nav-library").click();
    await page.waitForTimeout(100);
    await page.getByTestId("nav-command").click();
    await expect(page.locator('[data-testid="command-center"]')).toBeVisible({ timeout: 3000 });
    expect(await page.locator('[data-testid="module-fallback"]').count()).toBe(0);
  });

  // ── 873: No fallback flash on second visit — Timeline ─────────────────────

  test("873 Timeline module shows no module-fallback on second visit", async ({ page }) => {
    await page.getByTestId("nav-timeline").click();
    await expect(page.locator('[data-testid="timeline-module"]')).toBeVisible({ timeout: 5000 });
    await page.getByTestId("nav-render").click();
    await page.waitForTimeout(100);
    await page.getByTestId("nav-timeline").click();
    await expect(page.locator('[data-testid="timeline-module"]')).toBeVisible({ timeout: 3000 });
    expect(await page.locator('[data-testid="module-fallback"]').count()).toBe(0);
  });

  // ── 874: No fallback flash on second visit — AgentPanel ──────────────────

  test("874 AgentPanel shows no module-fallback on second visit", async ({ page }) => {
    await page.getByTestId("nav-agents").click();
    await expect(page.locator('[data-testid="agent-panel-module"]')).toBeVisible({ timeout: 5000 });
    await page.getByTestId("nav-nodes").click();
    await page.waitForTimeout(100);
    await page.getByTestId("nav-agents").click();
    await expect(page.locator('[data-testid="agent-panel-module"]')).toBeVisible({ timeout: 3000 });
    expect(await page.locator('[data-testid="module-fallback"]').count()).toBe(0);
  });

  // ── 875: No fallback flash on second visit — RenderModule ────────────────

  test("875 RenderModule shows no module-fallback on second visit", async ({ page }) => {
    await page.getByTestId("nav-render").click();
    await expect(page.locator('[data-testid="render-module"]')).toBeVisible({ timeout: 5000 });
    await page.getByTestId("nav-qa").click();
    await page.waitForTimeout(100);
    await page.getByTestId("nav-render").click();
    await expect(page.locator('[data-testid="render-module"]')).toBeVisible({ timeout: 3000 });
    expect(await page.locator('[data-testid="module-fallback"]').count()).toBe(0);
  });

  // ── 876: No fallback flash on second visit — QaModule ────────────────────

  test("876 QaModule shows no module-fallback on second visit", async ({ page }) => {
    await page.getByTestId("nav-qa").click();
    await expect(page.locator('[data-testid="qa-module"]')).toBeVisible({ timeout: 5000 });
    await page.getByTestId("nav-captions").click();
    await page.waitForTimeout(100);
    await page.getByTestId("nav-qa").click();
    await expect(page.locator('[data-testid="qa-module"]')).toBeVisible({ timeout: 3000 });
    expect(await page.locator('[data-testid="module-fallback"]').count()).toBe(0);
  });

  // ── 877: All 5 production modules — no fallback on second visit ───────────

  test("877 all 5 production modules show no fallback on second visit", async ({ page }) => {
    const PRODUCTION: [string, string][] = [
      ["nav-command",    "command-center"],
      ["nav-nodes",      "node-graph-module"],
      ["nav-agents",     "agent-panel-module"],
      ["nav-health",     "system-health-panel"],
      ["nav-capability", "capability-center-panel"],
    ];
    // First visit
    for (const [navId, rootId] of PRODUCTION) {
      await page.getByTestId(navId).click();
      await expect(page.locator(`[data-testid="${rootId}"]`)).toBeVisible({ timeout: 5000 });
    }
    // Second visit — no fallback allowed
    for (const [navId, rootId] of PRODUCTION) {
      await page.getByTestId(navId).click();
      await expect(page.locator(`[data-testid="${rootId}"]`)).toBeVisible({ timeout: 3000 });
      expect(await page.locator('[data-testid="module-fallback"]').count()).toBe(0);
    }
  });

  // ── 878: 10-module rapid sweep under 100ms gaps — no crash ───────────────

  test("878 10-module rapid sweep under 100ms gaps completes without crash", async ({ page }) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (err) => pageErrors.push(err.message));
    const SWEEP = [
      "nav-command", "nav-timeline", "nav-render", "nav-qa",
      "nav-agents", "nav-nodes",    "nav-captions", "nav-audio",
      "nav-visual",  "nav-library",
    ];
    for (const id of SWEEP) {
      await page.getByTestId(id).click();
      await page.waitForTimeout(100);
    }
    expect(pageErrors).toHaveLength(0);
  });

  // ── 879: 15-module rapid sweep under 50ms gaps — no page errors ──────────

  test("879 15-module rapid sweep under 50ms gaps produces no page errors", async ({ page }) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (err) => pageErrors.push(err.message));
    const SWEEP = [
      "nav-command", "nav-script",  "nav-scenes",  "nav-shots",
      "nav-characters", "nav-locations", "nav-prompts", "nav-integration",
      "nav-queue",   "nav-assets",  "nav-review",  "nav-timeline",
      "nav-captions", "nav-audio", "nav-visual",
    ];
    for (const id of SWEEP) {
      await page.getByTestId(id).click();
      await page.waitForTimeout(50);
    }
    expect(pageErrors).toHaveLength(0);
  });

  // ── 880: Unsafe buttons remain disabled after rapid module switching ───────

  test("880 unsafe generation/upload/publish buttons remain disabled after rapid switching", async ({ page }) => {
    // Stress-switch 10 modules first
    for (const id of [
      "nav-command", "nav-nodes", "nav-agents", "nav-health",
      "nav-timeline", "nav-render", "nav-qa",   "nav-captions",
      "nav-audio",   "nav-visual",
    ]) {
      await page.getByTestId(id).click();
      await page.waitForTimeout(60);
    }
    // Now verify unsafe controls are still disabled in the key modules
    const UNSAFE = [
      /^upload to drive$/i, /^generate video$/i, /^run veo$/i,
      /^auto-commit$/i, /^push to github$/i, /^generate voice$/i,
      /^generate music$/i,
    ];
    for (const navId of ["nav-integration", "nav-audio", "nav-submission"]) {
      await page.getByTestId(navId).click();
      await page.waitForTimeout(200);
      for (const pattern of UNSAFE) {
        const enabled = page.locator("button:not([disabled])").filter({ hasText: pattern });
        expect(await enabled.count()).toBe(0);
      }
    }
  });

  // ── 881: No console errors during 10-module rapid sweep ──────────────────

  test("881 no console errors during 10-module rapid sweep", async ({ page }) => {
    const errors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(msg.text());
    });
    for (const id of [
      "nav-command", "nav-timeline", "nav-render", "nav-qa",
      "nav-agents", "nav-nodes", "nav-captions", "nav-audio",
      "nav-visual", "nav-library",
    ]) {
      await page.getByTestId(id).click();
      await page.waitForTimeout(80);
    }
    const real = errors.filter(
      (e) => !e.includes("favicon") && !e.includes("ERR_FILE_NOT_FOUND")
    );
    expect(real).toHaveLength(0);
  });

  // ── 882: Module root testids visible after rapid back-navigation ──────────

  test("882 module root testids visible after rapid back-navigation", async ({ page }) => {
    const PAIRS: [string, string][] = [
      ["nav-command", "command-center"],
      ["nav-render",  "render-module"],
      ["nav-qa",      "qa-module"],
    ];
    for (const [navId, rootId] of PAIRS) {
      await page.getByTestId(navId).click();
      await expect(page.locator(`[data-testid="${rootId}"]`)).toBeVisible({ timeout: 5000 });
      await page.getByTestId("nav-library").click();
      await page.waitForTimeout(80);
      await page.getByTestId(navId).click();
      await expect(page.locator(`[data-testid="${rootId}"]`)).toBeVisible({ timeout: 3000 });
    }
  });

  // ── 883: No "Loading…" text after module settles on second visit ──────────

  test("883 no Loading… text visible after lazy module has settled on revisit", async ({ page }) => {
    const MODULES: [string, string][] = [
      ["nav-command", "command-center"],
      ["nav-agents",  "agent-panel-module"],
      ["nav-render",  "render-module"],
    ];
    for (const [navId, rootId] of MODULES) {
      // First visit — let it fully resolve
      await page.getByTestId(navId).click();
      await expect(page.locator(`[data-testid="${rootId}"]`)).toBeVisible({ timeout: 5000 });
    }
    // Navigate away and back
    await page.getByTestId("nav-library").click();
    await page.waitForTimeout(100);
    for (const [navId, rootId] of MODULES) {
      await page.getByTestId(navId).click();
      await expect(page.locator(`[data-testid="${rootId}"]`)).toBeVisible({ timeout: 3000 });
      const text = await page.locator("main").innerText();
      expect(text).not.toMatch(/^Loading…?$/m);
    }
  });

  // ── 884: No stale content from previous module after switch ───────────────

  test("884 no stale root testid from previous module after switching", async ({ page }) => {
    await page.getByTestId("nav-command").click();
    await expect(page.locator('[data-testid="command-center"]')).toBeVisible({ timeout: 5000 });

    await page.getByTestId("nav-render").click();
    await expect(page.locator('[data-testid="render-module"]')).toBeVisible({ timeout: 5000 });

    // command-center must NOT be visible while render is active
    expect(await page.locator('[data-testid="command-center"]').count()).toBe(0);
  });

  // ── 885: All 29 nav buttons still visible after stress sweep ─────────────

  test("885 all 29 nav buttons still visible after rapid stress sweep", async ({ page }) => {
    const ALL = [
      "nav-command", "nav-library", "nav-script",      "nav-scenes",
      "nav-shots",   "nav-characters", "nav-locations", "nav-prompts",
      "nav-integration", "nav-queue", "nav-assets",    "nav-review",
      "nav-timeline", "nav-captions", "nav-audio",     "nav-visual",
      "nav-render",  "nav-qa",    "nav-process",       "nav-submission",
      "nav-nodes",   "nav-agents", "nav-health",       "nav-audit",
      "nav-delivery", "nav-native", "nav-capability",
      "nav-gemini_prod", "nav-ai_drafts",
    ];
    // Rapid stress sweep
    for (const id of ALL) {
      await page.getByTestId(id).click();
      await page.waitForTimeout(30);
    }
    // All nav buttons still present
    for (const id of ALL) {
      await expect(page.locator(`[data-testid="${id}"]`)).toBeVisible();
    }
  });

  // ── 886: Library → Command → Library back-navigation — no fallback ────────

  test("886 library command library back-navigation shows no fallback flash", async ({ page }) => {
    await page.getByTestId("nav-library").click();
    await expect(page.locator('[data-testid="project-library-studio"]')).toBeVisible({ timeout: 5000 });

    await page.getByTestId("nav-command").click();
    await expect(page.locator('[data-testid="command-center"]')).toBeVisible({ timeout: 5000 });

    await page.getByTestId("nav-library").click();
    await expect(page.locator('[data-testid="project-library-studio"]')).toBeVisible({ timeout: 3000 });
    expect(await page.locator('[data-testid="module-fallback"]').count()).toBe(0);
  });

  // ── 887: Assemble group × 3 rapid cycles — no crash ─────────────────────

  test("887 assemble group rapid 3-cycle sweep produces no page errors", async ({ page }) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (err) => pageErrors.push(err.message));
    const ASSEMBLE = ["nav-timeline", "nav-captions", "nav-audio", "nav-visual"];
    for (let c = 0; c < 3; c++) {
      for (const id of ASSEMBLE) {
        await page.getByTestId(id).click();
        await page.waitForTimeout(50);
      }
    }
    expect(pageErrors).toHaveLength(0);
  });

  // ── 888: Deliver group × 3 rapid cycles — no crash ───────────────────────

  test("888 deliver group rapid 3-cycle sweep produces no page errors", async ({ page }) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (err) => pageErrors.push(err.message));
    const DELIVER = ["nav-render", "nav-qa", "nav-process", "nav-submission",
                     "nav-audit", "nav-delivery", "nav-native"];
    for (let c = 0; c < 3; c++) {
      for (const id of DELIVER) {
        await page.getByTestId(id).click();
        await page.waitForTimeout(50);
      }
    }
    expect(pageErrors).toHaveLength(0);
  });

  // ── 889: Develop group × 3 rapid cycles — no crash ───────────────────────

  test("889 develop group rapid 3-cycle sweep produces no page errors", async ({ page }) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (err) => pageErrors.push(err.message));
    const DEVELOP = ["nav-script", "nav-scenes", "nav-shots",
                     "nav-characters", "nav-locations", "nav-prompts"];
    for (let c = 0; c < 3; c++) {
      for (const id of DEVELOP) {
        await page.getByTestId(id).click();
        await page.waitForTimeout(50);
      }
    }
    expect(pageErrors).toHaveLength(0);
  });

  // ── 890: Complete 29-nav stress sweep (third consecutive run) — no errors ─

  test("890 complete 29-nav sequential stress sweep third consecutive run produces no page errors", async ({ page }) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (err) => pageErrors.push(err.message));
    const ALL = [
      "nav-command", "nav-library", "nav-script",      "nav-scenes",
      "nav-shots",   "nav-characters", "nav-locations", "nav-prompts",
      "nav-integration", "nav-queue", "nav-assets",    "nav-review",
      "nav-timeline", "nav-captions", "nav-audio",     "nav-visual",
      "nav-render",  "nav-qa",    "nav-process",       "nav-submission",
      "nav-nodes",   "nav-agents", "nav-health",       "nav-audit",
      "nav-delivery", "nav-native", "nav-capability",
      "nav-gemini_prod", "nav-ai_drafts",
    ];
    // Run three consecutive full sweeps to simulate extended use
    for (let cycle = 0; cycle < 3; cycle++) {
      for (const id of ALL) {
        await page.getByTestId(id).click();
        await page.waitForTimeout(25);
      }
    }
    expect(pageErrors).toHaveLength(0);
  });
});
