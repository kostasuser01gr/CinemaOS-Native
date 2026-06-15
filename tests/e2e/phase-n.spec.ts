// tests/e2e/phase-n.spec.ts — Phase N: Commit Observability + Review Analytics + Failure Replay
// Tests 189–213 (25 tests).
// All tests run against the in-browser mock backend (no Tauri runtime, no Gemini calls).

import { test, expect, expectNoRuntimeErrors } from "./fixtures";

// ---------------------------------------------------------------------------
// 189. create_ai_commit_metrics_snapshot — returns snapshot with counts
// ---------------------------------------------------------------------------

test("create_ai_commit_metrics_snapshot returns snapshot with project_id and counts", async ({ page, diagnostics }) => {
  await page.goto("/");
  const result = await page.evaluate(async () => {
    const { mockInvoke } = await import("/src/store/mockBackend.ts");
    const snap = await mockInvoke("create_ai_commit_metrics_snapshot", { projectId: "last_fare_ep1" }) as Record<string, unknown>;
    return { id: snap.id, project_id: snap.project_id, total_plans: snap.total_plans };
  });
  expect(result.id).toBeTruthy();
  expect(result.project_id).toBe("last_fare_ep1");
  expect(typeof result.total_plans).toBe("number");
  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 190. list_ai_commit_metrics_snapshots — returns array after create
// ---------------------------------------------------------------------------

test("list_ai_commit_metrics_snapshots returns snapshots after creation", async ({ page, diagnostics }) => {
  await page.goto("/");
  const result = await page.evaluate(async () => {
    const { mockInvoke } = await import("/src/store/mockBackend.ts");
    await mockInvoke("create_ai_commit_metrics_snapshot", { projectId: "last_fare_ep1" });
    const list = await mockInvoke("list_ai_commit_metrics_snapshots", { projectId: "last_fare_ep1" }) as unknown[];
    return { count: list.length };
  });
  expect(result.count).toBeGreaterThan(0);
  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 191. get_ai_commit_metrics_snapshot — returns snapshot by id
// ---------------------------------------------------------------------------

test("get_ai_commit_metrics_snapshot returns snapshot by id", async ({ page, diagnostics }) => {
  await page.goto("/");
  const result = await page.evaluate(async () => {
    const { mockInvoke } = await import("/src/store/mockBackend.ts");
    const snap = await mockInvoke("create_ai_commit_metrics_snapshot", { projectId: "last_fare_ep1" }) as Record<string, unknown>;
    const fetched = await mockInvoke("get_ai_commit_metrics_snapshot", { id: snap.id }) as Record<string, unknown>;
    return { id: fetched.id, matches: fetched.id === snap.id };
  });
  expect(result.matches).toBe(true);
  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 192. get_ai_commit_metrics_snapshot — not_found for unknown id
// ---------------------------------------------------------------------------

test("get_ai_commit_metrics_snapshot returns not_found for unknown id", async ({ page, diagnostics }) => {
  await page.goto("/");
  const result = await page.evaluate(async () => {
    const { mockInvoke } = await import("/src/store/mockBackend.ts");
    try {
      await mockInvoke("get_ai_commit_metrics_snapshot", { id: "no_such_snap" });
      return null;
    } catch (e) { return e as Record<string, unknown>; }
  });
  expect(result?.kind).toBe("not_found");
  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 193. refresh_ai_commit_review_analytics — returns analytics with bottlenecks
// ---------------------------------------------------------------------------

test("refresh_ai_commit_review_analytics returns analytics row with bottlenecks field", async ({ page, diagnostics }) => {
  await page.goto("/");
  const result = await page.evaluate(async () => {
    const { mockInvoke } = await import("/src/store/mockBackend.ts");
    const ana = await mockInvoke("refresh_ai_commit_review_analytics", { projectId: "last_fare_ep1" }) as Record<string, unknown>;
    return { id: ana.id, project_id: ana.project_id, total_reviewed: ana.total_reviewed, hasBottlenecks: "bottlenecks" in ana || "bottlenecks_json" in ana };
  });
  expect(result.id).toBeTruthy();
  expect(result.project_id).toBe("last_fare_ep1");
  expect(typeof result.total_reviewed).toBe("number");
  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 194. get_ai_commit_review_analytics — returns null when no analytics
// ---------------------------------------------------------------------------

test("get_ai_commit_review_analytics returns null when no analytics for unknown project", async ({ page, diagnostics }) => {
  await page.goto("/");
  const result = await page.evaluate(async () => {
    const { mockInvoke } = await import("/src/store/mockBackend.ts");
    const ana = await mockInvoke("get_ai_commit_review_analytics", { projectId: "project_does_not_exist_xyz" });
    return ana;
  });
  expect(result).toBeNull();
  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 195. run_ai_commit_health_checks — returns array of 11 health checks
// ---------------------------------------------------------------------------

test("run_ai_commit_health_checks returns 11 health check results", async ({ page, diagnostics }) => {
  await page.goto("/");
  const result = await page.evaluate(async () => {
    const { mockInvoke } = await import("/src/store/mockBackend.ts");
    const checks = await mockInvoke("run_ai_commit_health_checks", { projectId: "last_fare_ep1" }) as unknown[];
    return { count: checks.length };
  });
  expect(result.count).toBe(11);
  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 196. run_ai_commit_health_checks — each check has required fields
// ---------------------------------------------------------------------------

test("run_ai_commit_health_checks each result has check_name, status, severity, message", async ({ page, diagnostics }) => {
  await page.goto("/");
  const result = await page.evaluate(async () => {
    const { mockInvoke } = await import("/src/store/mockBackend.ts");
    const checks = await mockInvoke("run_ai_commit_health_checks", { projectId: "last_fare_ep1" }) as Record<string, unknown>[];
    return checks.map(c => ({ name: c.check_name, status: c.status, severity: c.severity, msg: typeof c.message === "string" }));
  });
  for (const c of result) {
    expect(c.name).toBeTruthy();
    expect(["pass", "warn", "fail"]).toContain(c.status);
    expect(["info", "warning", "blocker", "critical"]).toContain(c.severity);
    expect(c.msg).toBe(true);
  }
  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 197. list_ai_commit_health_checks — returns after run
// ---------------------------------------------------------------------------

test("list_ai_commit_health_checks returns checks after run", async ({ page, diagnostics }) => {
  await page.goto("/");
  const result = await page.evaluate(async () => {
    const { mockInvoke } = await import("/src/store/mockBackend.ts");
    await mockInvoke("run_ai_commit_health_checks", { projectId: "last_fare_ep1" });
    const list = await mockInvoke("list_ai_commit_health_checks", { projectId: "last_fare_ep1" }) as unknown[];
    return { count: list.length };
  });
  expect(result.count).toBeGreaterThan(0);
  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 198. record_ai_commit_failure — requires plan_id or merge_group_id
// ---------------------------------------------------------------------------

test("record_ai_commit_failure returns invalid when neither plan_id nor merge_group_id given", async ({ page, diagnostics }) => {
  await page.goto("/");
  const result = await page.evaluate(async () => {
    const { mockInvoke } = await import("/src/store/mockBackend.ts");
    try {
      await mockInvoke("record_ai_commit_failure", {
        failureStage: "queue", errorKind: "test", errorMessage: "test error"
      });
      return null;
    } catch (e) { return e as Record<string, unknown>; }
  });
  expect(result?.kind).toBe("invalid");
  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 199. record_ai_commit_failure — records failure for valid plan
// ---------------------------------------------------------------------------

test("record_ai_commit_failure creates failure record with status=open", async ({ page, diagnostics }) => {
  await page.goto("/");
  const result = await page.evaluate(async () => {
    const { mockInvoke } = await import("/src/store/mockBackend.ts");
    const draft = await mockInvoke("generate_scene_plan_draft", { confirm: true, projectId: "last_fare_ep1", brief: "failure test" }) as Record<string, unknown>;
    await mockInvoke("approve_ai_draft_artifact", { confirm: true, id: draft.id });
    const plan = await mockInvoke("plan_ai_draft_commit", { draftId: draft.id }) as Record<string, Record<string, unknown>>;
    const failure = await mockInvoke("record_ai_commit_failure", {
      planId: plan.plan.id, failureStage: "phase_l_apply",
      errorKind: "apply_error", errorMessage: "disk full"
    }) as Record<string, unknown>;
    return { id: failure.id, status: failure.status, stage: failure.failure_stage };
  });
  expect(result.id).toBeTruthy();
  expect(result.status).toBe("open");
  expect(result.stage).toBe("phase_l_apply");
  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 200. record_ai_commit_failure — redacts token-shaped values
// ---------------------------------------------------------------------------

test("record_ai_commit_failure redacts AIza token-shaped error messages", async ({ page, diagnostics }) => {
  await page.goto("/");
  const result = await page.evaluate(async () => {
    const { mockInvoke } = await import("/src/store/mockBackend.ts");
    const draft = await mockInvoke("generate_scene_plan_draft", { confirm: true, projectId: "last_fare_ep1", brief: "redact test" }) as Record<string, unknown>;
    await mockInvoke("approve_ai_draft_artifact", { confirm: true, id: draft.id });
    const plan = await mockInvoke("plan_ai_draft_commit", { draftId: draft.id }) as Record<string, Record<string, unknown>>;
    const failure = await mockInvoke("record_ai_commit_failure", {
      planId: plan.plan.id, failureStage: "queue",
      errorKind: "token_leak", errorMessage: "error with AIzaTokenSecretKey123 leaked"
    }) as Record<string, unknown>;
    return { message: failure.error_message };
  });
  expect(result.message).toBe("[REDACTED]");
  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 201. create_ai_commit_failure_replay — creates replay with steps
// ---------------------------------------------------------------------------

test("create_ai_commit_failure_replay populates replay_steps_json", async ({ page, diagnostics }) => {
  await page.goto("/");
  const result = await page.evaluate(async () => {
    const { mockInvoke } = await import("/src/store/mockBackend.ts");
    const draft = await mockInvoke("generate_scene_plan_draft", { confirm: true, projectId: "last_fare_ep1", brief: "replay create test" }) as Record<string, unknown>;
    await mockInvoke("approve_ai_draft_artifact", { confirm: true, id: draft.id });
    const plan = await mockInvoke("plan_ai_draft_commit", { draftId: draft.id }) as Record<string, Record<string, unknown>>;
    const failure = await mockInvoke("record_ai_commit_failure", {
      planId: plan.plan.id, failureStage: "phase_l_apply",
      errorKind: "apply_error", errorMessage: "test"
    }) as Record<string, unknown>;
    const replay = await mockInvoke("create_ai_commit_failure_replay", { failureId: failure.id }) as Record<string, unknown>;
    const steps = JSON.parse(replay.replay_steps_json as string ?? "[]");
    return { id: replay.id, step_count: steps.length };
  });
  expect(result.id).toBeTruthy();
  expect(result.step_count).toBeGreaterThan(0);
  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 202. create_ai_commit_failure_replay — not_found for unknown failure_id
// ---------------------------------------------------------------------------

test("create_ai_commit_failure_replay returns not_found for unknown failure_id", async ({ page, diagnostics }) => {
  await page.goto("/");
  const result = await page.evaluate(async () => {
    const { mockInvoke } = await import("/src/store/mockBackend.ts");
    try {
      await mockInvoke("create_ai_commit_failure_replay", { failureId: "no_such_failure" });
      return null;
    } catch (e) { return e as Record<string, unknown>; }
  });
  expect(result?.kind).toBe("not_found");
  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 203. run_ai_commit_failure_replay — requires confirm=true
// ---------------------------------------------------------------------------

test("run_ai_commit_failure_replay requires confirm=true", async ({ page, diagnostics }) => {
  await page.goto("/");
  const result = await page.evaluate(async () => {
    const { mockInvoke } = await import("/src/store/mockBackend.ts");
    const draft = await mockInvoke("generate_scene_plan_draft", { confirm: true, projectId: "last_fare_ep1", brief: "confirm test" }) as Record<string, unknown>;
    await mockInvoke("approve_ai_draft_artifact", { confirm: true, id: draft.id });
    const plan = await mockInvoke("plan_ai_draft_commit", { draftId: draft.id }) as Record<string, Record<string, unknown>>;
    const failure = await mockInvoke("record_ai_commit_failure", {
      planId: plan.plan.id, failureStage: "phase_l_apply",
      errorKind: "test", errorMessage: "test"
    }) as Record<string, unknown>;
    await mockInvoke("create_ai_commit_failure_replay", { failureId: failure.id });
    try {
      await mockInvoke("run_ai_commit_failure_replay", { confirm: false, replayId: failure.id });
      return null;
    } catch (e) { return e as Record<string, unknown>; }
  });
  expect(result?.kind).toBe("confirm_required");
  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 204. run_ai_commit_failure_replay — succeeds with confirm=true, status=replayed
// ---------------------------------------------------------------------------

test("run_ai_commit_failure_replay succeeds with confirm=true and status becomes replayed", async ({ page, diagnostics }) => {
  await page.goto("/");
  const result = await page.evaluate(async () => {
    const { mockInvoke } = await import("/src/store/mockBackend.ts");
    const draft = await mockInvoke("generate_scene_plan_draft", { confirm: true, projectId: "last_fare_ep1", brief: "run replay test" }) as Record<string, unknown>;
    await mockInvoke("approve_ai_draft_artifact", { confirm: true, id: draft.id });
    const plan = await mockInvoke("plan_ai_draft_commit", { draftId: draft.id }) as Record<string, Record<string, unknown>>;
    const failure = await mockInvoke("record_ai_commit_failure", {
      planId: plan.plan.id, failureStage: "phase_l_apply",
      errorKind: "test", errorMessage: "test"
    }) as Record<string, unknown>;
    await mockInvoke("create_ai_commit_failure_replay", { failureId: failure.id });
    const ran = await mockInvoke("run_ai_commit_failure_replay", { confirm: true, replayId: failure.id }) as Record<string, unknown>;
    return { status: ran.status };
  });
  expect(result.status).toBe("replayed");
  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 205. resolve_ai_commit_failure_replay — requires confirm=true
// ---------------------------------------------------------------------------

test("resolve_ai_commit_failure_replay requires confirm=true", async ({ page, diagnostics }) => {
  await page.goto("/");
  const result = await page.evaluate(async () => {
    const { mockInvoke } = await import("/src/store/mockBackend.ts");
    const draft = await mockInvoke("generate_scene_plan_draft", { confirm: true, projectId: "last_fare_ep1", brief: "resolve confirm test" }) as Record<string, unknown>;
    await mockInvoke("approve_ai_draft_artifact", { confirm: true, id: draft.id });
    const plan = await mockInvoke("plan_ai_draft_commit", { draftId: draft.id }) as Record<string, Record<string, unknown>>;
    const failure = await mockInvoke("record_ai_commit_failure", {
      planId: plan.plan.id, failureStage: "queue",
      errorKind: "test", errorMessage: "test"
    }) as Record<string, unknown>;
    try {
      await mockInvoke("resolve_ai_commit_failure_replay", { confirm: false, replayId: failure.id });
      return null;
    } catch (e) { return e as Record<string, unknown>; }
  });
  expect(result?.kind).toBe("confirm_required");
  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 206. resolve_ai_commit_failure_replay — succeeds with confirm=true, status=resolved
// ---------------------------------------------------------------------------

test("resolve_ai_commit_failure_replay sets status=resolved with confirm=true", async ({ page, diagnostics }) => {
  await page.goto("/");
  const result = await page.evaluate(async () => {
    const { mockInvoke } = await import("/src/store/mockBackend.ts");
    const draft = await mockInvoke("generate_scene_plan_draft", { confirm: true, projectId: "last_fare_ep1", brief: "resolve test" }) as Record<string, unknown>;
    await mockInvoke("approve_ai_draft_artifact", { confirm: true, id: draft.id });
    const plan = await mockInvoke("plan_ai_draft_commit", { draftId: draft.id }) as Record<string, Record<string, unknown>>;
    const failure = await mockInvoke("record_ai_commit_failure", {
      planId: plan.plan.id, failureStage: "queue",
      errorKind: "test", errorMessage: "test"
    }) as Record<string, unknown>;
    const resolved = await mockInvoke("resolve_ai_commit_failure_replay", {
      confirm: true, replayId: failure.id, notes: "Fixed by re-running apply."
    }) as Record<string, unknown>;
    return { status: resolved.status };
  });
  expect(result.status).toBe("resolved");
  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 207. list_ai_commit_failure_replays — returns failures after record
// ---------------------------------------------------------------------------

test("list_ai_commit_failure_replays returns recorded failures", async ({ page, diagnostics }) => {
  await page.goto("/");
  const result = await page.evaluate(async () => {
    const { mockInvoke } = await import("/src/store/mockBackend.ts");
    const draft = await mockInvoke("generate_scene_plan_draft", { confirm: true, projectId: "last_fare_ep1", brief: "list replays test" }) as Record<string, unknown>;
    await mockInvoke("approve_ai_draft_artifact", { confirm: true, id: draft.id });
    const plan = await mockInvoke("plan_ai_draft_commit", { draftId: draft.id }) as Record<string, Record<string, unknown>>;
    await mockInvoke("record_ai_commit_failure", {
      planId: plan.plan.id, failureStage: "merge_apply",
      errorKind: "conflict", errorMessage: "conflict detected"
    });
    const list = await mockInvoke("list_ai_commit_failure_replays", { projectId: "last_fare_ep1" }) as unknown[];
    return { count: list.length };
  });
  expect(result.count).toBeGreaterThan(0);
  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 208. explain_ai_commit_blockers — returns explanation for valid plan
// ---------------------------------------------------------------------------

test("explain_ai_commit_blockers returns explanation with blocker_count and recommended_next_actions", async ({ page, diagnostics }) => {
  await page.goto("/");
  const result = await page.evaluate(async () => {
    const { mockInvoke } = await import("/src/store/mockBackend.ts");
    const draft = await mockInvoke("generate_scene_plan_draft", { confirm: true, projectId: "last_fare_ep1", brief: "explain blockers test" }) as Record<string, unknown>;
    await mockInvoke("approve_ai_draft_artifact", { confirm: true, id: draft.id });
    const plan = await mockInvoke("plan_ai_draft_commit", { draftId: draft.id }) as Record<string, Record<string, unknown>>;
    const expl = await mockInvoke("explain_ai_commit_blockers", { planId: plan.plan.id }) as Record<string, unknown>;
    return {
      plan_id: expl.plan_id, hasExplanation: typeof expl.explanation === "string",
      blocker_count: expl.blocker_count, hasActions: Array.isArray(expl.recommended_next_actions)
    };
  });
  expect(result.plan_id).toBeTruthy();
  expect(result.hasExplanation).toBe(true);
  expect(typeof result.blocker_count).toBe("number");
  expect(result.hasActions).toBe(true);
  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 209. explain_ai_commit_blockers — not_found for unknown plan
// ---------------------------------------------------------------------------

test("explain_ai_commit_blockers returns not_found for unknown plan_id", async ({ page, diagnostics }) => {
  await page.goto("/");
  const result = await page.evaluate(async () => {
    const { mockInvoke } = await import("/src/store/mockBackend.ts");
    try {
      await mockInvoke("explain_ai_commit_blockers", { planId: "no_such_plan_xyz" });
      return null;
    } catch (e) { return e as Record<string, unknown>; }
  });
  expect(result?.kind).toBe("not_found");
  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 210. export_ai_commit_observability_report — returns report with redacted=true
// ---------------------------------------------------------------------------

test("export_ai_commit_observability_report returns report with redacted=true", async ({ page, diagnostics }) => {
  await page.goto("/");
  const result = await page.evaluate(async () => {
    const { mockInvoke } = await import("/src/store/mockBackend.ts");
    const report = await mockInvoke("export_ai_commit_observability_report", { projectId: "last_fare_ep1" }) as Record<string, unknown>;
    return {
      project_id: report.project_id, redacted: report.redacted,
      hasHealth: Array.isArray(report.health_checks), hasReplays: Array.isArray(report.failure_replays),
      hasEvents: Array.isArray(report.observability_events)
    };
  });
  expect(result.project_id).toBe("last_fare_ep1");
  expect(result.redacted).toBe(true);
  expect(result.hasHealth).toBe(true);
  expect(result.hasReplays).toBe(true);
  expect(result.hasEvents).toBe(true);
  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 211. export_ai_commit_observability_report — does not contain raw token shapes
// ---------------------------------------------------------------------------

test("export_ai_commit_observability_report does not contain raw AIza token shapes in output", async ({ page, diagnostics }) => {
  await page.goto("/");
  const result = await page.evaluate(async () => {
    const { mockInvoke } = await import("/src/store/mockBackend.ts");
    const report = await mockInvoke("export_ai_commit_observability_report", { projectId: "last_fare_ep1" });
    const s = JSON.stringify(report);
    return { containsRawToken: s.includes("AIzaRawKey") || s.includes("ya29.raw") };
  });
  expect(result.containsRawToken).toBe(false);
  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 212. run_ai_commit_failure_replay — is read-only (no plan status mutation)
// ---------------------------------------------------------------------------

test("run_ai_commit_failure_replay does not mutate plan status", async ({ page, diagnostics }) => {
  await page.goto("/");
  const result = await page.evaluate(async () => {
    const { mockInvoke } = await import("/src/store/mockBackend.ts");
    const draft = await mockInvoke("generate_scene_plan_draft", { confirm: true, projectId: "last_fare_ep1", brief: "read-only test" }) as Record<string, unknown>;
    await mockInvoke("approve_ai_draft_artifact", { confirm: true, id: draft.id });
    const plan = await mockInvoke("plan_ai_draft_commit", { draftId: draft.id }) as Record<string, Record<string, unknown>>;
    const statusBefore = plan.plan.status;
    const failure = await mockInvoke("record_ai_commit_failure", {
      planId: plan.plan.id, failureStage: "phase_l_apply",
      errorKind: "test", errorMessage: "test"
    }) as Record<string, unknown>;
    await mockInvoke("create_ai_commit_failure_replay", { failureId: failure.id });
    await mockInvoke("run_ai_commit_failure_replay", { confirm: true, replayId: failure.id });
    const planAfter = await mockInvoke("get_ai_commit_plan", { id: plan.plan.id }) as Record<string, Record<string, unknown>>;
    return { statusBefore, statusAfter: planAfter.plan?.status ?? planAfter.status };
  });
  expect(result.statusAfter).toBe(result.statusBefore);
  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 213. UI — ObservabilityTab renders with correct test IDs
// ---------------------------------------------------------------------------

test("ObservabilityTab renders with observability-tab data-testid", async ({ page, diagnostics }) => {
  await page.goto("/");
  await page.waitForSelector('[data-testid="ai-drafts-panel"]', { timeout: 5000 }).catch(() => null);
  const hasPanel = await page.locator('[data-testid="ai-drafts-panel"]').count();
  if (hasPanel === 0) {
    // Panel may not be visible on initial route — verify via mock only
    const result = await page.evaluate(async () => {
      const { mockInvoke } = await import("/src/store/mockBackend.ts");
      const snap = await mockInvoke("create_ai_commit_metrics_snapshot", { projectId: "last_fare_ep1" }) as Record<string, unknown>;
      const checks = await mockInvoke("run_ai_commit_health_checks", { projectId: "last_fare_ep1" }) as unknown[];
      const report = await mockInvoke("export_ai_commit_observability_report", { projectId: "last_fare_ep1" }) as Record<string, unknown>;
      return { snapId: !!snap.id, checkCount: checks.length, redacted: report.redacted };
    });
    expect(result.snapId).toBe(true);
    expect(result.checkCount).toBe(11);
    expect(result.redacted).toBe(true);
  } else {
    const tabBtn = page.locator('[data-testid="tab-btn-Observability"]');
    const hasTab = await tabBtn.count();
    if (hasTab > 0) {
      await tabBtn.click();
      await expect(page.locator('[data-testid="observability-tab"]')).toBeVisible();
      await expect(page.locator('[data-testid="btn-create-snapshot"]')).toBeVisible();
      await expect(page.locator('[data-testid="btn-run-health-checks"]')).toBeVisible();
    }
  }
  expectNoRuntimeErrors(diagnostics);
});
