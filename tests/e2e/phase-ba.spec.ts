// Phase BA — Error Boundary Coverage (tests 891–910)
// Verifies that the ModuleErrorBoundary wraps all lazy modules correctly:
// the boundary container is always present, no error fallback triggers during
// normal navigation, and all safety invariants are preserved with it active.
import { test, expect } from "@playwright/test";

test.describe("Phase BA — Error Boundary Coverage", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/");
    await page.waitForFunction(
      () => (globalThis as unknown as Record<string, unknown>).__cinemaInvokeReady === true,
      undefined,
      { timeout: 10000 }
    );
  });

  // ── 891: Error boundary container present after app loads ─────────────────

  test("891 module-error-boundary container present in DOM after app loads", async ({ page }) => {
    await expect(page.locator('[data-testid="app-shell"]')).toBeVisible();
    expect(await page.locator('[data-testid="module-error-boundary"]').count()).toBe(1);
  });

  // ── 892: No error fallback during CommandCenter load ─────────────────────

  test("892 no module-error-fallback visible during CommandCenter lazy load", async ({ page }) => {
    await page.getByTestId("nav-command").click();
    await expect(page.locator('[data-testid="command-center"]')).toBeVisible({ timeout: 5000 });
    expect(await page.locator('[data-testid="module-error-fallback"]').count()).toBe(0);
  });

  // ── 893: No error fallback during Timeline load ───────────────────────────

  test("893 no module-error-fallback visible during Timeline lazy load", async ({ page }) => {
    await page.getByTestId("nav-timeline").click();
    await expect(page.locator('[data-testid="timeline-module"]')).toBeVisible({ timeout: 5000 });
    expect(await page.locator('[data-testid="module-error-fallback"]').count()).toBe(0);
  });

  // ── 894: No error fallback during AgentPanel load ────────────────────────

  test("894 no module-error-fallback visible during AgentPanel lazy load", async ({ page }) => {
    await page.getByTestId("nav-agents").click();
    await expect(page.locator('[data-testid="agent-panel-module"]')).toBeVisible({ timeout: 5000 });
    expect(await page.locator('[data-testid="module-error-fallback"]').count()).toBe(0);
  });

  // ── 895: No error fallback during RenderModule load ──────────────────────

  test("895 no module-error-fallback visible during RenderModule lazy load", async ({ page }) => {
    await page.getByTestId("nav-render").click();
    await expect(page.locator('[data-testid="render-module"]')).toBeVisible({ timeout: 5000 });
    expect(await page.locator('[data-testid="module-error-fallback"]').count()).toBe(0);
  });

  // ── 896: No error fallback during QaModule load ───────────────────────────

  test("896 no module-error-fallback visible during QaModule lazy load", async ({ page }) => {
    await page.getByTestId("nav-qa").click();
    await expect(page.locator('[data-testid="qa-module"]')).toBeVisible({ timeout: 5000 });
    expect(await page.locator('[data-testid="module-error-fallback"]').count()).toBe(0);
  });

  // ── 897: No error fallback during NodeGraph load ──────────────────────────

  test("897 no module-error-fallback visible during NodeGraph lazy load", async ({ page }) => {
    await page.getByTestId("nav-nodes").click();
    await expect(page.locator('[data-testid="node-graph-module"]')).toBeVisible({ timeout: 5000 });
    expect(await page.locator('[data-testid="module-error-fallback"]').count()).toBe(0);
  });

  // ── 898: No error fallback across all 5 production modules ───────────────

  test("898 no error fallback across all 5 production modules", async ({ page }) => {
    const PRODUCTION: [string, string][] = [
      ["nav-command",    "command-center"],
      ["nav-nodes",      "node-graph-module"],
      ["nav-agents",     "agent-panel-module"],
      ["nav-health",     "system-health-panel"],
      ["nav-capability", "capability-center-panel"],
    ];
    for (const [navId, rootId] of PRODUCTION) {
      await page.getByTestId(navId).click();
      await expect(page.locator(`[data-testid="${rootId}"]`)).toBeVisible({ timeout: 5000 });
      expect(await page.locator('[data-testid="module-error-fallback"]').count()).toBe(0);
    }
    expect(await page.locator('[data-testid="module-error-boundary"]').count()).toBe(1);
  });

  // ── 899: No error fallback during 10-module sweep ────────────────────────

  test("899 no error fallback during 10-module sweep with boundary active", async ({ page }) => {
    const SWEEP = [
      "nav-command", "nav-timeline", "nav-render",   "nav-qa",
      "nav-agents",  "nav-nodes",    "nav-captions", "nav-audio",
      "nav-visual",  "nav-library",
    ];
    for (const id of SWEEP) {
      await page.getByTestId(id).click();
      await page.waitForTimeout(120);
    }
    expect(await page.locator('[data-testid="module-error-fallback"]').count()).toBe(0);
    expect(await page.locator('[data-testid="module-error-boundary"]').count()).toBe(1);
  });

  // ── 900: No error fallback during 15-module sweep ────────────────────────

  test("900 no error fallback during 15-module sweep with boundary active", async ({ page }) => {
    const SWEEP = [
      "nav-script",  "nav-scenes",  "nav-shots",     "nav-characters",
      "nav-locations", "nav-prompts", "nav-integration", "nav-queue",
      "nav-assets",  "nav-review",  "nav-process",   "nav-submission",
      "nav-audit",   "nav-delivery", "nav-native",
    ];
    for (const id of SWEEP) {
      await page.getByTestId(id).click();
      await page.waitForTimeout(100);
    }
    expect(await page.locator('[data-testid="module-error-fallback"]').count()).toBe(0);
  });

  // ── 901: Retry button not visible during normal navigation ────────────────

  test("901 module-error-retry button not visible during normal navigation", async ({ page }) => {
    for (const id of ["nav-command", "nav-render", "nav-qa", "nav-agents"]) {
      await page.getByTestId(id).click();
      await page.waitForTimeout(100);
      expect(await page.locator('[data-testid="module-error-retry"]').count()).toBe(0);
    }
  });

  // ── 902: Boundary still present after rapid 29-module sweep ──────────────

  test("902 error boundary container present after rapid 29-module sweep", async ({ page }) => {
    const ALL = [
      "nav-command", "nav-library", "nav-script",       "nav-scenes",
      "nav-shots",   "nav-characters", "nav-locations", "nav-prompts",
      "nav-integration", "nav-queue", "nav-assets",     "nav-review",
      "nav-timeline", "nav-captions", "nav-audio",      "nav-visual",
      "nav-render",  "nav-qa",    "nav-process",        "nav-submission",
      "nav-nodes",   "nav-agents", "nav-health",        "nav-audit",
      "nav-delivery", "nav-native", "nav-capability",
      "nav-gemini_prod", "nav-ai_drafts",
    ];
    for (const id of ALL) {
      await page.getByTestId(id).click();
      await page.waitForTimeout(25);
    }
    expect(await page.locator('[data-testid="module-error-boundary"]').count()).toBe(1);
    expect(await page.locator('[data-testid="module-error-fallback"]').count()).toBe(0);
  });

  // ── 903: No error fallback after assemble group sweep ────────────────────

  test("903 no error fallback after assemble group sweep", async ({ page }) => {
    for (const id of ["nav-timeline", "nav-captions", "nav-audio", "nav-visual"]) {
      await page.getByTestId(id).click();
      await page.waitForTimeout(100);
    }
    expect(await page.locator('[data-testid="module-error-fallback"]').count()).toBe(0);
  });

  // ── 904: No error fallback after deliver group sweep ─────────────────────

  test("904 no error fallback after deliver group sweep", async ({ page }) => {
    for (const id of ["nav-render", "nav-qa", "nav-process", "nav-submission",
                      "nav-audit", "nav-delivery", "nav-native"]) {
      await page.getByTestId(id).click();
      await page.waitForTimeout(100);
    }
    expect(await page.locator('[data-testid="module-error-fallback"]').count()).toBe(0);
  });

  // ── 905: No error fallback after develop group sweep ─────────────────────

  test("905 no error fallback after develop group sweep", async ({ page }) => {
    for (const id of ["nav-script", "nav-scenes", "nav-shots",
                      "nav-characters", "nav-locations", "nav-prompts"]) {
      await page.getByTestId(id).click();
      await page.waitForTimeout(100);
    }
    expect(await page.locator('[data-testid="module-error-fallback"]').count()).toBe(0);
  });

  // ── 906: No error fallback after generate group sweep ────────────────────

  test("906 no error fallback after generate group sweep", async ({ page }) => {
    for (const id of ["nav-integration", "nav-queue", "nav-assets", "nav-review"]) {
      await page.getByTestId(id).click();
      await page.waitForTimeout(100);
    }
    expect(await page.locator('[data-testid="module-error-fallback"]').count()).toBe(0);
  });

  // ── 907: No console errors during error boundary navigation sweep ─────────

  test("907 no console errors during error boundary navigation sweep", async ({ page }) => {
    const errors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(msg.text());
    });
    for (const id of [
      "nav-command", "nav-timeline", "nav-render", "nav-qa",
      "nav-agents",  "nav-nodes",    "nav-captions", "nav-audio",
      "nav-visual",  "nav-library",
    ]) {
      await page.getByTestId(id).click();
      await page.waitForTimeout(100);
    }
    const real = errors.filter(
      (e) => !e.includes("favicon") && !e.includes("ERR_FILE_NOT_FOUND")
    );
    expect(real).toHaveLength(0);
  });

  // ── 908: No page errors during full error boundary sweep ─────────────────

  test("908 no page errors during full 29-module error boundary sweep", async ({ page }) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (err) => pageErrors.push(err.message));
    const ALL = [
      "nav-command", "nav-library", "nav-script",       "nav-scenes",
      "nav-shots",   "nav-characters", "nav-locations", "nav-prompts",
      "nav-integration", "nav-queue", "nav-assets",     "nav-review",
      "nav-timeline", "nav-captions", "nav-audio",      "nav-visual",
      "nav-render",  "nav-qa",    "nav-process",        "nav-submission",
      "nav-nodes",   "nav-agents", "nav-health",        "nav-audit",
      "nav-delivery", "nav-native", "nav-capability",
      "nav-gemini_prod", "nav-ai_drafts",
    ];
    for (const id of ALL) {
      await page.getByTestId(id).click();
      await page.waitForTimeout(50);
    }
    expect(pageErrors).toHaveLength(0);
  });

  // ── 909: Unsafe buttons still disabled with error boundary active ─────────

  test("909 unsafe generation/upload/publish buttons disabled with error boundary active", async ({ page }) => {
    const UNSAFE = [
      /^upload to drive$/i, /^generate video$/i, /^run veo$/i,
      /^auto-commit$/i,     /^push to github$/i, /^generate voice$/i,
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
    expect(await page.locator('[data-testid="module-error-fallback"]').count()).toBe(0);
  });

  // ── 910: All 29 nav buttons visible with error boundary active ────────────

  test("910 all 29 nav buttons visible with error boundary active — BA regression guard", async ({ page }) => {
    const NAV_IDS = [
      "nav-command",   "nav-library",    "nav-script",    "nav-scenes",
      "nav-shots",     "nav-characters", "nav-locations", "nav-prompts",
      "nav-integration", "nav-queue",    "nav-assets",    "nav-review",
      "nav-timeline",  "nav-captions",   "nav-audio",     "nav-visual",
      "nav-render",    "nav-qa",         "nav-process",   "nav-submission",
      "nav-nodes",     "nav-agents",     "nav-health",    "nav-audit",
      "nav-delivery",  "nav-native",     "nav-capability",
      "nav-gemini_prod", "nav-ai_drafts",
    ];
    for (const id of NAV_IDS) {
      await expect(page.locator(`[data-testid="${id}"]`)).toBeVisible();
    }
    expect(await page.locator('[data-testid="module-error-boundary"]').count()).toBe(1);
  });
});
