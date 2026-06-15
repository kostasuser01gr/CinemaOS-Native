import { test, expect, expectNoRuntimeErrors } from "./fixtures";

test("loads persisted timeline items", async ({ page, diagnostics }) => {
  await page.goto("/");
  await page.getByTestId("nav-timeline").click();

  await expect(page.getByRole("heading", { name: "Timeline Editor" })).toBeVisible();
  await expect(page.getByText(/8 persisted items/)).toBeVisible();
  await expect(page.getByTestId("timeline-item")).toHaveCount(8);
  expectNoRuntimeErrors(diagnostics);
});

test("shows persisted caption rows", async ({ page, diagnostics }) => {
  await page.goto("/");
  await page.getByTestId("nav-captions").click();

  await expect(page.getByRole("heading", { name: "Caption Studio" })).toBeVisible();
  await expect(page.getByText("3 persisted dialogue cues")).toBeVisible();
  await expect(page.getByTestId("caption-row")).toHaveCount(3);
  await expect(page.getByText("Pier 9. The old loading row.")).toBeVisible();
  expectNoRuntimeErrors(diagnostics);
});
