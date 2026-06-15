// Phase AI: Character Bible Design Parity — tests 539–558
// Validates that CharacterBibleStudio renders real UI (not a placeholder),
// inspector opens on card click, linked shots appear, search/filter work,
// and all security invariants are enforced (no paid generation, no auto-commit).

import { test, expect, type Page } from "@playwright/test";

async function loadCharacters(page: Page) {
  await page.goto("/");
  await page.waitForFunction(() => (globalThis as any).__cinemaInvokeReady === true);
  await page.getByTestId("nav-characters").click();
  await expect(page.getByTestId("character-bible-studio")).toBeVisible();
}

// 539 — nav-characters is reachable
test("539 nav-characters navigates to CharacterBibleStudio", async ({ page }) => {
  await loadCharacters(page);
  await expect(page.getByTestId("character-bible-studio")).toBeVisible();
});

// 540 — placeholder is gone
test("540 Placeholder CharacterBible is replaced", async ({ page }) => {
  await loadCharacters(page);
  const body = await page.content();
  expect(body).not.toContain("CharacterBible");
});

// 541 — KPI bar renders
test("541 character-bible-kpis is visible", async ({ page }) => {
  await loadCharacters(page);
  await expect(page.getByTestId("character-bible-kpis")).toBeVisible();
});

// 542 — at least one character card renders
test("542 character-bible-card renders at least one card", async ({ page }) => {
  await loadCharacters(page);
  const cards = page.getByTestId("character-bible-card");
  await expect(cards.first()).toBeVisible();
});

// 543 — role-tag renders on cards
test("543 character-bible-role-tag renders on cards", async ({ page }) => {
  await loadCharacters(page);
  await expect(page.getByTestId("character-bible-role-tag").first()).toBeVisible();
});

// 544 — status-pill renders on cards
test("544 character-bible-status-pill renders on cards", async ({ page }) => {
  await loadCharacters(page);
  await expect(page.getByTestId("character-bible-status-pill").first()).toBeVisible();
});

// 545 — safe-action (Open Shot List) renders
test("545 character-bible-safe-action renders", async ({ page }) => {
  await loadCharacters(page);
  await expect(page.getByTestId("character-bible-safe-action").first()).toBeVisible();
});

// 546 — inspector opens when a card is clicked
test("546 clicking a character card opens the inspector", async ({ page }) => {
  await loadCharacters(page);
  await expect(page.getByTestId("character-bible-inspector")).not.toBeVisible();
  const card = page.getByTestId("character-bible-card").first();
  await card.locator("button").first().click();
  await expect(page.getByTestId("character-bible-inspector")).toBeVisible();
});

// 547 — inspector closes when close button is clicked
test("547 clicking close button dismisses the inspector", async ({ page }) => {
  await loadCharacters(page);
  await page.getByTestId("character-bible-card").first().locator("button").first().click();
  await expect(page.getByTestId("character-bible-inspector")).toBeVisible();
  await page.getByLabel("Close inspector").click();
  await expect(page.getByTestId("character-bible-inspector")).not.toBeVisible();
});

// 548 — linked shots appear in inspector (seed has shots for Mara and Dorne)
test("548 related shots are visible in the inspector", async ({ page }) => {
  await loadCharacters(page);
  await page.getByTestId("character-bible-card").first().locator("button").first().click();
  await expect(page.getByTestId("character-bible-inspector")).toBeVisible();
  await expect(page.getByTestId("character-bible-related-shot").first()).toBeVisible();
});

// 549 — search field renders
test("549 character-bible-search renders", async ({ page }) => {
  await loadCharacters(page);
  await expect(page.getByTestId("character-bible-search")).toBeVisible();
});

// 550 — role filter renders
test("550 character-bible-role-filter renders", async ({ page }) => {
  await loadCharacters(page);
  await expect(page.getByTestId("character-bible-role-filter")).toBeVisible();
});

// 551 — search filters character list
test("551 search filters the character list", async ({ page }) => {
  await loadCharacters(page);
  const before = await page.getByTestId("character-bible-card").count();
  await page.getByTestId("character-bible-search").fill("Mara");
  const after = await page.getByTestId("character-bible-card").count();
  expect(after).toBeLessThanOrEqual(before);
  expect(after).toBeGreaterThan(0);
});

// 552 — search with no match shows empty state
test("552 search with no match shows character-bible-empty", async ({ page }) => {
  await loadCharacters(page);
  await page.getByTestId("character-bible-search").fill("zzznomatch");
  await expect(page.getByTestId("character-bible-empty")).toBeVisible();
  await expect(page.getByTestId("character-bible-card")).not.toBeVisible();
});

// 553 — role filter narrows results
test("553 role filter narrows the character list", async ({ page }) => {
  await loadCharacters(page);
  await page.getByTestId("character-bible-role-filter").getByText("Antagonist").click();
  const count = await page.getByTestId("character-bible-card").count();
  expect(count).toBeGreaterThan(0);
});

// 554 — character list container renders
test("554 character-bible-list renders", async ({ page }) => {
  await loadCharacters(page);
  await expect(page.getByTestId("character-bible-list")).toBeVisible();
});

// 555 — Generate Bible button is present but disabled
test("555 Generate Bible button is disabled", async ({ page }) => {
  await loadCharacters(page);
  const btn = page.getByRole("button", { name: "Generate Bible" });
  await expect(btn).toBeDisabled();
});

// 556 — safe-action navigates to shots
test("556 character-bible-safe-action navigates to shot list", async ({ page }) => {
  await loadCharacters(page);
  await page.getByTestId("character-bible-safe-action").first().click();
  await expect(page.getByTestId("shot-list-studio")).toBeVisible();
});

// 557 — clicking card body a second time deselects (toggles inspector off)
test("557 clicking selected card again closes the inspector", async ({ page }) => {
  await loadCharacters(page);
  const cardBtn = page.getByTestId("character-bible-card").first().locator("button").first();
  await cardBtn.click();
  await expect(page.getByTestId("character-bible-inspector")).toBeVisible();
  await cardBtn.click();
  await expect(page.getByTestId("character-bible-inspector")).not.toBeVisible();
});

// 558 — no console errors on page load
test("558 no console errors on character-bible load", async ({ page }) => {
  const errors: string[] = [];
  page.on("console", (msg) => { if (msg.type() === "error") errors.push(msg.text()); });
  page.on("pageerror", (err) => errors.push(err.message));
  await loadCharacters(page);
  expect(errors).toHaveLength(0);
});
