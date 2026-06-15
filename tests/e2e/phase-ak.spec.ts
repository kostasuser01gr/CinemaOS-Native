// Phase AK: Prompt Studio Design Parity — tests 579–598
// Validates that PromptStudio renders real UI (not a placeholder),
// both tabs work, inspector opens on card click, search/filter work,
// and all security invariants are enforced (no paid generation, no auto-commit).

import { test, expect, type Page } from "@playwright/test";

async function loadPrompts(page: Page) {
  await page.goto("/");
  await page.waitForFunction(() => (globalThis as any).__cinemaInvokeReady === true);
  await page.getByTestId("nav-prompts").click();
  await expect(page.getByTestId("prompt-studio")).toBeVisible();
}

// 579 — nav-prompts is reachable
test("579 nav-prompts navigates to PromptStudio", async ({ page }) => {
  await loadPrompts(page);
  await expect(page.getByTestId("prompt-studio")).toBeVisible();
});

// 580 — placeholder is gone
test("580 Placeholder PromptStudio is replaced", async ({ page }) => {
  await loadPrompts(page);
  const body = await page.content();
  expect(body).not.toContain("PromptStudio");
});

// 581 — KPI bar renders
test("581 prompt-studio-kpis is visible", async ({ page }) => {
  await loadPrompts(page);
  await expect(page.getByTestId("prompt-studio-kpis")).toBeVisible();
});

// 582 — list container renders
test("582 prompt-studio-list renders", async ({ page }) => {
  await loadPrompts(page);
  await expect(page.getByTestId("prompt-studio-list")).toBeVisible();
});

// 583 — template cards render in default Templates tab
test("583 prompt-studio-card renders at least one card in Templates tab", async ({ page }) => {
  await loadPrompts(page);
  await expect(page.getByTestId("prompt-studio-card").first()).toBeVisible();
});

// 584 — prompt text renders on template cards
test("584 prompt-studio-prompt-text renders on template cards", async ({ page }) => {
  await loadPrompts(page);
  await expect(page.getByTestId("prompt-studio-prompt-text").first()).toBeVisible();
});

// 585 — filter (tab switcher) renders
test("585 prompt-studio-filter renders", async ({ page }) => {
  await loadPrompts(page);
  await expect(page.getByTestId("prompt-studio-filter")).toBeVisible();
});

// 586 — search field renders
test("586 prompt-studio-search renders", async ({ page }) => {
  await loadPrompts(page);
  await expect(page.getByTestId("prompt-studio-search")).toBeVisible();
});

// 587 — switching to Per-shot tab shows shot cards
test("587 switching to Per-shot tab shows prompt-studio-card entries", async ({ page }) => {
  await loadPrompts(page);
  await page.getByTestId("prompt-studio-filter").getByText("Per-shot").click();
  await expect(page.getByTestId("prompt-studio-card").first()).toBeVisible();
});

// 588 — scene tags appear in per-shot tab
test("588 prompt-studio-scene-tag visible in Per-shot tab", async ({ page }) => {
  await loadPrompts(page);
  await page.getByTestId("prompt-studio-filter").getByText("Per-shot").click();
  await expect(page.getByTestId("prompt-studio-scene-tag").first()).toBeVisible();
});

// 589 — shot previews appear in per-shot tab
test("589 prompt-studio-shot-preview visible in Per-shot tab", async ({ page }) => {
  await loadPrompts(page);
  await page.getByTestId("prompt-studio-filter").getByText("Per-shot").click();
  await expect(page.getByTestId("prompt-studio-shot-preview").first()).toBeVisible();
});

// 590 — route tags appear in per-shot tab
test("590 prompt-studio-route-tag visible in Per-shot tab", async ({ page }) => {
  await loadPrompts(page);
  await page.getByTestId("prompt-studio-filter").getByText("Per-shot").click();
  await expect(page.getByTestId("prompt-studio-route-tag").first()).toBeVisible();
});

// 591 — clicking a template card opens the inspector
test("591 clicking a template card opens the inspector", async ({ page }) => {
  await loadPrompts(page);
  await expect(page.getByTestId("prompt-studio-inspector")).not.toBeVisible();
  await page.getByTestId("prompt-studio-card").first().locator("button").first().click();
  await expect(page.getByTestId("prompt-studio-inspector")).toBeVisible();
});

// 592 — inspector closes via close button
test("592 clicking close button dismisses the inspector", async ({ page }) => {
  await loadPrompts(page);
  await page.getByTestId("prompt-studio-card").first().locator("button").first().click();
  await expect(page.getByTestId("prompt-studio-inspector")).toBeVisible();
  await page.getByLabel("Close inspector").click();
  await expect(page.getByTestId("prompt-studio-inspector")).not.toBeVisible();
});

// 593 — search filters template cards
test("593 search filters the template list", async ({ page }) => {
  await loadPrompts(page);
  const before = await page.getByTestId("prompt-studio-card").count();
  await page.getByTestId("prompt-studio-search").fill("Captions");
  const after = await page.getByTestId("prompt-studio-card").count();
  expect(after).toBeLessThanOrEqual(before);
  expect(after).toBeGreaterThan(0);
});

// 594 — search with no match shows empty state
test("594 search with no match shows prompt-studio-empty", async ({ page }) => {
  await loadPrompts(page);
  await page.getByTestId("prompt-studio-search").fill("zzznomatch");
  await expect(page.getByTestId("prompt-studio-empty")).toBeVisible();
  await expect(page.getByTestId("prompt-studio-card")).not.toBeVisible();
});

// 595 — Regenerate all button is disabled
test("595 Regenerate all button is disabled", async ({ page }) => {
  await loadPrompts(page);
  const btn = page.getByRole("button", { name: "Regenerate all" });
  await expect(btn).toBeDisabled();
});

// 596 — safe-action navigates to shots
test("596 prompt-studio-safe-action navigates to shot list", async ({ page }) => {
  await loadPrompts(page);
  await page.getByTestId("prompt-studio-safe-action").click();
  await expect(page.getByTestId("shot-list-studio")).toBeVisible();
});

// 597 — switching back to Templates tab shows template cards again
test("597 switching back to Templates tab restores template cards", async ({ page }) => {
  await loadPrompts(page);
  await page.getByTestId("prompt-studio-filter").getByText("Per-shot").click();
  await page.getByTestId("prompt-studio-filter").getByText("Templates").click();
  const count = await page.getByTestId("prompt-studio-card").count();
  expect(count).toEqual(10);
});

// 598 — no console errors on page load
test("598 no console errors on prompt-studio load", async ({ page }) => {
  const errors: string[] = [];
  page.on("console", (msg) => { if (msg.type() === "error") errors.push(msg.text()); });
  page.on("pageerror", (err) => errors.push(err.message));
  await loadPrompts(page);
  expect(errors).toHaveLength(0);
});
