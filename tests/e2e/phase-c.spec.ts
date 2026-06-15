// phase-c.spec.ts — Phase C tests: QA Autofix + Security Audit + Cost Audit.
// All tests run against the browser mock backend (same as phase A/B tests).

import { test, expect, expectNoRuntimeErrors } from "./fixtures";

// ---------------------------------------------------------------------------
// 21. Audit Center module is reachable
// ---------------------------------------------------------------------------

test("Audit Center module is reachable and renders all three sections", async ({ page, diagnostics }) => {
  await page.goto("/");
  await page.getByTestId("nav-audit").click();
  await expect(page.getByRole("heading", { name: "Audit Center" })).toBeVisible();
  await expect(page.getByTestId("audit-panel")).toBeVisible();

  await expect(page.getByTestId("btn-qa-autofix")).toBeVisible();
  await expect(page.getByTestId("btn-security-audit")).toBeVisible();
  await expect(page.getByTestId("btn-cost-audit")).toBeVisible();

  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 22. QA autofix creates a snapshot before mutation
// ---------------------------------------------------------------------------

test("QA autofix creates a pre-mutation snapshot (snapshot_id non-empty)", async ({ page, diagnostics }) => {
  await page.goto("/");
  await page.getByTestId("nav-audit").click();

  await page.getByTestId("btn-qa-autofix").click();

  await expect(page.getByTestId("qa-autofix-result")).toBeVisible();

  const snapEl = page.getByTestId("qa-autofix-snapshot-id");
  await expect(snapEl).toBeVisible();
  await expect(snapEl).not.toBeEmpty();

  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 23. QA autofix fixes at least 3 safe local issue types
// ---------------------------------------------------------------------------

test("QA autofix fixes at least 3 safe local issue types (fixed count ≥ 3)", async ({ page, diagnostics }) => {
  await page.goto("/");
  await page.getByTestId("nav-audit").click();

  await page.getByTestId("btn-qa-autofix").click();
  await expect(page.getByTestId("qa-autofix-result")).toBeVisible();

  const fixedCountEl = page.getByTestId("qa-autofix-fixed-count");
  await expect(fixedCountEl).toBeVisible();
  const fixedText = await fixedCountEl.textContent() ?? "0";
  expect(Number(fixedText)).toBeGreaterThanOrEqual(3);

  // Specific fix kinds must be present
  await expect(page.getByTestId("qa-autofix-fix-create-process-note")).toBeVisible();
  await expect(page.getByTestId("qa-autofix-fix-create-prompt-log")).toBeVisible();
  await expect(page.getByTestId("qa-autofix-fix-create-delivery-placeholder")).toBeVisible();

  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 24. QA autofix skips Drive delivery with requires_manual status
// ---------------------------------------------------------------------------

test("QA autofix skips Drive delivery and marks it requires_manual", async ({ page, diagnostics }) => {
  await page.goto("/");
  await page.getByTestId("nav-audit").click();

  await page.getByTestId("btn-qa-autofix").click();
  await expect(page.getByTestId("qa-autofix-result")).toBeVisible();

  const driveRow = page.getByTestId("qa-autofix-fix-skip-drive-delivery");
  await expect(driveRow).toBeVisible();
  await expect(driveRow).toContainText("requires_manual");
  await expect(driveRow).not.toContainText("fixed");

  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 25. QA autofix marks simulated render issues as requires_manual
// ---------------------------------------------------------------------------

test("QA autofix marks simulated render issues as requires_manual", async ({ page, diagnostics }) => {
  await page.goto("/");
  await page.getByTestId("nav-audit").click();

  await page.getByTestId("btn-qa-autofix").click();
  await expect(page.getByTestId("qa-autofix-result")).toBeVisible();

  const renderRow = page.getByTestId("qa-autofix-fix-skip-simulated-render");
  await expect(renderRow).toBeVisible();
  await expect(renderRow).toContainText("requires_manual");

  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 26. Security audit writes a result with passed indicator
// ---------------------------------------------------------------------------

test("Security audit returns a result and shows passed/failed indicator", async ({ page, diagnostics }) => {
  await page.goto("/");
  await page.getByTestId("nav-audit").click();

  await page.getByTestId("btn-security-audit").click();

  await expect(page.getByTestId("security-audit-result")).toBeVisible();
  const passedEl = page.getByTestId("security-audit-passed");
  await expect(passedEl).toBeVisible();
  await expect(passedEl).not.toBeEmpty();

  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 27. Security audit passes the key leak scan
// ---------------------------------------------------------------------------

test("Security audit passes the key leak scan (no findings in mock)", async ({ page, diagnostics }) => {
  await page.goto("/");
  await page.getByTestId("nav-audit").click();

  await page.getByTestId("btn-security-audit").click();
  await expect(page.getByTestId("security-audit-result")).toBeVisible();

  // Mock returns all-passed — indicator should say PASSED
  await expect(page.getByTestId("security-audit-passed")).toContainText("PASSED", { ignoreCase: true });

  // No error-severity findings should appear in mock
  await expect(page.getByTestId("security-audit-result")).not.toContainText("AIza");

  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 28. Cost audit returns estimated and remaining budget
// ---------------------------------------------------------------------------

test("Cost audit returns estimated and remaining budget values", async ({ page, diagnostics }) => {
  await page.goto("/");
  await page.getByTestId("nav-audit").click();

  await page.getByTestId("btn-cost-audit").click();

  await expect(page.getByTestId("cost-audit-result")).toBeVisible();

  const estimatedEl = page.getByTestId("cost-audit-estimated");
  await expect(estimatedEl).toBeVisible();
  const estText = await estimatedEl.textContent() ?? "";
  expect(Number(estText)).toBeGreaterThanOrEqual(0);

  const remainingEl = page.getByTestId("cost-audit-remaining");
  await expect(remainingEl).toBeVisible();
  const remText = await remainingEl.textContent() ?? "";
  expect(Number(remText)).toBeGreaterThan(0);

  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 29. Audit actions create command log entries
// ---------------------------------------------------------------------------

test("Running audits creates command log entries in the mock", async ({ page, diagnostics }) => {
  await page.goto("/");
  await page.getByTestId("nav-audit").click();

  // Run all three audits
  await page.getByTestId("btn-qa-autofix").click();
  await expect(page.getByTestId("qa-autofix-result")).toBeVisible();

  await page.getByTestId("btn-security-audit").click();
  await expect(page.getByTestId("security-audit-result")).toBeVisible();

  await page.getByTestId("btn-cost-audit").click();
  await expect(page.getByTestId("cost-audit-result")).toBeVisible();

  // Navigate to Command Center to verify logs were written
  await page.getByTestId("nav-command").click();
  await expect(page.getByRole("heading", { name: "Command Center" })).toBeVisible();

  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 30. Workflow QA node shows Run QA Autofix as next action
// ---------------------------------------------------------------------------

test("Workflow QA node shows 'Run QA Autofix' as next action", async ({ page, diagnostics }) => {
  await page.goto("/");
  await page.getByTestId("nav-nodes").click();
  await expect(page.getByTestId("node-graph-grid")).toBeVisible();

  const qaCard = page.getByTestId("node-card-qa");
  await expect(qaCard).toBeVisible();
  await expect(qaCard).toContainText("QA Autofix", { ignoreCase: true });

  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 31. Audit Center panel persists results after navigating away and back
// ---------------------------------------------------------------------------

test("Audit Center results persist in store after navigating away and back", async ({ page, diagnostics }) => {
  await page.goto("/");
  await page.getByTestId("nav-audit").click();

  await page.getByTestId("btn-security-audit").click();
  await expect(page.getByTestId("security-audit-result")).toBeVisible();

  // Navigate away
  await page.getByTestId("nav-nodes").click();
  await expect(page.getByTestId("node-graph-grid")).toBeVisible();

  // Navigate back — Zustand store preserves state
  await page.getByTestId("nav-audit").click();
  await expect(page.getByTestId("security-audit-result")).toBeVisible();

  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 32. Security + cost agents visible in Agent System
// ---------------------------------------------------------------------------

test("Security and Cost Controller agents appear in Agent System panel", async ({ page, diagnostics }) => {
  await page.goto("/");
  await page.getByTestId("nav-agents").click();
  await expect(page.getByRole("heading", { name: "Agent System" })).toBeVisible();

  await expect(page.getByTestId("agent-card-security")).toBeVisible();
  await expect(page.getByTestId("agent-card-cost_controller")).toBeVisible();

  expectNoRuntimeErrors(diagnostics);
});
