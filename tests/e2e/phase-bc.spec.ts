// Phase BC — CommandChat Deep Coverage (tests 931–950)
// Verifies CommandChat UI behavior: input enable/disable states, placeholder,
// dock toggle lifecycle, navigation persistence, mode-switch stability,
// and security invariants (no auto-submit, no pre-filled secrets).
import { test, expect } from "@playwright/test";

test.describe("Phase BC — CommandChat Deep Coverage", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/");
    await page.waitForFunction(
      () => (globalThis as unknown as Record<string, unknown>).__cinemaInvokeReady === true,
      undefined,
      { timeout: 10000 }
    );
  });

  // ── 931: command-input visible on load (chatOpen starts true) ─────────────

  test("931 command-input visible on initial load because chatOpen defaults to true", async ({ page }) => {
    await expect(page.locator('[data-testid="command-input"]')).toBeVisible({ timeout: 3000 });
    await expect(page.locator('[data-testid="run-command"]')).toBeVisible();
  });

  // ── 932: run-command disabled when input is empty ─────────────────────────

  test("932 run-command button disabled when command-input is empty", async ({ page }) => {
    const input = page.locator('[data-testid="command-input"]');
    await expect(input).toBeVisible({ timeout: 3000 });
    await input.clear();
    await expect(page.locator('[data-testid="run-command"]')).toBeDisabled();
  });

  // ── 933: Typing text enables run-command ──────────────────────────────────

  test("933 typing text in command-input enables run-command button", async ({ page }) => {
    const input = page.locator('[data-testid="command-input"]');
    await expect(input).toBeVisible({ timeout: 3000 });
    await input.fill("/render-final");
    await expect(page.locator('[data-testid="run-command"]')).toBeEnabled();
  });

  // ── 934: Clearing typed text re-disables run-command ─────────────────────

  test("934 clearing command-input after typing re-disables run-command", async ({ page }) => {
    const input = page.locator('[data-testid="command-input"]');
    await expect(input).toBeVisible({ timeout: 3000 });
    await input.fill("/run-qa");
    await expect(page.locator('[data-testid="run-command"]')).toBeEnabled();
    await input.clear();
    await expect(page.locator('[data-testid="run-command"]')).toBeDisabled();
  });

  // ── 935: Input accepts multi-word text ───────────────────────────────────

  test("935 command-input accepts multi-word text entry", async ({ page }) => {
    const input = page.locator('[data-testid="command-input"]');
    await expect(input).toBeVisible({ timeout: 3000 });
    await input.fill("render episode 1 final");
    await expect(input).toHaveValue("render episode 1 final");
    await expect(page.locator('[data-testid="run-command"]')).toBeEnabled();
  });

  // ── 936: Input shows expected placeholder ─────────────────────────────────

  test("936 command-input has expected placeholder text", async ({ page }) => {
    const input = page.locator('[data-testid="command-input"]');
    await expect(input).toBeVisible({ timeout: 3000 });
    await expect(input).toHaveAttribute("placeholder", /render-final|run-qa/i);
  });

  // ── 937: command-input still present after navigating to Timeline ─────────

  test("937 command-input still present after navigating to Timeline module", async ({ page }) => {
    await expect(page.locator('[data-testid="command-input"]')).toBeVisible({ timeout: 3000 });
    await page.getByTestId("nav-timeline").click();
    await expect(page.locator('[data-testid="timeline-module"]')).toBeVisible({ timeout: 5000 });
    await expect(page.locator('[data-testid="command-input"]')).toBeVisible();
  });

  // ── 938: command-input still present after navigating to Render ──────────

  test("938 command-input still present after navigating to Render module", async ({ page }) => {
    await expect(page.locator('[data-testid="command-input"]')).toBeVisible({ timeout: 3000 });
    await page.getByTestId("nav-render").click();
    await expect(page.locator('[data-testid="render-module"]')).toBeVisible({ timeout: 5000 });
    await expect(page.locator('[data-testid="command-input"]')).toBeVisible();
  });

  // ── 939: command-input survives 5-module sweep ───────────────────────────

  test("939 command-input survives 5-module navigation sweep", async ({ page }) => {
    await expect(page.locator('[data-testid="command-input"]')).toBeVisible({ timeout: 3000 });
    for (const id of ["nav-command", "nav-timeline", "nav-render", "nav-qa", "nav-agents"]) {
      await page.getByTestId(id).click();
      await page.waitForTimeout(80);
      await expect(page.locator('[data-testid="command-input"]')).toBeVisible();
    }
  });

  // ── 940: Chat and active module visible simultaneously ───────────────────

  test("940 command-input and active module root testid visible simultaneously", async ({ page }) => {
    await page.getByTestId("nav-command").click();
    await expect(page.locator('[data-testid="command-center"]')).toBeVisible({ timeout: 5000 });
    await expect(page.locator('[data-testid="command-input"]')).toBeVisible();

    await page.getByTestId("nav-render").click();
    await expect(page.locator('[data-testid="render-module"]')).toBeVisible({ timeout: 5000 });
    await expect(page.locator('[data-testid="command-input"]')).toBeVisible();
  });

  // ── 941: command-input functional after switching to google-api mode ──────

  test("941 command-input enabled after typing when in google-api mode", async ({ page }) => {
    await page.locator('[data-testid="cinema-mode-google-api"]').click();
    const input = page.locator('[data-testid="command-input"]');
    await expect(input).toBeVisible();
    await input.fill("/run-qa");
    await expect(page.locator('[data-testid="run-command"]')).toBeEnabled();
  });

  // ── 942: command-input functional after switching to auto-pilot mode ──────

  test("942 command-input enabled after typing when in auto-pilot mode", async ({ page }) => {
    await page.locator('[data-testid="cinema-mode-auto-pilot"]').click();
    const input = page.locator('[data-testid="command-input"]');
    await expect(input).toBeVisible();
    await input.fill("/render-final");
    await expect(page.locator('[data-testid="run-command"]')).toBeEnabled();
    // Reset mode
    await page.locator('[data-testid="cinema-mode-manual"]').click();
  });

  // ── 943: command-input survives 10-module rapid sweep ────────────────────

  test("943 command-input visible throughout 10-module rapid sweep", async ({ page }) => {
    await expect(page.locator('[data-testid="command-input"]')).toBeVisible({ timeout: 3000 });
    for (const id of [
      "nav-command", "nav-timeline", "nav-render", "nav-qa",
      "nav-agents",  "nav-nodes",    "nav-captions", "nav-audio",
      "nav-visual",  "nav-library",
    ]) {
      await page.getByTestId(id).click();
      await page.waitForTimeout(60);
      await expect(page.locator('[data-testid="command-input"]')).toBeVisible();
    }
  });

  // ── 944: No page errors while typing and navigating ──────────────────────

  test("944 no page errors while typing in chat and navigating between modules", async ({ page }) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (err) => pageErrors.push(err.message));

    const input = page.locator('[data-testid="command-input"]');
    await expect(input).toBeVisible({ timeout: 3000 });
    await input.fill("/render");
    await page.getByTestId("nav-timeline").click();
    await page.waitForTimeout(100);
    await page.getByTestId("nav-render").click();
    await page.waitForTimeout(100);

    expect(pageErrors).toHaveLength(0);
  });

  // ── 945: No console errors during typing sequence ────────────────────────

  test("945 no console errors during command-input typing sequence", async ({ page }) => {
    const errors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(msg.text());
    });

    const input = page.locator('[data-testid="command-input"]');
    await expect(input).toBeVisible({ timeout: 3000 });
    await input.fill("/render-final");
    await input.clear();
    await input.fill("/run-qa");
    await input.clear();

    const real = errors.filter(
      (e) => !e.includes("favicon") && !e.includes("ERR_FILE_NOT_FOUND")
    );
    expect(real).toHaveLength(0);
  });

  // ── 946: command-input empty on load (no pre-filled secrets) ─────────────

  test("946 command-input value is empty on load with no pre-filled secrets", async ({ page }) => {
    const input = page.locator('[data-testid="command-input"]');
    await expect(input).toBeVisible({ timeout: 3000 });
    await expect(input).toHaveValue("");
  });

  // ── 947: run-command not auto-submitted without user interaction ──────────

  test("947 run-command is not auto-triggered without explicit user interaction", async ({ page }) => {
    // Wait a moment to verify no auto-submission happens
    await page.waitForTimeout(500);
    // Confirmation card should not appear (would appear after successful command submission)
    expect(await page.locator('[data-testid="command-confirmation"]').count()).toBe(0);
    expect(await page.locator('[data-testid="confirm-command"]').count()).toBe(0);
  });

  // ── 948: confirm-command not visible without submitting a command ─────────

  test("948 confirm-command and command-confirmation not visible before any command submission", async ({ page }) => {
    await expect(page.locator('[data-testid="command-input"]')).toBeVisible({ timeout: 3000 });
    expect(await page.locator('[data-testid="command-confirmation"]').count()).toBe(0);
    expect(await page.locator('[data-testid="confirm-command"]').count()).toBe(0);
  });

  // ── 949: Closing then reopening chat restores command-input ───────────────

  test("949 closing then reopening chat dock restores command-input and run-command", async ({ page }) => {
    // Starts open
    await expect(page.locator('[data-testid="command-input"]')).toBeVisible({ timeout: 3000 });

    // Close
    await page.locator('[data-testid="topbar-chat-btn"]').click();
    expect(await page.locator('[data-testid="command-input"]').count()).toBe(0);

    // Reopen
    await page.locator('[data-testid="topbar-chat-btn"]').click();
    await expect(page.locator('[data-testid="command-input"]')).toBeVisible({ timeout: 3000 });
    await expect(page.locator('[data-testid="run-command"]')).toBeVisible();
  });

  // ── 950: BC regression guard — chat + all shell elements intact ───────────

  test("950 BC regression guard chat + all shell and module elements intact", async ({ page }) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (err) => pageErrors.push(err.message));

    // Navigate through key modules
    for (const id of ["nav-command", "nav-render", "nav-agents", "nav-timeline", "nav-qa"]) {
      await page.getByTestId(id).click();
      await page.waitForTimeout(60);
    }

    // Type and clear in chat
    const input = page.locator('[data-testid="command-input"]');
    await input.fill("/run-qa");
    await input.clear();

    // All shell elements intact
    await expect(page.locator('[data-testid="app-shell"]')).toBeVisible();
    await expect(page.locator('[data-testid="command-input"]')).toBeVisible();
    await expect(page.locator('[data-testid="run-command"]')).toBeDisabled();
    await expect(page.locator('[data-testid="cinema-mode-pill"]')).toBeVisible();
    await expect(page.locator('[data-testid="module-error-boundary"]')).toBeVisible();
    expect(pageErrors).toHaveLength(0);
  });
});
