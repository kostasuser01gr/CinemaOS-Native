import { test, expect, expectNoRuntimeErrors } from "./fixtures";

// Playwright traces include fill() values and password-field snapshots.
// Keep secret entry untraced; non-secret Gemini flows remain traced.
test.use({ trace: "off" });

test("saves, tests, rotates, and deletes a Gemini key without rendering it", async ({ page, diagnostics }) => {
  const first = crypto.randomUUID();
  const rotated = crypto.randomUUID();
  await page.goto("/");
  const input = page.getByTestId("gemini-key-input");
  await input.fill(first);
  await page.getByTestId("save-gemini-key").click();

  await expect(page.getByTestId("gemini-key-status")).toHaveText("saved");
  await expect(input).toHaveValue("");
  await expect(page.locator("body")).not.toContainText(first);

  await page.getByTestId("test-gemini-key").click();
  await expect(page.getByTestId("gemini-key-status")).toHaveText("available");
  await expect(page.getByTestId("gemini-key-message")).toContainText("valid");

  page.once("dialog", (dialog) => dialog.accept());
  await page.getByTestId("live-gemini-smoke").click();
  await expect(page.getByTestId("gemini-key-message")).toContainText("structured JSON live smoke OK");

  await input.fill(rotated);
  await page.getByTestId("save-gemini-key").click();
  await expect(input).toHaveValue("");
  await expect(page.locator("body")).not.toContainText(rotated);

  await page.getByTestId("delete-gemini-key").click();
  await expect(page.getByTestId("gemini-key-status")).toHaveText("missing");
  const logs = await page.evaluate(async () => {
    const api = await import("/src/commands/index.ts");
    return api.system.loadLogs("last_fare_ep1");
  });
  expect(JSON.stringify(logs)).not.toContain(first);
  expect(JSON.stringify(logs)).not.toContain(rotated);
  expectNoRuntimeErrors(diagnostics);
});
