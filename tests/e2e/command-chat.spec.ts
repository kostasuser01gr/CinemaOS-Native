import { test, expect, expectNoRuntimeErrors, submitCommand } from "./fixtures";

test("accepts slash commands and confirms a draft render", async ({ page, diagnostics }) => {
  await page.goto("/");
  await submitCommand(page, "/render-draft");

  await expect(page.getByTestId("command-confirmation")).toContainText("/render-draft");
  await page.getByTestId("confirm-command").click();

  await expect(page.getByRole("heading", { name: "Render Engine" })).toBeVisible();
  await expect(page.getByTestId("render-job")).toContainText("Draft Preview");
  await expect(page.getByTestId("render-job")).toContainText("done", { timeout: 10_000 });
  expectNoRuntimeErrors(diagnostics);
});

test("shows manual-import fallback when a Google route is limited", async ({ page, diagnostics }) => {
  await page.goto("/");
  await submitCommand(page, "/queue-veo");

  await expect(page.getByTestId("command-confirmation")).toContainText("/queue-veo");
  await page.getByTestId("confirm-command").click();
  await expect(page.getByText(/Manual import remains available/i)).toBeVisible();
  expectNoRuntimeErrors(diagnostics);
});
