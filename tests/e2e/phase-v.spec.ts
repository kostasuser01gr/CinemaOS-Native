// Phase V: Runtime Diagnostics Panel — tests 329–358
// Tests verify 3 Rust diagnostics commands (via mock backend), 4 store actions,
// and 6 UI testids. All tests run against the in-browser mock backend.

import { test, expect, expectNoRuntimeErrors } from "./fixtures";

// ─────────────────────────────────────────────────────────────────────────────
// 329. run_runtime_diagnostics inserts an event and returns array
// ─────────────────────────────────────────────────────────────────────────────
test("329: run_runtime_diagnostics returns array with at least one event", async ({ page, diagnostics }) => {
  await page.goto("/");
  const result = await page.evaluate(async () => {
    const { mockInvoke } = await import("/src/store/mockBackend.ts");
    const rows = await mockInvoke("run_runtime_diagnostics", {
      projectId: "cinemaos-native",
    }) as unknown[];
    return { isArray: Array.isArray(rows), length: rows.length };
  });
  expect(result.isArray).toBe(true);
  expect(result.length).toBeGreaterThan(0);
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 330. run_runtime_diagnostics event has required fields
// ─────────────────────────────────────────────────────────────────────────────
test("330: run_runtime_diagnostics event has level, category, message", async ({ page, diagnostics }) => {
  await page.goto("/");
  const result = await page.evaluate(async () => {
    const { mockInvoke } = await import("/src/store/mockBackend.ts");
    const rows = await mockInvoke("run_runtime_diagnostics", {
      projectId: "cinemaos-native",
    }) as Record<string, unknown>[];
    const first = rows[0] ?? {};
    return { level: first.level, category: first.category, message: first.message };
  });
  expect(typeof result.level).toBe("string");
  expect(typeof result.category).toBe("string");
  expect(typeof result.message).toBe("string");
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 331. export_diagnostics_report returns redacted: true
// ─────────────────────────────────────────────────────────────────────────────
test("331: export_diagnostics_report returns redacted: true", async ({ page, diagnostics }) => {
  await page.goto("/");
  const result = await page.evaluate(async () => {
    const { mockInvoke } = await import("/src/store/mockBackend.ts");
    const report = await mockInvoke("export_diagnostics_report", {
      projectId: "cinemaos-native",
    }) as Record<string, unknown>;
    return { redacted: report.redacted, hasEvents: Array.isArray(report.events) };
  });
  expect(result.redacted).toBe(true);
  expect(result.hasEvents).toBe(true);
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 332. export_diagnostics_report includes total_events
// ─────────────────────────────────────────────────────────────────────────────
test("332: export_diagnostics_report includes total_events", async ({ page, diagnostics }) => {
  await page.goto("/");
  const result = await page.evaluate(async () => {
    const { mockInvoke } = await import("/src/store/mockBackend.ts");
    const report = await mockInvoke("export_diagnostics_report", {
      projectId: "cinemaos-native",
    }) as Record<string, unknown>;
    return typeof report.total_events;
  });
  expect(result).toBe("number");
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 333. clear_diagnostics_events returns a number
// ─────────────────────────────────────────────────────────────────────────────
test("333: clear_diagnostics_events returns number", async ({ page, diagnostics }) => {
  await page.goto("/");
  const result = await page.evaluate(async () => {
    const { mockInvoke } = await import("/src/store/mockBackend.ts");
    const count = await mockInvoke("clear_diagnostics_events", {
      projectId: "cinemaos-native",
    });
    return typeof count;
  });
  expect(result).toBe("number");
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 334. clear_diagnostics_events empties the event list
// ─────────────────────────────────────────────────────────────────────────────
test("334: clear_diagnostics_events empties event list for project", async ({ page, diagnostics }) => {
  await page.goto("/");
  const result = await page.evaluate(async () => {
    const { mockInvoke } = await import("/src/store/mockBackend.ts");
    await mockInvoke("run_runtime_diagnostics", { projectId: "cinemaos-native" });
    await mockInvoke("clear_diagnostics_events", { projectId: "cinemaos-native" });
    const report = await mockInvoke("export_diagnostics_report", {
      projectId: "cinemaos-native",
    }) as Record<string, unknown>;
    return (report.events as unknown[]).length;
  });
  expect(result).toBe(0);
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// Store-level tests (335–344)
// ─────────────────────────────────────────────────────────────────────────────

// ─────────────────────────────────────────────────────────────────────────────
// 335. store.runDiagnostics populates diagnosticsEvents
// ─────────────────────────────────────────────────────────────────────────────
test("335: store.runDiagnostics populates diagnosticsEvents", async ({ page, diagnostics }) => {
  await page.goto("/");
  await page.waitForFunction(() => !!(globalThis as unknown as Record<string, unknown>).__cinemaInvokeReady);
  const result = await page.evaluate(async () => {
    const { useStore } = await import("/src/store/index.ts");
    const store = useStore.getState();
    await store.loadProject("cinemaos-native");
    const events = await store.runDiagnostics("cinemaos-native");
    return { isArray: Array.isArray(events), storeLen: useStore.getState().diagnosticsEvents.length };
  });
  expect(result.isArray).toBe(true);
  expect(result.storeLen).toBeGreaterThan(0);
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 336. store.exportDiagnosticsReport populates diagnosticsReport
// ─────────────────────────────────────────────────────────────────────────────
test("336: store.exportDiagnosticsReport populates diagnosticsReport", async ({ page, diagnostics }) => {
  await page.goto("/");
  await page.waitForFunction(() => !!(globalThis as unknown as Record<string, unknown>).__cinemaInvokeReady);
  const result = await page.evaluate(async () => {
    const { useStore } = await import("/src/store/index.ts");
    const store = useStore.getState();
    await store.loadProject("cinemaos-native");
    const report = await store.exportDiagnosticsReport("cinemaos-native");
    return { redacted: report?.redacted, storeHas: useStore.getState().diagnosticsReport !== null };
  });
  expect(result.redacted).toBe(true);
  expect(result.storeHas).toBe(true);
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 337. store.clearDiagnosticsEvents resets diagnosticsEvents to []
// ─────────────────────────────────────────────────────────────────────────────
test("337: store.clearDiagnosticsEvents resets diagnosticsEvents", async ({ page, diagnostics }) => {
  await page.goto("/");
  await page.waitForFunction(() => !!(globalThis as unknown as Record<string, unknown>).__cinemaInvokeReady);
  const result = await page.evaluate(async () => {
    const { useStore } = await import("/src/store/index.ts");
    const store = useStore.getState();
    await store.loadProject("cinemaos-native");
    await store.runDiagnostics("cinemaos-native");
    await store.clearDiagnosticsEvents("cinemaos-native");
    return useStore.getState().diagnosticsEvents.length;
  });
  expect(result).toBe(0);
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 338. store.setDiagnosticsMessage updates diagnosticsMessage
// ─────────────────────────────────────────────────────────────────────────────
test("338: store.setDiagnosticsMessage updates state", async ({ page, diagnostics }) => {
  await page.goto("/");
  await page.waitForFunction(() => !!(globalThis as unknown as Record<string, unknown>).__cinemaInvokeReady);
  const result = await page.evaluate(async () => {
    const { useStore } = await import("/src/store/index.ts");
    useStore.getState().setDiagnosticsMessage("test-msg-phase-v");
    return useStore.getState().diagnosticsMessage;
  });
  expect(result).toBe("test-msg-phase-v");
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 339. initial diagnosticsEvents is empty array
// ─────────────────────────────────────────────────────────────────────────────
test("339: initial diagnosticsEvents is empty array", async ({ page, diagnostics }) => {
  await page.goto("/");
  await page.waitForFunction(() => !!(globalThis as unknown as Record<string, unknown>).__cinemaInvokeReady);
  const result = await page.evaluate(async () => {
    const { useStore } = await import("/src/store/index.ts");
    return Array.isArray(useStore.getState().diagnosticsEvents);
  });
  expect(result).toBe(true);
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 340. initial diagnosticsReport is null
// ─────────────────────────────────────────────────────────────────────────────
test("340: initial diagnosticsReport is null", async ({ page, diagnostics }) => {
  await page.goto("/");
  await page.waitForFunction(() => !!(globalThis as unknown as Record<string, unknown>).__cinemaInvokeReady);
  const result = await page.evaluate(async () => {
    const { useStore } = await import("/src/store/index.ts");
    return useStore.getState().diagnosticsReport;
  });
  expect(result).toBeNull();
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// UI / testid tests (341–358)
// ─────────────────────────────────────────────────────────────────────────────

// ─────────────────────────────────────────────────────────────────────────────
// 341. diagnostics-panel is visible
// ─────────────────────────────────────────────────────────────────────────────
test("341: diagnostics-panel is present and visible", async ({ page, diagnostics }) => {
  await page.goto("/");
  await page.waitForSelector('[data-testid="diagnostics-panel"]');
  await expect(page.locator('[data-testid="diagnostics-panel"]')).toBeVisible();
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 342. btn-run-diagnostics is visible
// ─────────────────────────────────────────────────────────────────────────────
test("342: btn-run-diagnostics is visible", async ({ page, diagnostics }) => {
  await page.goto("/");
  await page.waitForSelector('[data-testid="btn-run-diagnostics"]');
  await expect(page.locator('[data-testid="btn-run-diagnostics"]')).toBeVisible();
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 343. btn-export-diagnostics-report is visible
// ─────────────────────────────────────────────────────────────────────────────
test("343: btn-export-diagnostics-report is visible", async ({ page, diagnostics }) => {
  await page.goto("/");
  await page.waitForSelector('[data-testid="btn-export-diagnostics-report"]');
  await expect(page.locator('[data-testid="btn-export-diagnostics-report"]')).toBeVisible();
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 344. btn-clear-diagnostics-events is visible
// ─────────────────────────────────────────────────────────────────────────────
test("344: btn-clear-diagnostics-events is visible", async ({ page, diagnostics }) => {
  await page.goto("/");
  await page.waitForSelector('[data-testid="btn-clear-diagnostics-events"]');
  await expect(page.locator('[data-testid="btn-clear-diagnostics-events"]')).toBeVisible();
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 345. diagnostics-event-list is visible
// ─────────────────────────────────────────────────────────────────────────────
test("345: diagnostics-event-list is visible", async ({ page, diagnostics }) => {
  await page.goto("/");
  await page.waitForSelector('[data-testid="diagnostics-event-list"]');
  await expect(page.locator('[data-testid="diagnostics-event-list"]')).toBeVisible();
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 346. diagnostics-msg is visible
// ─────────────────────────────────────────────────────────────────────────────
test("346: diagnostics-msg is visible", async ({ page, diagnostics }) => {
  await page.goto("/");
  await page.waitForSelector('[data-testid="diagnostics-msg"]');
  await expect(page.locator('[data-testid="diagnostics-msg"]')).toBeVisible();
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 347. btn-run-diagnostics click populates event list
// ─────────────────────────────────────────────────────────────────────────────
test("347: btn-run-diagnostics click populates diagnostics-event-list", async ({ page, diagnostics }) => {
  await page.goto("/");
  await page.waitForSelector('[data-testid="btn-run-diagnostics"]');
  await page.click('[data-testid="btn-run-diagnostics"]');
  await page.waitForFunction(() => {
    const el = document.querySelector('[data-testid="diagnostics-event-list"]');
    return el !== null && el.children.length > 0;
  });
  const count = await page.evaluate(() => {
    const el = document.querySelector('[data-testid="diagnostics-event-list"]');
    return el ? el.children.length : 0;
  });
  expect(count).toBeGreaterThan(0);
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 348. btn-run-diagnostics updates diagnostics-msg
// ─────────────────────────────────────────────────────────────────────────────
test("348: btn-run-diagnostics updates diagnostics-msg text", async ({ page, diagnostics }) => {
  await page.goto("/");
  await page.waitForSelector('[data-testid="btn-run-diagnostics"]');
  await page.click('[data-testid="btn-run-diagnostics"]');
  await page.waitForFunction(() => {
    const el = document.querySelector('[data-testid="diagnostics-msg"]');
    return el !== null && (el.textContent ?? "").includes("event");
  });
  const text = await page.locator('[data-testid="diagnostics-msg"]').textContent();
  expect(text).toMatch(/event/i);
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 349. btn-export-diagnostics-report click updates diagnostics-msg
// ─────────────────────────────────────────────────────────────────────────────
test("349: btn-export-diagnostics-report click updates diagnostics-msg", async ({ page, diagnostics }) => {
  await page.goto("/");
  await page.waitForSelector('[data-testid="btn-export-diagnostics-report"]');
  await page.click('[data-testid="btn-export-diagnostics-report"]');
  await page.waitForFunction(() => {
    const el = document.querySelector('[data-testid="diagnostics-msg"]');
    return el !== null && (el.textContent ?? "").length > 0 && (el.textContent ?? "") !== "diagnostics ready";
  });
  const text = await page.locator('[data-testid="diagnostics-msg"]').textContent();
  expect(text).toBeTruthy();
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 350. btn-clear-diagnostics-events clears event list after run
// ─────────────────────────────────────────────────────────────────────────────
test("350: btn-clear-diagnostics-events clears event list", async ({ page, diagnostics }) => {
  await page.goto("/");
  await page.waitForSelector('[data-testid="btn-run-diagnostics"]');
  await page.click('[data-testid="btn-run-diagnostics"]');
  await page.waitForFunction(() => {
    const el = document.querySelector('[data-testid="diagnostics-event-list"]');
    return el !== null && el.children.length > 0;
  });
  await page.click('[data-testid="btn-clear-diagnostics-events"]');
  await page.waitForFunction(() => {
    const el = document.querySelector('[data-testid="diagnostics-event-list"]');
    return el !== null && el.children.length === 0;
  });
  const count = await page.evaluate(() => {
    const el = document.querySelector('[data-testid="diagnostics-event-list"]');
    return el ? el.children.length : -1;
  });
  expect(count).toBe(0);
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 351–358: diagnostics-panel coexists with native-bridge-status
// ─────────────────────────────────────────────────────────────────────────────
test("351: diagnostics-panel and native-bridge-status both visible", async ({ page, diagnostics }) => {
  await page.goto("/");
  await page.waitForSelector('[data-testid="diagnostics-panel"]');
  await page.waitForSelector('[data-testid="native-bridge-status"]');
  await expect(page.locator('[data-testid="diagnostics-panel"]')).toBeVisible();
  await expect(page.locator('[data-testid="native-bridge-status"]')).toBeVisible();
  expectNoRuntimeErrors(diagnostics);
});

test("352: diagnostics-panel has exactly one btn-run-diagnostics", async ({ page, diagnostics }) => {
  await page.goto("/");
  await page.waitForSelector('[data-testid="diagnostics-panel"]');
  const count = await page.locator('[data-testid="btn-run-diagnostics"]').count();
  expect(count).toBe(1);
  expectNoRuntimeErrors(diagnostics);
});

test("353: diagnostics-panel has exactly one btn-export-diagnostics-report", async ({ page, diagnostics }) => {
  await page.goto("/");
  await page.waitForSelector('[data-testid="diagnostics-panel"]');
  const count = await page.locator('[data-testid="btn-export-diagnostics-report"]').count();
  expect(count).toBe(1);
  expectNoRuntimeErrors(diagnostics);
});

test("354: diagnostics-panel has exactly one btn-clear-diagnostics-events", async ({ page, diagnostics }) => {
  await page.goto("/");
  await page.waitForSelector('[data-testid="diagnostics-panel"]');
  const count = await page.locator('[data-testid="btn-clear-diagnostics-events"]').count();
  expect(count).toBe(1);
  expectNoRuntimeErrors(diagnostics);
});

test("355: diagnostics-msg default text is not empty", async ({ page, diagnostics }) => {
  await page.goto("/");
  await page.waitForSelector('[data-testid="diagnostics-msg"]');
  const text = await page.locator('[data-testid="diagnostics-msg"]').textContent();
  expect(text).toBeTruthy();
  expectNoRuntimeErrors(diagnostics);
});

test("356: multiple run_runtime_diagnostics calls accumulate events", async ({ page, diagnostics }) => {
  await page.goto("/");
  const result = await page.evaluate(async () => {
    const { mockInvoke } = await import("/src/store/mockBackend.ts");
    await mockInvoke("clear_diagnostics_events", { projectId: "cinemaos-native" });
    await mockInvoke("run_runtime_diagnostics", { projectId: "cinemaos-native" });
    await mockInvoke("run_runtime_diagnostics", { projectId: "cinemaos-native" });
    const rows = await mockInvoke("run_runtime_diagnostics", { projectId: "cinemaos-native" }) as unknown[];
    return rows.length;
  });
  expect(result).toBeGreaterThanOrEqual(3);
  expectNoRuntimeErrors(diagnostics);
});

test("357: export_diagnostics_report has project_id field", async ({ page, diagnostics }) => {
  await page.goto("/");
  const result = await page.evaluate(async () => {
    const { mockInvoke } = await import("/src/store/mockBackend.ts");
    const report = await mockInvoke("export_diagnostics_report", {
      projectId: "cinemaos-native",
    }) as Record<string, unknown>;
    return report.project_id;
  });
  expect(result).toBe("cinemaos-native");
  expectNoRuntimeErrors(diagnostics);
});

test("358: diagnostics events are project-scoped", async ({ page, diagnostics }) => {
  await page.goto("/");
  const result = await page.evaluate(async () => {
    const { mockInvoke } = await import("/src/store/mockBackend.ts");
    await mockInvoke("clear_diagnostics_events", { projectId: "project-a" });
    await mockInvoke("clear_diagnostics_events", { projectId: "project-b" });
    await mockInvoke("run_runtime_diagnostics", { projectId: "project-a" });
    await mockInvoke("run_runtime_diagnostics", { projectId: "project-a" });
    await mockInvoke("run_runtime_diagnostics", { projectId: "project-b" });
    const rptA = await mockInvoke("export_diagnostics_report", { projectId: "project-a" }) as Record<string, unknown>;
    const rptB = await mockInvoke("export_diagnostics_report", { projectId: "project-b" }) as Record<string, unknown>;
    return { a: (rptA.events as unknown[]).length, b: (rptB.events as unknown[]).length };
  });
  expect(result.a).toBe(2);
  expect(result.b).toBe(1);
  expectNoRuntimeErrors(diagnostics);
});
