import { test as base, expect, type Page } from "@playwright/test";
import { mkdir, writeFile } from "node:fs/promises";

type Diagnostics = {
  consoleErrors: string[];
  pageErrors: string[];
  networkErrors: string[];
};

export const test = base.extend<{ diagnostics: Diagnostics }>({
  diagnostics: [async ({ page }, use, testInfo) => {
    const diagnostics: Diagnostics = {
      consoleErrors: [],
      pageErrors: [],
      networkErrors: [],
    };

    page.on("console", (message) => {
      if (message.type() === "error") diagnostics.consoleErrors.push(message.text());
    });
    page.on("pageerror", (error) => diagnostics.pageErrors.push(error.stack ?? error.message));
    page.on("requestfailed", (request) => {
      diagnostics.networkErrors.push(`${request.method()} ${request.url()} ${request.failure()?.errorText ?? "failed"}`);
    });
    page.on("response", (response) => {
      if (response.status() >= 400) diagnostics.networkErrors.push(`${response.status()} ${response.url()}`);
    });

    await use(diagnostics);

    await testInfo.attach("runtime-errors", {
      body: JSON.stringify(diagnostics, null, 2),
      contentType: "application/json",
    });

    if (testInfo.status !== testInfo.expectedStatus) {
      const artifactDir = testInfo.outputPath("inspection");
      await mkdir(artifactDir, { recursive: true });
      await writeFile(`${artifactDir}/dom.html`, await page.content(), "utf8");
      const aria = await page.locator("body").ariaSnapshot().catch(() => "ARIA snapshot unavailable");
      await writeFile(`${artifactDir}/accessibility.yml`, aria, "utf8");
    }
  }, { auto: true }],
});

export { expect };

export async function submitCommand(page: Page, command: string) {
  const input = page.getByTestId("command-input");
  await input.fill(command);
  await page.getByTestId("run-command").click();
}

export function expectNoRuntimeErrors(diagnostics: Diagnostics) {
  expect(diagnostics.consoleErrors, "console errors").toEqual([]);
  expect(diagnostics.pageErrors, "page errors").toEqual([]);
  expect(diagnostics.networkErrors, "network errors").toEqual([]);
}
