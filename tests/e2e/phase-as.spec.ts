import { test, expect } from "@playwright/test";

// Phase AS — Cross-Module Interaction Integrity + Safe Navigation Hardening
// Tests 739–758: safe-action navigation, search/filter/inspector UX, disabled
// safety buttons, and full cross-module sweep with no console/page errors.

async function go(page: import("@playwright/test").Page) {
  await page.goto("/");
  await page.waitForFunction(() => (globalThis as Record<string, unknown>).__cinemaInvokeReady === true);
}

async function nav(page: import("@playwright/test").Page, key: string) {
  await go(page);
  await page.getByTestId(`nav-${key}`).click();
}

// ── Safe-action navigation: clicking navigates away from current module ────────

// 739 — Project Library safe-action navigates away from library module
test("739 project-library safe-action navigates away", async ({ page }) => {
  await nav(page, "library");
  await expect(page.getByTestId("project-library-studio")).toBeVisible();
  await page.getByTestId("project-library-safe-action").first().click();
  await expect(page.getByTestId("project-library-studio")).not.toBeVisible();
});

// 740 — Google Integration safe-action navigates away from integration module
test("740 google-integration safe-action navigates away", async ({ page }) => {
  await nav(page, "integration");
  await expect(page.getByTestId("google-integration-studio")).toBeVisible();
  await page.getByTestId("google-integration-safe-action").first().click();
  await expect(page.getByTestId("google-integration-studio")).not.toBeVisible();
});

// 741 — Audio Studio safe-action navigates away from audio module
test("741 audio-studio safe-action navigates away", async ({ page }) => {
  await nav(page, "audio");
  await expect(page.getByTestId("audio-studio")).toBeVisible();
  await page.getByTestId("audio-studio-safe-action").first().click();
  await expect(page.getByTestId("audio-studio")).not.toBeVisible();
});

// 742 — Visual Look Studio safe-action navigates away from visual module
test("742 visual-look safe-action navigates away", async ({ page }) => {
  await nav(page, "visual");
  await expect(page.getByTestId("visual-look-studio")).toBeVisible();
  await page.getByTestId("visual-look-safe-action").first().click();
  await expect(page.getByTestId("visual-look-studio")).not.toBeVisible();
});

// 743 — Process Note Studio safe-action navigates away from process module
test("743 process-note safe-action navigates away", async ({ page }) => {
  await nav(page, "process");
  await expect(page.getByTestId("process-note-studio")).toBeVisible();
  await page.getByTestId("process-note-safe-action").first().click();
  await expect(page.getByTestId("process-note-studio")).not.toBeVisible();
});

// 744 — Submission Pack Studio safe-action navigates away from submission module
test("744 submission-pack safe-action navigates away", async ({ page }) => {
  await nav(page, "submission");
  await expect(page.getByTestId("submission-pack-studio")).toBeVisible();
  await page.getByTestId("submission-pack-safe-action").first().click();
  await expect(page.getByTestId("submission-pack-studio")).not.toBeVisible();
});

// 745 — Prompt Studio safe-action navigates away from prompts module
test("745 prompt-studio safe-action navigates away", async ({ page }) => {
  await nav(page, "prompts");
  await expect(page.getByTestId("prompt-studio")).toBeVisible();
  await page.getByTestId("prompt-studio-safe-action").first().click();
  await expect(page.getByTestId("prompt-studio")).not.toBeVisible();
});

// 746 — Location Bible safe-action navigates away from locations module
test("746 location-bible safe-action navigates away", async ({ page }) => {
  await nav(page, "locations");
  await expect(page.getByTestId("location-bible-studio")).toBeVisible();
  await page.getByTestId("location-bible-safe-action").first().click();
  await expect(page.getByTestId("location-bible-studio")).not.toBeVisible();
});

// 747 — Character Bible safe-action navigates away from characters module
test("747 character-bible safe-action navigates away", async ({ page }) => {
  await nav(page, "characters");
  await expect(page.getByTestId("character-bible-studio")).toBeVisible();
  await page.getByTestId("character-bible-safe-action").first().click();
  await expect(page.getByTestId("character-bible-studio")).not.toBeVisible();
});

