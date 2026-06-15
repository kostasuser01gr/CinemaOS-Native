// phase-e.spec.ts — Phase E tests: Live Acceptance + Release Hardening.
// All tests run against the browser mock backend — live scripts are OPT-IN only.
// Tests 54–64.

import { test, expect, expectNoRuntimeErrors } from "./fixtures";

// ---------------------------------------------------------------------------
// 54. export_debug_bundle returns valid bundle structure
// ---------------------------------------------------------------------------

test("export_debug_bundle returns a valid bundle result in mock mode", async ({ page, diagnostics }) => {
  await page.goto("/");

  const result = await page.evaluate(async () => {
    const { mockInvoke } = await import("/src/store/mockBackend.ts");
    return mockInvoke("export_debug_bundle", {});
  });

  expect(result).toBeTruthy();
  expect(typeof (result as any).bundle_path).toBe("string");
  expect((result as any).bundle_path.length).toBeGreaterThan(0);
  expect(Array.isArray((result as any).included)).toBe(true);
  expect(typeof (result as any).table_counts).toBe("object");
  expect(typeof (result as any).env_versions).toBe("object");

  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 55. Debug bundle included list has all 9 required sections
// ---------------------------------------------------------------------------

test("Debug bundle included list has all 9 required sections", async ({ page, diagnostics }) => {
  await page.goto("/");

  const result = await page.evaluate(async () => {
    const { mockInvoke } = await import("/src/store/mockBackend.ts");
    return mockInvoke("export_debug_bundle", {});
  });

  const included: string[] = (result as any).included;
  expect(included.length).toBeGreaterThanOrEqual(9);

  const requiredSections = [
    "app_logs.json",
    "table_counts.json",
    "qa_report.json",
    "security_audit.json",
    "cost_audit.json",
    "workflow_nodes.json",
    "delivery_status.json",
    "env_versions.json",
    "REDACTION_NOTE.txt",
  ];
  for (const section of requiredSections) {
    expect(included.some((s) => s.includes(section.replace(".json", "").replace(".txt", "")))).toBe(true);
  }

  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 56. Debug bundle JSON contains no raw token patterns
// ---------------------------------------------------------------------------

test("Debug bundle result JSON contains no raw token patterns", async ({ page, diagnostics }) => {
  await page.goto("/");

  const result = await page.evaluate(async () => {
    const { mockInvoke } = await import("/src/store/mockBackend.ts");
    return mockInvoke("export_debug_bundle", {});
  });

  const serialized = JSON.stringify(result);
  expect(serialized).not.toContain("ya29.");
  expect(serialized).not.toContain("AIza");
  // Check that the string "refresh_token" does not appear as a value (key names are OK in type defs)
  expect(serialized).not.toMatch(/"refresh_token"\s*:\s*"[^"]{10,}"/);

  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 57. Debug bundle table_counts has entries for key tables
// ---------------------------------------------------------------------------

test("Debug bundle table_counts has entries for at least 10 key tables", async ({ page, diagnostics }) => {
  await page.goto("/");

  const result = await page.evaluate(async () => {
    const { mockInvoke } = await import("/src/store/mockBackend.ts");
    return mockInvoke("export_debug_bundle", {});
  });

  const counts = (result as any).table_counts as Record<string, number>;
  const keys = Object.keys(counts);
  expect(keys.length).toBeGreaterThanOrEqual(10);

  const expectedTables = ["projects", "shots", "render_jobs", "delivery_packs", "command_logs"];
  for (const t of expectedTables) {
    expect(Object.prototype.hasOwnProperty.call(counts, t)).toBe(true);
  }

  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 58. Debug bundle env_versions has expected keys
// ---------------------------------------------------------------------------

test("Debug bundle env_versions has cinemaos_version, tauri, and db_mode keys", async ({ page, diagnostics }) => {
  await page.goto("/");

  const result = await page.evaluate(async () => {
    const { mockInvoke } = await import("/src/store/mockBackend.ts");
    return mockInvoke("export_debug_bundle", {});
  });

  const env = (result as any).env_versions as Record<string, string>;
  expect(typeof env.cinemaos_version).toBe("string");
  expect(env.cinemaos_version.length).toBeGreaterThan(0);
  expect(typeof env.tauri).toBe("string");
  expect(typeof env.db_mode).toBe("string");
  expect(env.db_mode).toContain("SQLite");

  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 59. live_gemini_check always requires_confirm in mock
// ---------------------------------------------------------------------------

test("live_gemini_check always returns requires_confirm: true", async ({ page, diagnostics }) => {
  await page.goto("/");

  const result = await page.evaluate(async () => {
    const { mockInvoke } = await import("/src/store/mockBackend.ts");
    return mockInvoke("live_gemini_check", {});
  });

  expect((result as any).requires_confirm).toBe(true);
  expect(typeof (result as any).description).toBe("string");
  expect((result as any).description).toContain("--confirm");
  expect(Array.isArray((result as any).blockers)).toBe(true);

  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 60. live_drive_check always requires_confirm in mock
// ---------------------------------------------------------------------------

test("live_drive_check always returns requires_confirm: true", async ({ page, diagnostics }) => {
  await page.goto("/");

  const result = await page.evaluate(async () => {
    const { mockInvoke } = await import("/src/store/mockBackend.ts");
    return mockInvoke("live_drive_check", {});
  });

  expect((result as any).requires_confirm).toBe(true);
  expect(typeof (result as any).description).toBe("string");
  expect((result as any).description).toContain("--confirm");
  expect(Array.isArray((result as any).blockers)).toBe(true);

  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 61. Security audit regression: 9 checks, all passing
// ---------------------------------------------------------------------------

test("Security audit regression: still returns 9 checks, all passing", async ({ page, diagnostics }) => {
  await page.goto("/");

  const result = await page.evaluate(async () => {
    const { mockInvoke } = await import("/src/store/mockBackend.ts");
    return mockInvoke("audit_security", {});
  });

  const r = result as any;
  expect(r.passed).toBe(true);
  expect(r.checks_total).toBe(9);
  expect(r.checks_passed).toBe(9);
  expect(r.findings.length).toBe(9);
  expect(r.findings.every((f: any) => f.passed === true)).toBe(true);

  // No token patterns in any finding detail
  const serialized = JSON.stringify(r.findings);
  expect(serialized).not.toContain("ya29.");
  expect(serialized).not.toContain("AIza");

  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 62. Cost audit regression: valid budget structure
// ---------------------------------------------------------------------------

test("Cost audit regression: returns valid budget_credits > 0", async ({ page, diagnostics }) => {
  await page.goto("/");

  const result = await page.evaluate(async () => {
    const { mockInvoke } = await import("/src/store/mockBackend.ts");
    return mockInvoke("audit_cost", { projectId: "last_fare_ep1" });
  });

  const r = result as any;
  expect(typeof r.budget_credits).toBe("number");
  expect(r.budget_credits).toBeGreaterThan(0);
  expect(typeof r.remaining_budget).toBe("number");
  expect(r.remaining_budget).toBeGreaterThanOrEqual(0);
  expect(typeof r.confirmed_credits).toBe("number");

  // No token leakage in cost audit response
  const serialized = JSON.stringify(r);
  expect(serialized).not.toContain("ya29.");
  expect(serialized).not.toContain("AIza");

  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 63. Audit Center UI shows 9 security findings
// ---------------------------------------------------------------------------

test("Audit Center UI shows 9 security findings after running security audit", async ({ page, diagnostics }) => {
  await page.goto("/");
  await page.getByTestId("nav-audit").click();

  await page.getByTestId("btn-security-audit").click();
  await expect(page.getByTestId("security-audit-result")).toBeVisible();

  // Verify the passed/total count shows 9/9
  const auditText = await page.getByTestId("security-audit-result").textContent();
  expect(auditText).toContain("9");

  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 64. Delivery tests still pass after Phase E changes
// ---------------------------------------------------------------------------

test("Delivery Center still functional after Phase E changes", async ({ page, diagnostics }) => {
  await page.goto("/");
  await page.getByTestId("nav-delivery").click();

  // Panel still renders
  await expect(page.getByTestId("delivery-panel")).toBeVisible();

  // Build still works
  await page.getByTestId("btn-build-delivery-pack").click();
  await expect(page.getByTestId("delivery-pack-version")).toBeVisible();

  // Drive disconnected state still shows manual fallback
  await expect(page.getByTestId("drive-manual-fallback")).toBeVisible();

  // export_debug_bundle still works alongside delivery commands
  const bundleResult = await page.evaluate(async () => {
    const { mockInvoke } = await import("/src/store/mockBackend.ts");
    return mockInvoke("export_debug_bundle", {});
  });
  expect((bundleResult as any).included.length).toBeGreaterThanOrEqual(9);

  expectNoRuntimeErrors(diagnostics);
});
