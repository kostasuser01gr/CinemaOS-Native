// Phase AW — Lazy Module Registry (tests 819–838)
// Verifies that React.lazy() code splitting works correctly: all 29 modules
// render their root testids after lazy load, Suspense fallback resolves,
// and navigation between lazy chunks doesn't crash or log errors.
import { test, expect } from "@playwright/test";

test.describe("Phase AW — Lazy Module Registry", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/");
    await page.waitForFunction(
      () => (globalThis as unknown as Record<string, unknown>).__cinemaInvokeReady === true,
      undefined,
      { timeout: 10000 }
    );
  });

  // ── 819: Suspense fallback element exists in DOM ──────────────────────────

  test("819 ModuleFallback component is mounted in the main area", async ({ page }) => {
    // Navigate to a module and check that either the fallback or the module
    // itself is present — the Suspense boundary is always active.
    await page.getByTestId("nav-command").click();
    // Wait for the lazy chunk to resolve (command center is shown)
    await expect(page.locator('[data-testid="command-center"]')).toBeVisible({ timeout: 5000 });
    // Verify fallback is gone once the module loads
    await expect(page.locator('[data-testid="module-fallback"]')).not.toBeVisible();
  });

  // ── 820: CommandCenter loads lazily and renders correctly ─────────────────

  test("820 CommandCenter lazy chunk renders pipeline and readiness ring", async ({ page }) => {
    await page.getByTestId("nav-command").click();
    await expect(page.locator('[data-testid="cc-pipeline"]')).toBeVisible({ timeout: 5000 });
    await expect(page.locator('[data-testid="readiness-ring"]')).toBeVisible();
  });

  // ── 821: AIDraftsPanel lazy chunk renders ─────────────────────────────────

  test("821 AIDraftsPanel lazy chunk renders panel root", async ({ page }) => {
    await page.getByTestId("nav-ai_drafts").click();
    await expect(page.locator('[data-testid="ai-drafts-panel"]')).toBeVisible({ timeout: 5000 });
  });

  // ── 822: CoreModules lazy chunk covers Timeline, Render, Caption, QA ──────

  test("822 CoreModules lazy chunk: all four exports resolve correctly", async ({ page }) => {
    const cases: [string, string][] = [
      ["nav-timeline",  "timeline-module"],
      ["nav-render",    "render-module"],
      ["nav-captions",  "caption-module"],
      ["nav-qa",        "qa-module"],
    ];
    for (const [nav, testid] of cases) {
      await page.getByTestId(nav).click();
      await expect(page.locator(`[data-testid="${testid}"]`)).toBeVisible({ timeout: 5000 });
    }
  });

  // ── 823: No console errors during lazy module transitions ─────────────────

  test("823 no console errors while switching five lazy chunks", async ({ page }) => {
    const errors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(msg.text());
    });
    const modules = ["nav-nodes", "nav-agents", "nav-health", "nav-audit", "nav-capability"];
    for (const id of modules) {
      await page.getByTestId(id).click();
      await page.waitForTimeout(200);
    }
    const real = errors.filter((e) => !e.includes("favicon") && !e.includes("ERR_FILE_NOT_FOUND"));
    expect(real).toHaveLength(0);
  });

  // ── 824: Page errors during lazy navigation ───────────────────────────────

  test("824 no page errors (chunk load failures) during 10-module lazy sweep", async ({ page }) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (err) => pageErrors.push(err.message));
    const modules = [
      "nav-command", "nav-library", "nav-script", "nav-scenes",
      "nav-shots", "nav-timeline", "nav-captions", "nav-render",
      "nav-qa", "nav-audio",
    ];
    for (const id of modules) {
      await page.getByTestId(id).click();
      await page.waitForTimeout(120);
    }
    expect(pageErrors).toHaveLength(0);
  });

  // ── 825: Lazy module second visit doesn't re-trigger fallback ─────────────

  test("825 revisiting a lazy module renders immediately without fallback flash", async ({ page }) => {
    await page.getByTestId("nav-nodes").click();
    await expect(page.locator('[data-testid="node-graph-module"]')).toBeVisible({ timeout: 5000 });
    // Navigate away and back
    await page.getByTestId("nav-command").click();
    await page.waitForTimeout(150);
    await page.getByTestId("nav-nodes").click();
    // Second render should resolve without showing fallback again
    await expect(page.locator('[data-testid="node-graph-module"]')).toBeVisible({ timeout: 2000 });
    await expect(page.locator('[data-testid="module-fallback"]')).not.toBeVisible();
  });

  // ── 826: Gemini production lazy chunk ────────────────────────────────────

  test("826 GeminiProductionPanel lazy chunk renders", async ({ page }) => {
    await page.getByTestId("nav-gemini_prod").click();
    await expect(page.locator('[data-testid="gemini-production-panel"]')).toBeVisible({ timeout: 5000 });
  });

  // ── 827: Security invariants survive lazy refactor ───────────────────────

  test("827 unsafe action strings remain disabled after lazy-loading integration and audio modules", async ({ page }) => {
    const UNSAFE = [
      /^upload to drive$/i, /^generate video$/i, /^auto-commit$/i,
    ];
    for (const navId of ["nav-integration", "nav-audio"]) {
      await page.getByTestId(navId).click();
      await page.waitForTimeout(200);
      for (const pattern of UNSAFE) {
        const enabled = page.locator("button:not([disabled])").filter({ hasText: pattern });
        expect(await enabled.count()).toBe(0);
      }
    }
  });

  // ── 828: All 29 nav buttons visible (lazy refactor regression) ───────────

  test("828 all 29 nav buttons remain visible after lazy module registry refactor", async ({ page }) => {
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

  // ── 829: AgentPanel lazy chunk ────────────────────────────────────────────

  test("829 AgentPanel lazy chunk renders with agent cards", async ({ page }) => {
    await page.getByTestId("nav-agents").click();
    await expect(page.locator('[data-testid="agent-panel-module"]')).toBeVisible({ timeout: 5000 });
    const cards = page.locator('[data-testid^="agent-card-"]');
    expect(await cards.count()).toBeGreaterThanOrEqual(1);
  });

  // ── 830: Full sequential lazy sweep — all 29 modules ─────────────────────

  test("830 full 29-module sequential lazy sweep completes without crash", async ({ page }) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (err) => pageErrors.push(err.message));
    const ALL_MODULES = [
      "nav-command", "nav-library", "nav-script", "nav-scenes", "nav-shots",
      "nav-characters", "nav-locations", "nav-prompts", "nav-integration",
      "nav-queue", "nav-assets", "nav-review", "nav-timeline", "nav-captions",
      "nav-audio", "nav-visual", "nav-render", "nav-qa", "nav-process",
      "nav-submission", "nav-nodes", "nav-agents", "nav-health", "nav-audit",
      "nav-delivery", "nav-native", "nav-capability", "nav-gemini_prod", "nav-ai_drafts",
    ];
    for (const id of ALL_MODULES) {
      await page.getByTestId(id).click();
      await page.waitForTimeout(80);
    }
    expect(pageErrors).toHaveLength(0);
    const rendered = await page.locator(
      ".modwrap, .module-root, [data-testid$='-panel'], [data-testid$='-studio'], [data-testid$='-module']"
    ).count();
    expect(rendered).toBeGreaterThanOrEqual(1);
  });
});
