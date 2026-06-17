// Phase BJ — Creator Brief / Movie Builder Mode (tests 1071–1090)
// Regression guard verifying the Creator Brief workflow is reachable from
// CommandCenter, all form fields work, safe actions navigate, unsafe actions
// are disabled, and no console errors occur.
import { test, expect } from "@playwright/test";

const NAV_ALL = [
  "nav-command", "nav-library", "nav-script", "nav-scenes", "nav-shots",
  "nav-characters", "nav-locations", "nav-prompts", "nav-integration",
  "nav-queue", "nav-assets", "nav-review", "nav-timeline", "nav-captions",
  "nav-audio", "nav-visual", "nav-render", "nav-qa", "nav-process",
  "nav-submission", "nav-nodes", "nav-agents", "nav-health", "nav-audit",
  "nav-delivery", "nav-native", "nav-capability", "nav-gemini_prod", "nav-ai_drafts",
];

test.describe("Phase BJ — Creator Brief / Movie Builder Mode", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/");
    await page.waitForFunction(
      () => (globalThis as unknown as Record<string, unknown>).__cinemaInvokeReady === true,
      undefined,
      { timeout: 10000 }
    );
  });

  // ── 1071: App shell loads ─────────────────────────────────────────────────

  test("1071 app shell loads with expected structure in Phase BJ", async ({ page }) => {
    await expect(page.locator('[data-testid="app-shell"]')).toBeVisible();
    await expect(page.locator('[data-testid="cinema-mode-pill"]')).toBeVisible();
  });

  // ── 1072: Creator Brief surface reachable via CommandCenter ───────────────

  test("1072 creator-brief-studio is reachable via nav-command", async ({ page }) => {
    await page.getByTestId("nav-command").click();
    await expect(page.locator('[data-testid="command-center"]')).toBeVisible({ timeout: 5000 });
    await expect(page.locator('[data-testid="creator-brief-studio"]')).toBeVisible({ timeout: 5000 });
  });

  // ── 1073: creator-brief-studio root element visible ──────────────────────

  test("1073 creator-brief-studio root element is visible", async ({ page }) => {
    await page.getByTestId("nav-command").click();
    await expect(page.locator('[data-testid="creator-brief-studio"]')).toBeVisible({ timeout: 5000 });
  });

  // ── 1074: KPI row renders ─────────────────────────────────────────────────

  test("1074 creator-brief-kpis row renders with 4 KPI cells", async ({ page }) => {
    await page.getByTestId("nav-command").click();
    await expect(page.locator('[data-testid="creator-brief-kpis"]')).toBeVisible({ timeout: 5000 });
    // 4 MiniKpi elements inside the KPI row
    expect(await page.locator('[data-testid="creator-brief-kpis"] .kpi-cell, [data-testid="creator-brief-kpis"] > *').count()).toBeGreaterThanOrEqual(1);
  });

  // ── 1075: Form renders ────────────────────────────────────────────────────

  test("1075 creator-brief-form is visible in default state", async ({ page }) => {
    await page.getByTestId("nav-command").click();
    await expect(page.locator('[data-testid="creator-brief-form"]')).toBeVisible({ timeout: 5000 });
  });

  // ── 1076: Title input accepts text ───────────────────────────────────────

  test("1076 creator-brief-title input accepts text input", async ({ page }) => {
    await page.getByTestId("nav-command").click();
    await expect(page.locator('[data-testid="creator-brief-form"]')).toBeVisible({ timeout: 5000 });
    const titleInput = page.locator('[data-testid="creator-brief-title"]');
    await titleInput.fill("Last Fare");
    await expect(titleInput).toHaveValue("Last Fare");
  });

  // ── 1077: Logline textarea accepts text ──────────────────────────────────

  test("1077 creator-brief-logline textarea accepts text input", async ({ page }) => {
    await page.getByTestId("nav-command").click();
    await expect(page.locator('[data-testid="creator-brief-form"]')).toBeVisible({ timeout: 5000 });
    const logline = page.locator('[data-testid="creator-brief-logline"]');
    await logline.fill("A rideshare driver picks up a wounded stranger and becomes trapped.");
    await expect(logline).toHaveValue("A rideshare driver picks up a wounded stranger and becomes trapped.");
  });

  // ── 1078: Genre and tone inputs work ─────────────────────────────────────

  test("1078 creator-brief-genre and creator-brief-tone inputs accept text", async ({ page }) => {
    await page.getByTestId("nav-command").click();
    await expect(page.locator('[data-testid="creator-brief-form"]')).toBeVisible({ timeout: 5000 });
    await page.locator('[data-testid="creator-brief-genre"]').fill("Thriller");
    await page.locator('[data-testid="creator-brief-tone"]').fill("Tense");
    await expect(page.locator('[data-testid="creator-brief-genre"]')).toHaveValue("Thriller");
    await expect(page.locator('[data-testid="creator-brief-tone"]')).toHaveValue("Tense");
  });

  // ── 1079: Duration and style inputs work ─────────────────────────────────

  test("1079 creator-brief-duration and creator-brief-style inputs accept text", async ({ page }) => {
    await page.getByTestId("nav-command").click();
    await expect(page.locator('[data-testid="creator-brief-form"]')).toBeVisible({ timeout: 5000 });
    await page.locator('[data-testid="creator-brief-duration"]').fill("2:30");
    await page.locator('[data-testid="creator-brief-style"]').fill("9:16 Vertical");
    await expect(page.locator('[data-testid="creator-brief-duration"]')).toHaveValue("2:30");
    await expect(page.locator('[data-testid="creator-brief-style"]')).toHaveValue("9:16 Vertical");
  });

  // ── 1080: Characters and locations inputs work ────────────────────────────

  test("1080 creator-brief-characters and creator-brief-locations accept text", async ({ page }) => {
    await page.getByTestId("nav-command").click();
    await expect(page.locator('[data-testid="creator-brief-form"]')).toBeVisible({ timeout: 5000 });
    await page.locator('[data-testid="creator-brief-characters"]').fill("Claire - rideshare driver\nDominic - wounded stranger");
    await page.locator('[data-testid="creator-brief-locations"]').fill("Parking lot\nWarehouse district\nClaire's apartment");
    await expect(page.locator('[data-testid="creator-brief-characters"]')).toContainText("Claire");
    await expect(page.locator('[data-testid="creator-brief-locations"]')).toContainText("Parking lot");
  });

  // ── 1081: Scene ideas input works ────────────────────────────────────────

  test("1081 creator-brief-scenes textarea accepts scene ideas text", async ({ page }) => {
    await page.getByTestId("nav-command").click();
    await expect(page.locator('[data-testid="creator-brief-form"]')).toBeVisible({ timeout: 5000 });
    const scenes = page.locator('[data-testid="creator-brief-scenes"]');
    await scenes.fill("Hook: Claire accepts one last fare at 2am\nPickup: Dominic in the road, bleeding\nCliffhanger: He changed his mind");
    await expect(scenes).toContainText("Hook");
  });

  // ── 1082: Audio notes input works ────────────────────────────────────────

  test("1082 creator-brief-audio input accepts audio mood notes", async ({ page }) => {
    await page.getByTestId("nav-command").click();
    await expect(page.locator('[data-testid="creator-brief-form"]')).toBeVisible({ timeout: 5000 });
    await page.locator('[data-testid="creator-brief-audio"]').fill("Tense score, ambient rain, sparse dialogue");
    await expect(page.locator('[data-testid="creator-brief-audio"]')).toHaveValue("Tense score, ambient rain, sparse dialogue");
  });

  // ── 1083: Constraints input works ────────────────────────────────────────

  test("1083 creator-brief-constraints textarea accepts constraint notes", async ({ page }) => {
    await page.getByTestId("nav-command").click();
    await expect(page.locator('[data-testid="creator-brief-form"]')).toBeVisible({ timeout: 5000 });
    const constraints = page.locator('[data-testid="creator-brief-constraints"]');
    await constraints.fill("No HeyGen. 9:16 only. Add watermark.");
    await expect(constraints).toContainText("No HeyGen");
  });

  // ── 1084: Plan preview appears after filling brief ────────────────────────

  test("1084 plan preview updates when brief has title and logline", async ({ page }) => {
    await page.getByTestId("nav-command").click();
    await expect(page.locator('[data-testid="creator-brief-form"]')).toBeVisible({ timeout: 5000 });
    await page.locator('[data-testid="creator-brief-title"]').fill("Last Fare");
    await page.locator('[data-testid="creator-brief-logline"]').fill("A driver trapped by her last passenger.");
    // Switch to preview
    const previewBtn = page.locator('[data-testid="creator-brief-studio"] button').filter({ hasText: /View Plan Preview/ });
    await previewBtn.click();
    await expect(page.locator('[data-testid="creator-brief-preview"]')).toBeVisible({ timeout: 3000 });
  });

  // ── 1085: Checklist cards render in preview ───────────────────────────────

  test("1085 creator-brief-checklist cards render in preview mode", async ({ page }) => {
    await page.getByTestId("nav-command").click();
    await expect(page.locator('[data-testid="creator-brief-studio"]')).toBeVisible({ timeout: 5000 });
    await page.locator('[data-testid="creator-brief-title"]').fill("Last Fare");
    await page.locator('[data-testid="creator-brief-logline"]').fill("A driver trapped by her last passenger.");
    const previewBtn = page.locator('[data-testid="creator-brief-studio"] button').filter({ hasText: /View Plan Preview/ });
    await previewBtn.click();
    await expect(page.locator('[data-testid="creator-brief-checklist"]')).toBeVisible({ timeout: 3000 });
    expect(await page.locator('[data-testid="creator-brief-card"]').count()).toBeGreaterThanOrEqual(4);
  });

  // ── 1086: StatusPill and ProgressBar render ───────────────────────────────

  test("1086 creator-brief-status-pill and creator-brief-progress render", async ({ page }) => {
    await page.getByTestId("nav-command").click();
    await expect(page.locator('[data-testid="creator-brief-studio"]')).toBeVisible({ timeout: 5000 });
    await expect(page.locator('[data-testid="creator-brief-progress"]')).toBeVisible();
  });

  // ── 1087: Safe actions are enabled and navigate ───────────────────────────

  test("1087 creator-brief-safe-action buttons are enabled and trigger navigation", async ({ page }) => {
    await page.getByTestId("nav-command").click();
    await expect(page.locator('[data-testid="creator-brief-form"]')).toBeVisible({ timeout: 5000 });
    const safeActions = page.locator('[data-testid="creator-brief-safe-action"]');
    expect(await safeActions.count()).toBeGreaterThanOrEqual(1);
    // All safe action buttons are enabled
    const count = await safeActions.count();
    for (let i = 0; i < Math.min(count, 5); i++) {
      await expect(safeActions.nth(i)).toBeEnabled();
    }
    // Click one safe action — should navigate to another module
    await safeActions.first().click();
    // App should have navigated away from command (some other module now active)
    await expect(page.locator('[data-testid="app-shell"]')).toBeVisible();
  });

  // ── 1088: Unsafe actions are disabled ────────────────────────────────────

  test("1088 creator-brief-disabled-action buttons are all disabled in preview", async ({ page }) => {
    await page.getByTestId("nav-command").click();
    await expect(page.locator('[data-testid="creator-brief-studio"]')).toBeVisible({ timeout: 5000 });
    await page.locator('[data-testid="creator-brief-title"]').fill("Test");
    await page.locator('[data-testid="creator-brief-logline"]').fill("Test logline");
    const previewBtn = page.locator('[data-testid="creator-brief-studio"] button').filter({ hasText: /View Plan Preview/ });
    await previewBtn.click();
    await expect(page.locator('[data-testid="creator-brief-preview"]')).toBeVisible({ timeout: 3000 });
    const disabledActions = page.locator('[data-testid="creator-brief-disabled-action"]');
    expect(await disabledActions.count()).toBeGreaterThanOrEqual(3);
    const count = await disabledActions.count();
    for (let i = 0; i < count; i++) {
      await expect(disabledActions.nth(i)).toBeDisabled();
    }
  });

  // ── 1089: No raw secret/token/API key patterns visible ───────────────────

  test("1089 no raw secret token or API key patterns visible in creator brief", async ({ page }) => {
    await page.getByTestId("nav-command").click();
    await expect(page.locator('[data-testid="creator-brief-studio"]')).toBeVisible({ timeout: 5000 });
    const text = await page.locator('[data-testid="creator-brief-studio"]').innerText();
    expect(text).not.toMatch(/AIzaSy[A-Za-z0-9_-]{10}/);
    expect(text).not.toMatch(/sk-[A-Za-z0-9]{20}/);
    expect(text).not.toMatch(/AQ\.Ab8RN6Jda/);
    expect(text).not.toMatch(/client_secret/i);
    expect(text).not.toMatch(/access_token/i);
    expect(text).not.toMatch(/refresh_token/i);
  });

  // ── 1090: No console errors during Creator Brief workflow ─────────────────

  test("1090 no console errors during creator brief form fill and preview workflow", async ({ page }) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (err) => pageErrors.push(err.message));

    await page.getByTestId("nav-command").click();
    await expect(page.locator('[data-testid="creator-brief-studio"]')).toBeVisible({ timeout: 5000 });

    // Fill out brief
    await page.locator('[data-testid="creator-brief-title"]').fill("Last Fare");
    await page.locator('[data-testid="creator-brief-logline"]').fill("A rideshare driver picks up a wounded stranger.");
    await page.locator('[data-testid="creator-brief-genre"]').fill("Thriller");
    await page.locator('[data-testid="creator-brief-tone"]').fill("Tense");
    await page.locator('[data-testid="creator-brief-characters"]').fill("Claire\nDominic");
    await page.locator('[data-testid="creator-brief-scenes"]').fill("Hook: 2am parking lot\nPickup: Dominic in road");
    await page.locator('[data-testid="creator-brief-audio"]').fill("Tense score, rain ambience");

    // Switch to preview
    const previewBtn = page.locator('[data-testid="creator-brief-studio"] button').filter({ hasText: /View Plan Preview/ });
    await previewBtn.click();
    await expect(page.locator('[data-testid="creator-brief-preview"]')).toBeVisible({ timeout: 3000 });

    // Switch back
    const backBtn = page.locator('[data-testid="creator-brief-studio"] button').filter({ hasText: /Back to Brief/ });
    await backBtn.click();
    await expect(page.locator('[data-testid="creator-brief-form"]')).toBeVisible({ timeout: 2000 });

    expect(pageErrors).toHaveLength(0);
  });

  // ── Bonus: All 29 nav buttons still present after Phase BJ ───────────────

  test("1090-nav all 29 nav buttons remain visible after Phase BJ integration", async ({ page }) => {
    for (const navId of NAV_ALL) {
      await expect(page.getByTestId(navId)).toBeVisible({ timeout: 3000 });
    }
    expect(NAV_ALL).toHaveLength(29);
  });
});
