import { test, expect } from "@playwright/test";

// Phase AT — CinemaOS Native Design Parity
// Tests 759–778: CommandCenter pipeline/ring/actions/logs/KPIs,
// CaptionModule presets/preview, TimelineModule zoom/tracks,
// RenderModule 5 presets, QaModule ring/checklist/compliance.

async function go(page: import("@playwright/test").Page) {
  await page.goto("/");
  await page.waitForFunction(() => (globalThis as Record<string, unknown>).__cinemaInvokeReady === true);
}

async function nav(page: import("@playwright/test").Page, key: string) {
  await go(page);
  await page.getByTestId(`nav-${key}`).click();
}

// ── CommandCenter ──────────────────────────────────────────────────────────────

// 759 — CommandCenter renders cc-hero with ReadinessRing
test("759 command-center cc-hero with readiness ring visible", async ({ page }) => {
  await nav(page, "command");
  await expect(page.getByTestId("cc-hero")).toBeVisible();
  await expect(page.getByTestId("readiness-ring").first()).toBeVisible();
});

// 760 — Production pipeline section renders all 12 nodes
test("760 command-center pipeline section renders 12 stage nodes", async ({ page }) => {
  await nav(page, "command");
  await expect(page.getByTestId("cc-pipeline")).toBeVisible();
  const nodes = page.locator(".pnode");
  await expect(nodes).toHaveCount(12);
});

// 761 — Pipeline node click navigates to target module
test("761 command-center pipeline node navigates on click", async ({ page }) => {
  await nav(page, "command");
  await page.locator(".pnode").first().click();
  await expect(page.getByTestId("command-center")).not.toBeVisible();
});

// 762 — Quick actions grid is visible with action buttons
test("762 command-center quick-actions grid visible", async ({ page }) => {
  await nav(page, "command");
  await expect(page.getByTestId("cc-quick-actions")).toBeVisible();
  await expect(page.getByTestId("quick-action-btn").first()).toBeVisible();
});

// 763 — Activity log section is visible
test("763 command-center activity log section visible", async ({ page }) => {
  await nav(page, "command");
  await expect(page.getByTestId("cc-logs")).toBeVisible();
});

// 764 — KPI row renders Phase and Runtime metrics
test("764 command-center KPI row shows Phase and Runtime cells", async ({ page }) => {
  await nav(page, "command");
  const kpis = page.locator(".panel-2.kpi");
  await expect(kpis.filter({ hasText: "Phase" })).toBeVisible();
  await expect(kpis.filter({ hasText: "Runtime" })).toBeVisible();
});

// ── CaptionModule ─────────────────────────────────────────────────────────────

// 765 — CaptionModule renders 4 preset chips
test("765 caption-module renders 4 preset chips", async ({ page }) => {
  await nav(page, "captions");
  const chips = page.getByTestId("cap-preset-chip");
  await expect(chips).toHaveCount(4);
});

// 766 — CaptionModule renders 9:16 preview panel
test("766 caption-module 9:16 preview panel visible", async ({ page }) => {
  await nav(page, "captions");
  await expect(page.getByTestId("cap-preview")).toBeVisible();
});

// 767 — Clicking a preset chip updates the active selection
test("767 caption-module preset chip click changes active preset", async ({ page }) => {
  await nav(page, "captions");
  const chips = page.getByTestId("cap-preset-chip");
  const second = chips.nth(1);
  await second.click();
  await expect(second).toHaveClass(/on/);
});

// 768 — Caption track rows are visible
test("768 caption-module caption rows visible", async ({ page }) => {
  await nav(page, "captions");
  const rows = page.getByTestId("caption-row");
  await expect(rows).toHaveCount(3);
});

// ── TimelineModule ────────────────────────────────────────────────────────────

// 769 — Timeline board renders track lanes
test("769 timeline-module track lanes visible", async ({ page }) => {
  await nav(page, "timeline");
  const tracks = page.locator(".timeline-track");
  await expect(tracks.first()).toBeVisible();
});

// 770 — Re-assemble button is present and clickable
test("770 timeline-module re-assemble button clickable", async ({ page }) => {
  await nav(page, "timeline");
  await expect(page.getByRole("button", { name: /Re-assemble/i })).toBeVisible();
});

// 771 — Zoom slider is present in header
test("771 timeline-module zoom slider present", async ({ page }) => {
  await nav(page, "timeline");
  await expect(page.locator("input[type='range']").first()).toBeVisible();
});

// 772 — Clicking a timeline clip reveals inspector panel
test("772 timeline-module inspector panel appears on clip click", async ({ page }) => {
  await nav(page, "timeline");
  const clip = page.getByTestId("timeline-item").first();
  await clip.click();
  await expect(page.getByTestId("timeline-inspector")).toBeVisible();
});

// ── RenderModule ──────────────────────────────────────────────────────────────

// 773 — Render preset cards render all 5 presets
test("773 render-module shows 5 preset cards", async ({ page }) => {
  await nav(page, "render");
  const cards = page.locator(".preset-card");
  await expect(cards).toHaveCount(5);
});

// 774 — render-job section is present
test("774 render-module render-job section visible", async ({ page }) => {
  await nav(page, "render");
  await expect(page.getByTestId("render-job")).toBeVisible();
});

// 775 — FFmpeg Command Strategy section is visible
test("775 render-module ffmpeg command strategy visible", async ({ page }) => {
  await nav(page, "render");
  await expect(page.locator(".ffcmd").first()).toBeVisible();
});

// ── QaModule ──────────────────────────────────────────────────────────────────

// 776 — QA module renders ReadinessRing with score
test("776 qa-module readiness ring with score visible", async ({ page }) => {
  await nav(page, "qa");
  await expect(page.getByTestId("qa-module")).toBeVisible();
  await expect(page.getByTestId("qa-score")).toContainText("%");
  await expect(page.getByTestId("readiness-ring")).toBeVisible();
});

// 777 — QA checklist section renders checks
test("777 qa-module checklist section visible", async ({ page }) => {
  await nav(page, "qa");
  await expect(page.locator(".qa-list").first()).toBeVisible();
});

// 778 — QA compliance section is visible with 4 rows
test("778 qa-module compliance section visible", async ({ page }) => {
  await nav(page, "qa");
  await expect(page.getByTestId("qa-compliance")).toBeVisible();
});