// 748 — Clip Review safe-action navigates away from review module
test("748 clip-review safe-action navigates away", async ({ page }) => {
  await nav(page, "review");
  await expect(page.getByTestId("clip-review-board")).toBeVisible();
  await page.getByTestId("clip-review-safe-action").first().click();
  await expect(page.getByTestId("clip-review-board")).not.toBeVisible();
});

// ── Search / filter / inspector interaction ───────────────────────────────────

// 749 — Search no-match then clear restores cards in at least 3 modules
test("749 search no-match then clear restores cards in 3 modules", async ({ page }) => {
  // Audio Studio
  await nav(page, "audio");
  await page.getByTestId("audio-studio-search").fill("zzznomatch");
  await expect(page.getByTestId("audio-studio-empty")).toBeVisible();
  await page.getByTestId("audio-studio-search").fill("");
  await expect(page.getByTestId("audio-studio-card").first()).toBeVisible();

  // Visual Look Studio
  await nav(page, "visual");
  await page.getByTestId("visual-look-search").fill("zzznomatch");
  await expect(page.getByTestId("visual-look-empty")).toBeVisible();
  await page.getByTestId("visual-look-search").fill("");
  await expect(page.getByTestId("visual-look-card").first()).toBeVisible();

  // Process Note Studio
  await nav(page, "process");
  await page.getByTestId("process-note-search").fill("zzznomatch");
  await expect(page.getByTestId("process-note-empty")).toBeVisible();
  await page.getByTestId("process-note-search").fill("");
  await expect(page.getByTestId("process-note-card").first()).toBeVisible();
});

// 750 — Filter switching does not crash in at least 3 modules
test("750 filter switching does not crash in 3 modules", async ({ page }) => {
  // Audio Studio: cycle all → ready → pending → all
  await nav(page, "audio");
  const audioFilter = page.getByTestId("audio-studio-filter");
  await audioFilter.getByRole("button").nth(1).click();
  await audioFilter.getByRole("button").nth(2).click();
  await audioFilter.getByRole("button").nth(0).click();
  await expect(page.getByTestId("audio-studio")).toBeVisible();

  // Visual Look Studio: cycle filter options
  await nav(page, "visual");
  const visualFilter = page.getByTestId("visual-look-filter");
  await visualFilter.getByRole("button").nth(1).click();
  await visualFilter.getByRole("button").nth(2).click();
  await visualFilter.getByRole("button").nth(0).click();
  await expect(page.getByTestId("visual-look-studio")).toBeVisible();

  // Process Note Studio: cycle filter options
  await nav(page, "process");
  const processFilter = page.getByTestId("process-note-filter");
  await processFilter.getByRole("button").nth(1).click();
  await processFilter.getByRole("button").nth(2).click();
  await processFilter.getByRole("button").nth(0).click();
  await expect(page.getByTestId("process-note-studio")).toBeVisible();
});

// 751 — Inspector opens after search/filter interaction in Audio Studio
test("751 inspector opens after search then clear in audio studio", async ({ page }) => {
  await nav(page, "audio");
  // Apply and clear search
  await page.getByTestId("audio-studio-search").fill("zzz");
  await page.getByTestId("audio-studio-search").fill("");
  // Click first visible card to open inspector
  await page.getByTestId("audio-studio-card").first().click();
  await expect(page.getByTestId("audio-studio-inspector")).toBeVisible();
});

// ── Disabled safety buttons remain off ───────────────────────────────────────

// 752 — Unsafe generation buttons remain disabled in production modules
test("752 generation buttons disabled in audio and visual modules", async ({ page }) => {
  // Audio Studio: all generate/sync/export buttons disabled
  await nav(page, "audio");
  const audioGenBtns = page.locator("[data-testid='audio-studio'] button[disabled]");
  await expect(audioGenBtns.filter({ hasText: /Generate/i }).first()).toBeDisabled();

  // Visual Look Studio: Generate Stills disabled
  await nav(page, "visual");
  const visualGenBtns = page.locator("[data-testid='visual-look-studio'] button[disabled]");
  await expect(visualGenBtns.filter({ hasText: /Generate/i }).first()).toBeDisabled();
});

