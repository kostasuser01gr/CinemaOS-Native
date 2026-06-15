import { test, expect, expectNoRuntimeErrors, submitCommand } from "./fixtures";

test("runs final render through completion and updates QA", async ({ page, diagnostics }) => {
  await page.goto("/");
  await expect(page.getByTestId("qa-status")).toContainText("0%");

  await submitCommand(page, "/render-final");
  await page.getByTestId("confirm-command").click();
  await expect(page.getByTestId("render-job")).toContainText("Final Submission");
  await expect(page.getByTestId("render-job")).toContainText("done", { timeout: 10_000 });
  await expect(page.getByTestId("render-job")).toContainText("simulated_render");

  await submitCommand(page, "/run-qa");
  await expect(page.getByRole("heading", { name: "QA Engine" })).toBeVisible();
  await expect(page.getByTestId("qa-score")).toContainText("54%");
  await expect(page.getByTestId("qa-status")).toContainText("54%");
  await expect(page.getByText("Final render used real files")).toBeVisible();
  await expect(page.getByText("simulated_render", { exact: true })).toBeVisible();
  expectNoRuntimeErrors(diagnostics);
});
