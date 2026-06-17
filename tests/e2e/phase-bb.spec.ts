// Phase BB — Topbar + Mode Toggle Integrity (tests 911–930)
// Verifies the shell UI outside the module area: topbar status indicators,
// mode pill (manual/google-api/autopilot), chat dock open/close, and that
// these elements remain stable across module navigation and mode changes.
import { test, expect } from "@playwright/test";

test.describe("Phase BB — Topbar + Mode Toggle Integrity", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/");
    await page.waitForFunction(
      () => (globalThis as unknown as Record<string, unknown>).__cinemaInvokeReady === true,
      undefined,
      { timeout: 10000 }
    );
  });

  // ── 911: Topbar status indicators visible ─────────────────────────────────

  test("911 topbar status indicators db-status ffmpeg-status qa-status visible", async ({ page }) => {
    await expect(page.locator('[data-testid="app-shell"]')).toBeVisible();
    await expect(page.locator('[data-testid="db-status"]')).toBeVisible();
    await expect(page.locator('[data-testid="ffmpeg-status"]')).toBeVisible();
    await expect(page.locator('[data-testid="qa-status"]')).toBeVisible();
  });

  // ── 912: Mode pill visible with 3 mode buttons ───────────────────────────

  test("912 cinema-mode-pill visible with all 3 mode buttons", async ({ page }) => {
    await expect(page.locator('[data-testid="cinema-mode-pill"]')).toBeVisible();
    await expect(page.locator('[data-testid="cinema-mode-manual"]')).toBeVisible();
    await expect(page.locator('[data-testid="cinema-mode-google-api"]')).toBeVisible();
    await expect(page.locator('[data-testid="cinema-mode-auto-pilot"]')).toBeVisible();
  });

  // ── 913: Manual mode button is clickable ────────────────────────────────

  test("913 cinema-mode-manual button is enabled and clickable", async ({ page }) => {
    const btn = page.locator('[data-testid="cinema-mode-manual"]');
    await expect(btn).toBeVisible();
    await expect(btn).toBeEnabled();
    await btn.click();
    await expect(btn).toBeVisible();
  });

  // ── 914: Google API mode button is clickable ─────────────────────────────

  test("914 cinema-mode-google-api button is enabled and clickable", async ({ page }) => {
    const btn = page.locator('[data-testid="cinema-mode-google-api"]');
    await expect(btn).toBeEnabled();
    await btn.click();
    await expect(btn).toHaveClass(/on/);
  });

  // ── 915: Auto-Pilot mode button is clickable ─────────────────────────────

  test("915 cinema-mode-auto-pilot button is enabled and clickable", async ({ page }) => {
    const btn = page.locator('[data-testid="cinema-mode-auto-pilot"]');
    await expect(btn).toBeEnabled();
    await btn.click();
    await expect(btn).toHaveClass(/on/);
  });

  // ── 916: Only one mode button has "on" class at a time ───────────────────

  test("916 exactly one mode button has on class at a time", async ({ page }) => {
    // Click through each mode; only that button should be "on"
    for (const [tid, other1, other2] of [
      ["cinema-mode-manual",     "cinema-mode-google-api", "cinema-mode-auto-pilot"],
      ["cinema-mode-google-api", "cinema-mode-manual",     "cinema-mode-auto-pilot"],
      ["cinema-mode-auto-pilot", "cinema-mode-manual",     "cinema-mode-google-api"],
    ] as [string, string, string][]) {
      await page.locator(`[data-testid="${tid}"]`).click();
      await expect(page.locator(`[data-testid="${tid}"]`)).toHaveClass(/on/);
      await expect(page.locator(`[data-testid="${other1}"]`)).not.toHaveClass(/on/);
      await expect(page.locator(`[data-testid="${other2}"]`)).not.toHaveClass(/on/);
    }
  });

  // ── 917: Switching mode does not change active module ────────────────────

  test("917 switching mode does not change active module", async ({ page }) => {
    await page.getByTestId("nav-command").click();
    await expect(page.locator('[data-testid="command-center"]')).toBeVisible({ timeout: 5000 });

    await page.locator('[data-testid="cinema-mode-google-api"]').click();
    await expect(page.locator('[data-testid="command-center"]')).toBeVisible();

    await page.locator('[data-testid="cinema-mode-auto-pilot"]').click();
    await expect(page.locator('[data-testid="command-center"]')).toBeVisible();

    await page.locator('[data-testid="cinema-mode-manual"]').click();
    await expect(page.locator('[data-testid="command-center"]')).toBeVisible();
  });

  // ── 918: Mode pill persists after navigating between modules ─────────────

  test("918 cinema-mode-pill persists across module navigation", async ({ page }) => {
    for (const id of ["nav-command", "nav-timeline", "nav-render", "nav-agents"]) {
      await page.getByTestId(id).click();
      await page.waitForTimeout(80);
      await expect(page.locator('[data-testid="cinema-mode-pill"]')).toBeVisible();
    }
  });

  // ── 919: Chat button visible in topbar ────────────────────────────────────

  test("919 topbar-chat-btn visible in topbar", async ({ page }) => {
    await expect(page.locator('[data-testid="topbar-chat-btn"]')).toBeVisible();
    await expect(page.locator('[data-testid="topbar-chat-btn"]')).toBeEnabled();
  });

  // ── 920: Chat dock open by default (chatOpen starts true) ────────────────

  test("920 command-input and run-command visible by default since chatOpen starts true", async ({ page }) => {
    await expect(page.locator('[data-testid="command-input"]')).toBeVisible({ timeout: 3000 });
    await expect(page.locator('[data-testid="run-command"]')).toBeVisible();
  });

  // ── 921: Chat button toggles dock closed then open ───────────────────────

  test("921 topbar-chat-btn closes chat dock then reopens it", async ({ page }) => {
    // Starts open
    await expect(page.locator('[data-testid="command-input"]')).toBeVisible({ timeout: 3000 });

    // Click once — closes
    await page.locator('[data-testid="topbar-chat-btn"]').click();
    await expect(page.locator('[data-testid="command-input"]')).toHaveCount(0);

    // Click again — reopens
    await page.locator('[data-testid="topbar-chat-btn"]').click();
    await expect(page.locator('[data-testid="command-input"]')).toBeVisible({ timeout: 3000 });
  });

  // ── 922: Chat dock visible on load (store default chatOpen=true) ──────────

  test("922 command-input visible on initial load because store defaults chatOpen to true", async ({ page }) => {
    expect(await page.locator('[data-testid="command-input"]').count()).toBe(1);
  });

  // ── 923: DB and FFmpeg status present after 10-module navigation ─────────

  test("923 topbar status indicators persist after 10-module navigation", async ({ page }) => {
    for (const id of [
      "nav-command", "nav-timeline", "nav-render", "nav-qa",
      "nav-agents",  "nav-nodes",    "nav-captions", "nav-audio",
      "nav-visual",  "nav-library",
    ]) {
      await page.getByTestId(id).click();
      await page.waitForTimeout(60);
    }
    await expect(page.locator('[data-testid="db-status"]')).toBeVisible();
    await expect(page.locator('[data-testid="ffmpeg-status"]')).toBeVisible();
    await expect(page.locator('[data-testid="qa-status"]')).toBeVisible();
  });

  // ── 924: QA status shows numeric percentage ───────────────────────────────

  test("924 qa-status displays a numeric QA score", async ({ page }) => {
    const qaEl = page.locator('[data-testid="qa-status"]');
    await expect(qaEl).toBeVisible();
    const text = await qaEl.innerText();
    expect(text).toMatch(/\d+%/);
  });

  // ── 925: Mode pill visible after rapid 29-module sweep ───────────────────

  test("925 cinema-mode-pill still visible after rapid 29-module sweep", async ({ page }) => {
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
    await expect(page.locator('[data-testid="cinema-mode-pill"]')).toBeVisible();
    await expect(page.locator('[data-testid="topbar-chat-btn"]')).toBeVisible();
  });

  // ── 926: No console errors when toggling modes ────────────────────────────

  test("926 no console errors when cycling through all 3 modes", async ({ page }) => {
    const errors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(msg.text());
    });
    for (let i = 0; i < 3; i++) {
      await page.locator('[data-testid="cinema-mode-manual"]').click();
      await page.waitForTimeout(50);
      await page.locator('[data-testid="cinema-mode-google-api"]').click();
      await page.waitForTimeout(50);
      await page.locator('[data-testid="cinema-mode-auto-pilot"]').click();
      await page.waitForTimeout(50);
    }
    const real = errors.filter(
      (e) => !e.includes("favicon") && !e.includes("ERR_FILE_NOT_FOUND")
    );
    expect(real).toHaveLength(0);
  });

  // ── 927: No page errors during mode + navigation stress ──────────────────

  test("927 no page errors during interleaved mode toggle and module navigation", async ({ page }) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (err) => pageErrors.push(err.message));
    const pairs: [string, string][] = [
      ["nav-command",   "cinema-mode-manual"],
      ["nav-timeline",  "cinema-mode-google-api"],
      ["nav-render",    "cinema-mode-auto-pilot"],
      ["nav-agents",    "cinema-mode-manual"],
      ["nav-qa",        "cinema-mode-google-api"],
      ["nav-nodes",     "cinema-mode-auto-pilot"],
      ["nav-captions",  "cinema-mode-manual"],
      ["nav-audio",     "cinema-mode-google-api"],
    ];
    for (const [navId, modeId] of pairs) {
      await page.getByTestId(navId).click();
      await page.locator(`[data-testid="${modeId}"]`).click();
      await page.waitForTimeout(60);
    }
    expect(pageErrors).toHaveLength(0);
  });

  // ── 928: Closing chat dock then navigating keeps it closed ──────────────

  test("928 closing chat dock then navigating keeps it closed", async ({ page }) => {
    // Starts open — close it
    await expect(page.locator('[data-testid="command-input"]')).toBeVisible({ timeout: 3000 });
    await page.locator('[data-testid="topbar-chat-btn"]').click();
    expect(await page.locator('[data-testid="command-input"]').count()).toBe(0);

    // Navigate to render module
    await page.getByTestId("nav-render").click();
    await expect(page.locator('[data-testid="render-module"]')).toBeVisible({ timeout: 5000 });

    // Chat dock should remain closed after navigation
    expect(await page.locator('[data-testid="command-input"]').count()).toBe(0);
  });

  // ── 929: All topbar + mode pill elements visible together ────────────────

  test("929 all topbar and mode pill elements simultaneously visible after mode cycle", async ({ page }) => {
    await page.locator('[data-testid="cinema-mode-google-api"]').click();
    await page.locator('[data-testid="cinema-mode-manual"]').click();

    await expect(page.locator('[data-testid="db-status"]')).toBeVisible();
    await expect(page.locator('[data-testid="ffmpeg-status"]')).toBeVisible();
    await expect(page.locator('[data-testid="qa-status"]')).toBeVisible();
    await expect(page.locator('[data-testid="cinema-mode-pill"]')).toBeVisible();
    await expect(page.locator('[data-testid="cinema-mode-manual"]')).toBeVisible();
    await expect(page.locator('[data-testid="cinema-mode-google-api"]')).toBeVisible();
    await expect(page.locator('[data-testid="cinema-mode-auto-pilot"]')).toBeVisible();
    await expect(page.locator('[data-testid="topbar-chat-btn"]')).toBeVisible();
  });

  // ── 930: BB regression guard — all shell elements intact ─────────────────

  test("930 BB regression guard all shell elements intact after full navigation and mode sweep", async ({ page }) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (err) => pageErrors.push(err.message));

    // Navigate through all 5 groups
    for (const id of [
      "nav-command", "nav-script",     "nav-integration", "nav-timeline", "nav-render",
      "nav-nodes",   "nav-characters", "nav-queue",        "nav-captions", "nav-qa",
    ]) {
      await page.getByTestId(id).click();
      await page.waitForTimeout(50);
    }
    // Cycle modes
    for (const tid of ["cinema-mode-google-api", "cinema-mode-auto-pilot", "cinema-mode-manual"]) {
      await page.locator(`[data-testid="${tid}"]`).click();
    }

    // All shell elements must still be present
    await expect(page.locator('[data-testid="app-shell"]')).toBeVisible();
    await expect(page.locator('[data-testid="db-status"]')).toBeVisible();
    await expect(page.locator('[data-testid="cinema-mode-pill"]')).toBeVisible();
    await expect(page.locator('[data-testid="topbar-chat-btn"]')).toBeVisible();
    await expect(page.locator('[data-testid="module-error-boundary"]')).toBeVisible();
    expect(pageErrors).toHaveLength(0);
  });
});