// 753 — Unsafe upload/publish/export buttons remain disabled in delivery/integration modules
test("753 upload/publish buttons disabled in integration and submission modules", async ({ page }) => {
  // Google Integration: Upload to Drive disabled
  await nav(page, "integration");
  const intBtns = page.locator("[data-testid='google-integration-studio'] button[disabled]");
  await expect(intBtns.filter({ hasText: /Upload/i }).first()).toBeDisabled();

  // Submission Pack: Build Pack disabled
  await nav(page, "submission");
  const subBtns = page.locator("[data-testid='submission-pack-studio'] button[disabled]");
  await expect(subBtns.filter({ hasText: /Build/i }).first()).toBeDisabled();
});

// ── Security / clean-render invariants ───────────────────────────────────────

// 754 — No raw secret/token strings visible in rendered UI text
test("754 no raw secret tokens visible in rendered UI", async ({ page }) => {
  await go(page);
  const body = page.locator("body");
  const text = await body.textContent() ?? "";
  expect(text).not.toMatch(/AIzaSy[A-Za-z0-9_-]{10}/);
  expect(text).not.toMatch(/sk-[A-Za-z0-9]{20}/);
  expect(text).not.toContain("ya29.");
});

// 755 — No placeholder text visible during full module navigation sweep (AO/AP/AQ)
test("755 no placeholder text in AO AP AQ modules", async ({ page }) => {
  await nav(page, "visual");
  await expect(page.getByTestId("visual-look-kpis")).toBeVisible();
  await expect(page.locator("text=Under construction")).not.toBeVisible();

  await nav(page, "process");
  await expect(page.getByTestId("process-note-kpis")).toBeVisible();
  await expect(page.locator("text=Under construction")).not.toBeVisible();

  await nav(page, "submission");
  await expect(page.getByTestId("submission-pack-kpis")).toBeVisible();
  await expect(page.locator("text=Under construction")).not.toBeVisible();
});

// 756 — No console errors during safe-action sweep
test("756 no console errors during safe-action sweep", async ({ page }) => {
  const errors: string[] = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text());
  });

  await nav(page, "library");
  await page.getByTestId("project-library-safe-action").first().click();

  await nav(page, "audio");
  await page.getByTestId("audio-studio-safe-action").first().click();

  await nav(page, "visual");
  await page.getByTestId("visual-look-safe-action").first().click();

  expect(errors).toHaveLength(0);
});

// 757 — No page errors during filter/search/inspector sweep
test("757 no page errors during filter search inspector sweep", async ({ page }) => {
  const pageErrors: string[] = [];
  page.on("pageerror", (err) => pageErrors.push(err.message));

  await nav(page, "audio");
  await page.getByTestId("audio-studio-search").fill("test");
  await page.getByTestId("audio-studio-filter").getByRole("button").nth(1).click();
  await page.getByTestId("audio-studio-search").fill("");
  await page.getByTestId("audio-studio-card").first().click();
  await expect(page.getByTestId("audio-studio-inspector")).toBeVisible();

  await nav(page, "process");
  await page.getByTestId("process-note-search").fill("test");
  await page.getByTestId("process-note-filter").getByRole("button").nth(1).click();
  await page.getByTestId("process-note-search").fill("");

  expect(pageErrors).toHaveLength(0);
});

// ── Sequential cross-module sweep ─────────────────────────────────────────────

// 758 — Sequential cross-module navigation sweep completes successfully
test("758 sequential cross-module navigation sweep completes", async ({ page }) => {
  const modules: Array<[string, string]> = [
    ["library",    "project-library-studio"],
    ["integration","google-integration-studio"],
    ["audio",      "audio-studio"],
    ["visual",     "visual-look-studio"],
    ["process",    "process-note-studio"],
    ["submission", "submission-pack-studio"],
    ["prompts",    "prompt-studio"],
    ["locations",  "location-bible-studio"],
    ["characters", "character-bible-studio"],
    ["review",     "clip-review-board"],
  ];

  for (const [key, testid] of modules) {
    await nav(page, key);
    await expect(page.getByTestId(testid)).toBeVisible();
  }
});
