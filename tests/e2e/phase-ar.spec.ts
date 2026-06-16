import { test, expect } from "@playwright/test";

// Phase AR — Registry Completion Lock + App Hardening Audit (tests 719–738)
// Sweeps all ported modules to confirm root testids are present, no Placeholder
// text is rendered, and unsafe action buttons remain permanently disabled.

async function go(page: import("@playwright/test").Page) {
  await page.goto("/");
  await page.waitForFunction(() => (globalThis as Record<string, unknown>).__cinemaInvokeReady === true);
}

async function nav(page: import("@playwright/test").Page, key: string) {
  await go(page);
  await page.getByTestId(`nav-${key}`).click();
}

// ── Module root testid sweep ───────────────────────────────────────────────────

// 719 — project-library-studio is the registered library component
test("719 project-library-studio root testid visible", async ({ page }) => {
  await nav(page, "library");
  await expect(page.getByTestId("project-library-studio")).toBeVisible();
});

// 720 — script-studio is registered under script
test("720 script-studio root testid visible", async ({ page }) => {
  await nav(page, "script");
  await expect(page.getByTestId("script-studio")).toBeVisible();
});

// 721 — scene-planner-studio is registered under scenes
test("721 scene-planner-studio root testid visible", async ({ page }) => {
  await nav(page, "scenes");
  await expect(page.getByTestId("scene-planner-studio")).toBeVisible();
});

// 722 — shot-list-studio is registered under shots
test("722 shot-list-studio root testid visible", async ({ page }) => {
  await nav(page, "shots");
  await expect(page.getByTestId("shot-list-studio")).toBeVisible();
});

// 723 — character-bible-studio is registered under characters
test("723 character-bible-studio root testid visible", async ({ page }) => {
  await nav(page, "characters");
  await expect(page.getByTestId("character-bible-studio")).toBeVisible();
});

// 724 — location-bible-studio is registered under locations
test("724 location-bible-studio root testid visible", async ({ page }) => {
  await nav(page, "locations");
  await expect(page.getByTestId("location-bible-studio")).toBeVisible();
});

// 725 — prompt-studio is registered under prompts
test("725 prompt-studio root testid visible", async ({ page }) => {
  await nav(page, "prompts");
  await expect(page.getByTestId("prompt-studio")).toBeVisible();
});

// 726 — google-integration-studio is registered under integration
test("726 google-integration-studio root testid visible", async ({ page }) => {
  await nav(page, "integration");
  await expect(page.getByTestId("google-integration-studio")).toBeVisible();
});

// 727 — generation-queue-studio is registered under queue
test("727 generation-queue-studio root testid visible", async ({ page }) => {
  await nav(page, "queue");
  await expect(page.getByTestId("generation-queue-studio")).toBeVisible();
});

// 728 — asset-manager-studio is registered under assets
test("728 asset-manager-studio root testid visible", async ({ page }) => {
  await nav(page, "assets");
  await expect(page.getByTestId("asset-manager-studio")).toBeVisible();
});

// 729 — clip-review-board is registered under review
test("729 clip-review-board root testid visible", async ({ page }) => {
  await nav(page, "review");
  await expect(page.getByTestId("clip-review-board")).toBeVisible();
});

// 730 — audio-studio is registered under audio
test("730 audio-studio root testid visible", async ({ page }) => {
  await nav(page, "audio");
  await expect(page.getByTestId("audio-studio")).toBeVisible();
});

// 731 — visual-look-studio is registered under visual
test("731 visual-look-studio root testid visible", async ({ page }) => {
  await nav(page, "visual");
  await expect(page.getByTestId("visual-look-studio")).toBeVisible();
});

// 732 — process-note-studio is registered under process
test("732 process-note-studio root testid visible", async ({ page }) => {
  await nav(page, "process");
  await expect(page.getByTestId("process-note-studio")).toBeVisible();
});

// 733 — submission-pack-studio is registered under submission
test("733 submission-pack-studio root testid visible", async ({ page }) => {
  await nav(page, "submission");
  await expect(page.getByTestId("submission-pack-studio")).toBeVisible();
});

// ── No-placeholder confirmation ───────────────────────────────────────────────

// 734 — visual-look-kpis confirms real component, not Placeholder h1
test("734 nav-visual shows visual-look-kpis not placeholder", async ({ page }) => {
  await nav(page, "visual");
  await expect(page.getByTestId("visual-look-kpis")).toBeVisible();
});

// 735 — process-note-kpis confirms real component, not Placeholder h1
test("735 nav-process shows process-note-kpis not placeholder", async ({ page }) => {
  await nav(page, "process");
  await expect(page.getByTestId("process-note-kpis")).toBeVisible();
});

// 736 — submission-pack-kpis confirms real component, not Placeholder h1
test("736 nav-submission shows submission-pack-kpis not placeholder", async ({ page }) => {
  await nav(page, "submission");
  await expect(page.getByTestId("submission-pack-kpis")).toBeVisible();
});

// ── Global safety checks ──────────────────────────────────────────────────────

// 737 — unsafe action buttons are disabled across all three newest modules
test("737 unsafe buttons disabled across AO AP AQ modules", async ({ page }) => {
  await nav(page, "visual");
  await expect(page.getByRole("button", { name: "Generate Stills" })).toBeDisabled();

  await page.getByTestId("nav-process").click();
  await expect(page.getByRole("button", { name: "Export Log" })).toBeDisabled();

  await page.getByTestId("nav-submission").click();
  await expect(page.getByRole("button", { name: "Build Pack" })).toBeDisabled();
});

// 738 — sequential sweep: AL→AM→AN→AO→AP→AQ modules all show root testids
test("738 sequential registry sweep AL-AQ root testids all visible", async ({ page }) => {
  await go(page);

  await page.getByTestId("nav-library").click();
  await expect(page.getByTestId("project-library-studio")).toBeVisible();

  await page.getByTestId("nav-integration").click();
  await expect(page.getByTestId("google-integration-studio")).toBeVisible();

  await page.getByTestId("nav-audio").click();
  await expect(page.getByTestId("audio-studio")).toBeVisible();

  await page.getByTestId("nav-visual").click();
  await expect(page.getByTestId("visual-look-studio")).toBeVisible();

  await page.getByTestId("nav-process").click();
  await expect(page.getByTestId("process-note-studio")).toBeVisible();

  await page.getByTestId("nav-submission").click();
  await expect(page.getByTestId("submission-pack-studio")).toBeVisible();
});
