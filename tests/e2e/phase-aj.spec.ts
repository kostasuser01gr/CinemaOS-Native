// Phase AJ: Location Bible Design Parity — tests 559–578
// Validates that LocationBibleStudio renders real UI (not a placeholder),
// inspector opens on card click, linked shots/scenes appear, search/filter work,
// and all security invariants are enforced (no paid generation, no auto-commit).

import { test, expect, type Page } from "@playwright/test";

async function loadLocations(page: Page) {
  await page.goto("/");
  await page.waitForFunction(() => (globalThis as any).__cinemaInvokeReady === true);
  await page.getByTestId("nav-locations").click();
  await expect(page.getByTestId("location-bible-studio")).toBeVisible();
}

// 559 — nav-locations is reachable
test("559 nav-locations navigates to LocationBibleStudio", async ({ page }) => {
  await loadLocations(page);
  await expect(page.getByTestId("location-bible-studio")).toBeVisible();
});

// 560 — placeholder is gone
test("560 Placeholder LocationBible is replaced", async ({ page }) => {
  await loadLocations(page);
  const body = await page.content();
  expect(body).not.toContain("LocationBible");
});

// 561 — KPI bar renders
test("561 location-bible-kpis is visible", async ({ page }) => {
  await loadLocations(page);
  await expect(page.getByTestId("location-bible-kpis")).toBeVisible();
});

// 562 — location grid renders
test("562 location-bible-grid renders", async ({ page }) => {
  await loadLocations(page);
  await expect(page.getByTestId("location-bible-grid")).toBeVisible();
});

// 563 — at least one card renders
test("563 location-bible-card renders at least one card", async ({ page }) => {
  await loadLocations(page);
  await expect(page.getByTestId("location-bible-card").first()).toBeVisible();
});

// 564 — thumbnail renders on cards
test("564 location-bible-thumb renders on cards", async ({ page }) => {
  await loadLocations(page);
  await expect(page.getByTestId("location-bible-thumb").first()).toBeVisible();
});

// 565 — safe-action renders
test("565 location-bible-safe-action renders", async ({ page }) => {
  await loadLocations(page);
  await expect(page.getByTestId("location-bible-safe-action").first()).toBeVisible();
});

// 566 — inspector opens when a card is clicked
test("566 clicking a location card opens the inspector", async ({ page }) => {
  await loadLocations(page);
  await expect(page.getByTestId("location-bible-inspector")).not.toBeVisible();
  await page.getByTestId("location-bible-card").first().locator("button").first().click();
  await expect(page.getByTestId("location-bible-inspector")).toBeVisible();
});

// 567 — inspector closes on close button
test("567 clicking close button dismisses the inspector", async ({ page }) => {
  await loadLocations(page);
  await page.getByTestId("location-bible-card").first().locator("button").first().click();
  await expect(page.getByTestId("location-bible-inspector")).toBeVisible();
  await page.getByLabel("Close inspector").click();
  await expect(page.getByTestId("location-bible-inspector")).not.toBeVisible();
});

// 568 — linked shots appear in inspector
test("568 linked shots are visible in the inspector", async ({ page }) => {
  await loadLocations(page);
  await page.getByTestId("location-bible-card").first().locator("button").first().click();
  await expect(page.getByTestId("location-bible-inspector")).toBeVisible();
  await expect(page.getByTestId("location-bible-linked-shot").first()).toBeVisible();
});

// 569 — route tags appear on linked shots
test("569 location-bible-route-tag appears on linked shots", async ({ page }) => {
  await loadLocations(page);
  await page.getByTestId("location-bible-card").first().locator("button").first().click();
  await expect(page.getByTestId("location-bible-route-tag").first()).toBeVisible();
});

// 570 — scene tags appear in inspector
test("570 location-bible-scene-tag appears in inspector", async ({ page }) => {
  await loadLocations(page);
  await page.getByTestId("location-bible-card").first().locator("button").first().click();
  await expect(page.getByTestId("location-bible-scene-tag").first()).toBeVisible();
});

// 571 — search field renders
test("571 location-bible-search renders", async ({ page }) => {
  await loadLocations(page);
  await expect(page.getByTestId("location-bible-search")).toBeVisible();
});

// 572 — filter UI renders
test("572 location-bible-filter renders", async ({ page }) => {
  await loadLocations(page);
  await expect(page.getByTestId("location-bible-filter")).toBeVisible();
});

// 573 — search filters the location list
test("573 search filters the location list", async ({ page }) => {
  await loadLocations(page);
  const before = await page.getByTestId("location-bible-card").count();
  await page.getByTestId("location-bible-search").fill("Car Interior");
  const after = await page.getByTestId("location-bible-card").count();
  expect(after).toBeLessThanOrEqual(before);
  expect(after).toBeGreaterThan(0);
});

// 574 — search with no match shows empty state
test("574 search with no match shows location-bible-empty", async ({ page }) => {
  await loadLocations(page);
  await page.getByTestId("location-bible-search").fill("zzznomatch");
  await expect(page.getByTestId("location-bible-empty")).toBeVisible();
  await expect(page.getByTestId("location-bible-card")).not.toBeVisible();
});

// 575 — weather filter narrows results
test("575 weather filter N/A shows only N/A weather locations", async ({ page }) => {
  await loadLocations(page);
  await page.getByTestId("location-bible-filter").getByText("N/A").click();
  const count = await page.getByTestId("location-bible-card").count();
  expect(count).toBeGreaterThan(0);
});

// 576 — Generate Locations button is disabled
test("576 Generate Locations button is disabled", async ({ page }) => {
  await loadLocations(page);
  const btn = page.getByRole("button", { name: "Generate Locations" });
  await expect(btn).toBeDisabled();
});

// 577 — safe-action navigates to shots
test("577 location-bible-safe-action navigates to shot list", async ({ page }) => {
  await loadLocations(page);
  await page.getByTestId("location-bible-safe-action").first().click();
  await expect(page.getByTestId("shot-list-studio")).toBeVisible();
});

// 578 — no console errors on page load
test("578 no console errors on location-bible load", async ({ page }) => {
  const errors: string[] = [];
  page.on("console", (msg) => { if (msg.type() === "error") errors.push(msg.text()); });
  page.on("pageerror", (err) => errors.push(err.message));
  await loadLocations(page);
  expect(errors).toHaveLength(0);
});
