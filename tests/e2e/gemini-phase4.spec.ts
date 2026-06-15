import { test, expect, expectNoRuntimeErrors, submitCommand } from "./fixtures";

test("shows persisted route detection states including manual fallbacks", async ({ page, diagnostics }) => {
  await page.goto("/");
  await expect(page.getByText("gemini text", { exact: true })).toBeVisible();
  await expect(page.getByText("gemini structured json", { exact: true })).toBeVisible();
  await expect(page.getByText("manual_fallback")).toHaveCount(2);
  expectNoRuntimeErrors(diagnostics);
});

test("runs mocked Gemini prompt generation and accepts natural-language suggestions", async ({ page, diagnostics }) => {
  await page.goto("/");
  await submitCommand(page, "generate production prompts for every shot");
  await expect(page.getByTestId("command-confirmation")).toContainText("/generate-prompts");
  await page.getByTestId("confirm-command").click();
  await expect(page.getByText(/Gemini completed prompts\.generate: 12 records updated/)).toBeVisible();
  const logs = await page.evaluate(async () => {
    const api = await import("/src/commands/index.ts");
    return api.system.loadLogs("last_fare_ep1");
  });
  expect(logs).toEqual(expect.arrayContaining([
    expect.objectContaining({ command: "prompts.generate" }),
  ]));
  expectNoRuntimeErrors(diagnostics);
});

test("keeps state unchanged on invalid JSON and offers manual fallback", async ({ page, diagnostics }) => {
  await page.goto("/");
  await submitCommand(page, "/generate-prompts --invalid-json");
  await page.getByTestId("confirm-command").click();
  await expect(page.getByText(/Project state is unchanged/)).toBeVisible();
  await expect(page.getByText(/Manual import remains available/)).toBeVisible();

  await submitCommand(page, "/generate-prompts --route-unavailable");
  await page.getByTestId("confirm-command").click();
  await expect(page.getByText(/Use manual prompt mode/)).toBeVisible();
  expectNoRuntimeErrors(diagnostics);
});
