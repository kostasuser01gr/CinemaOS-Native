import { test, expect, expectNoRuntimeErrors } from "./fixtures";

test("boots without a blank screen and exposes health state", async ({ page, diagnostics }) => {
  await page.goto("/");

  await expect(page.getByTestId("app-shell")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Command Center" })).toBeVisible();
  await expect(page.getByText("5/12", { exact: true })).toBeVisible();
  await expect(page.getByTestId("db-status")).toContainText("DB");
  await expect(page.getByTestId("ffmpeg-status")).toContainText("FFmpeg");
  await expect(page.getByTestId("command-input")).toBeVisible();

  const box = await page.getByTestId("app-shell").boundingBox();
  expect(box?.width ?? 0).toBeGreaterThan(1000);
  expect(box?.height ?? 0).toBeGreaterThan(700);
  expectNoRuntimeErrors(diagnostics);
});
