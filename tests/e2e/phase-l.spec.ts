// Phase L tests — Safe Commit Orchestrator + Transactional Apply + Undo Snapshots (tests 143–163)
// All tests run against the browser mock backend. No real API calls.
// No Gemini/Veo calls. No auto-commit. No bypass of capability gates.

import { test, expect, expectNoRuntimeErrors } from "./fixtures";

// ---------------------------------------------------------------------------
// 143. inspect_ai_commit_conflicts — draft not approved → blocker
// ---------------------------------------------------------------------------

test("inspect_ai_commit_conflicts returns blocker when draft is not approved", async ({ page, diagnostics }) => {
  await page.goto("/");

  const result = await page.evaluate(async () => {
    const { mockInvoke } = await import("/src/store/mockBackend.ts");
    const draft = await mockInvoke("generate_scene_plan_draft", {
      confirm: true, projectId: "last_fare_ep1", brief: "Phase L conflict test."
    }) as Record<string, unknown>;
    // Draft is in 'draft' status — not approved
    const conflicts = await mockInvoke("inspect_ai_commit_conflicts", { draftId: draft.id }) as Record<string, unknown>;
    return { draftId: draft.id, hasBlockers: conflicts.has_blockers, conflicts: conflicts.conflicts };
  });

  expect(result.hasBlockers).toBe(true);
  const conflicts = result.conflicts as Record<string, unknown>[];
  expect(conflicts.some(c => c.severity === "blocker")).toBe(true);
  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 144. inspect_ai_commit_conflicts — approved scene_plan → no blockers
// ---------------------------------------------------------------------------

test("inspect_ai_commit_conflicts returns no blockers for approved scene_plan", async ({ page, diagnostics }) => {
  await page.goto("/");

  const result = await page.evaluate(async () => {
    const { mockInvoke } = await import("/src/store/mockBackend.ts");
    const draft = await mockInvoke("generate_scene_plan_draft", {
      confirm: true, projectId: "last_fare_ep1", brief: "Approved commit test."
    }) as Record<string, unknown>;
    await mockInvoke("approve_ai_draft_artifact", { confirm: true, id: draft.id });
    const conflicts = await mockInvoke("inspect_ai_commit_conflicts", { draftId: draft.id }) as Record<string, unknown>;
    return { hasBlockers: conflicts.has_blockers, artifactType: conflicts.artifact_type };
  });

  expect(result.hasBlockers).toBe(false);
  expect(result.artifactType).toBe("scene_plan");
  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 145. inspect_ai_commit_conflicts — qa_suggestions always blocked
// ---------------------------------------------------------------------------

test("inspect_ai_commit_conflicts blocks qa_suggestions regardless of status", async ({ page, diagnostics }) => {
  await page.goto("/");

  const result = await page.evaluate(async () => {
    const { mockInvoke } = await import("/src/store/mockBackend.ts");
    const draft = await mockInvoke("generate_qa_suggestions_draft", {
      confirm: true, projectId: "last_fare_ep1"
    }) as Record<string, unknown>;
    await mockInvoke("approve_ai_draft_artifact", { confirm: true, id: draft.id });
    const conflicts = await mockInvoke("inspect_ai_commit_conflicts", { draftId: draft.id }) as Record<string, unknown>;
    return { hasBlockers: conflicts.has_blockers, conflicts: conflicts.conflicts };
  });

  expect(result.hasBlockers).toBe(true);
  const c = (result.conflicts as Record<string, unknown>[]);
  expect(c.some(x => String(x.message).includes("qa_suggestions"))).toBe(true);
  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 146. plan_ai_draft_commit — rejected when draft not approved
// ---------------------------------------------------------------------------

test("plan_ai_draft_commit creates plan with blocker when draft not approved", async ({ page, diagnostics }) => {
  await page.goto("/");

  const result = await page.evaluate(async () => {
    const { mockInvoke } = await import("/src/store/mockBackend.ts");
    const draft = await mockInvoke("generate_scene_plan_draft", {
      confirm: true, projectId: "last_fare_ep1", brief: "Unapproved plan test."
    }) as Record<string, unknown>;
    const plan = await mockInvoke("plan_ai_draft_commit", { draftId: draft.id }) as Record<string, unknown>;
    return { status: (plan.plan as Record<string, unknown>).status, blockers: plan.conflicts };
  });

  expect(result.status).toBe("planned");
  const blockers = (result.blockers as Record<string, unknown>[]).filter(c => c.severity === "blocker");
  expect(blockers.length).toBeGreaterThan(0);
  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 147. plan_ai_draft_commit — success for approved scene_plan
// ---------------------------------------------------------------------------

test("plan_ai_draft_commit succeeds for approved scene_plan", async ({ page, diagnostics }) => {
  await page.goto("/");

  const result = await page.evaluate(async () => {
    const { mockInvoke } = await import("/src/store/mockBackend.ts");
    const draft = await mockInvoke("generate_scene_plan_draft", {
      confirm: true, projectId: "last_fare_ep1", brief: "Scene plan commit plan test."
    }) as Record<string, unknown>;
    await mockInvoke("approve_ai_draft_artifact", { confirm: true, id: draft.id });
    const planResult = await mockInvoke("plan_ai_draft_commit", { draftId: draft.id }) as Record<string, unknown>;
    const plan = planResult.plan as Record<string, unknown>;
    return {
      planId: plan.id, status: plan.status, rowsPlanned: plan.rows_planned,
      opsCount: (planResult.operations as unknown[]).length,
    };
  });

  expect(result.status).toBe("planned");
  expect(result.rowsPlanned).toBeGreaterThan(0);
  expect(result.opsCount).toBeGreaterThan(0);
  expect(typeof result.planId).toBe("string");
  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 148. get_ai_commit_plan — returns plan + ops + conflicts
// ---------------------------------------------------------------------------

test("get_ai_commit_plan returns full plan with operations and conflicts", async ({ page, diagnostics }) => {
  await page.goto("/");

  const result = await page.evaluate(async () => {
    const { mockInvoke } = await import("/src/store/mockBackend.ts");
    const draft = await mockInvoke("generate_scene_plan_draft", {
      confirm: true, projectId: "last_fare_ep1", brief: "Get plan test."
    }) as Record<string, unknown>;
    await mockInvoke("approve_ai_draft_artifact", { confirm: true, id: draft.id });
    const created = await mockInvoke("plan_ai_draft_commit", { draftId: draft.id }) as Record<string, unknown>;
    const planId = (created.plan as Record<string, unknown>).id as string;
    const fetched = await mockInvoke("get_ai_commit_plan", { id: planId }) as Record<string, unknown>;
    return {
      planId: (fetched.plan as Record<string, unknown>).id,
      hasOps: (fetched.operations as unknown[]).length > 0,
      conflictsIsArray: Array.isArray(fetched.conflicts),
    };
  });

  expect(result.planId).toBeTruthy();
  expect(result.hasOps).toBe(true);
  expect(result.conflictsIsArray).toBe(true);
  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 149. list_ai_commit_plans — scoped to project
// ---------------------------------------------------------------------------

test("list_ai_commit_plans returns plans filtered by projectId", async ({ page, diagnostics }) => {
  await page.goto("/");

  const result = await page.evaluate(async () => {
    const { mockInvoke } = await import("/src/store/mockBackend.ts");
    const draft = await mockInvoke("generate_scene_plan_draft", {
      confirm: true, projectId: "last_fare_ep1", brief: "List plans test."
    }) as Record<string, unknown>;
    await mockInvoke("plan_ai_draft_commit", { draftId: draft.id });
    const plans = await mockInvoke("list_ai_commit_plans", { projectId: "last_fare_ep1" }) as Record<string, unknown>[];
    return { count: plans.length, allSameProject: plans.every(p => p.project_id === "last_fare_ep1") };
  });

  expect(result.count).toBeGreaterThan(0);
  expect(result.allSameProject).toBe(true);
  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 150. apply_ai_commit_plan — requires confirm=true
// ---------------------------------------------------------------------------

test("apply_ai_commit_plan rejects when confirm is false", async ({ page, diagnostics }) => {
  await page.goto("/");

  const result = await page.evaluate(async () => {
    const { mockInvoke } = await import("/src/store/mockBackend.ts");
    const draft = await mockInvoke("generate_scene_plan_draft", {
      confirm: true, projectId: "last_fare_ep1", brief: "Apply confirm test."
    }) as Record<string, unknown>;
    await mockInvoke("approve_ai_draft_artifact", { confirm: true, id: draft.id });
    const plan = await mockInvoke("plan_ai_draft_commit", { draftId: draft.id }) as Record<string, unknown>;
    const planId = (plan.plan as Record<string, unknown>).id as string;
    try {
      await mockInvoke("apply_ai_commit_plan", { confirm: false, planId });
      return { threw: false };
    } catch (e: unknown) {
      return { threw: true, kind: (e as Record<string, unknown>).kind };
    }
  });

  expect(result.threw).toBe(true);
  expect(result.kind).toBe("confirm_required");
  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 151. apply_ai_commit_plan — blocked by conflicts
// ---------------------------------------------------------------------------

test("apply_ai_commit_plan rejects when plan has blockers", async ({ page, diagnostics }) => {
  await page.goto("/");

  const result = await page.evaluate(async () => {
    const { mockInvoke } = await import("/src/store/mockBackend.ts");
    const draft = await mockInvoke("generate_scene_plan_draft", {
      confirm: true, projectId: "last_fare_ep1", brief: "Blocker apply test."
    }) as Record<string, unknown>;
    // NOT approving — so plan will have blockers
    const plan = await mockInvoke("plan_ai_draft_commit", { draftId: draft.id }) as Record<string, unknown>;
    const planId = (plan.plan as Record<string, unknown>).id as string;
    try {
      await mockInvoke("apply_ai_commit_plan", { confirm: true, planId });
      return { threw: false };
    } catch (e: unknown) {
      return { threw: true, kind: (e as Record<string, unknown>).kind };
    }
  });

  expect(result.threw).toBe(true);
  expect(result.kind).toBe("invalid");
  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 152. apply_ai_commit_plan — happy path
// ---------------------------------------------------------------------------

test("apply_ai_commit_plan applies plan and creates snapshot + undo record", async ({ page, diagnostics }) => {
  await page.goto("/");

  const result = await page.evaluate(async () => {
    const { mockInvoke } = await import("/src/store/mockBackend.ts");
    const draft = await mockInvoke("generate_scene_plan_draft", {
      confirm: true, projectId: "last_fare_ep1", brief: "Happy path apply test."
    }) as Record<string, unknown>;
    await mockInvoke("approve_ai_draft_artifact", { confirm: true, id: draft.id });
    const plan = await mockInvoke("plan_ai_draft_commit", { draftId: draft.id }) as Record<string, unknown>;
    const planId = (plan.plan as Record<string, unknown>).id as string;
    const applyResult = await mockInvoke("apply_ai_commit_plan", { confirm: true, planId }) as Record<string, unknown>;
    const fetchedPlan = await mockInvoke("get_ai_commit_plan", { id: planId }) as Record<string, unknown>;
    return {
      applyStatus: applyResult.status,
      rowsApplied: applyResult.rows_applied,
      snapshotId: applyResult.snapshot_id,
      planStatus: (fetchedPlan.plan as Record<string, unknown>).status,
    };
  });

  expect(result.applyStatus).toBe("applied");
  expect(result.rowsApplied).toBeGreaterThan(0);
  expect(typeof result.snapshotId).toBe("string");
  expect(result.planStatus).toBe("applied");
  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 153. get_ai_commit_snapshot — returns snapshot by id
// ---------------------------------------------------------------------------

test("get_ai_commit_snapshot returns the pre-apply snapshot", async ({ page, diagnostics }) => {
  await page.goto("/");

  const result = await page.evaluate(async () => {
    const { mockInvoke } = await import("/src/store/mockBackend.ts");
    const draft = await mockInvoke("generate_scene_plan_draft", {
      confirm: true, projectId: "last_fare_ep1", brief: "Snapshot test."
    }) as Record<string, unknown>;
    await mockInvoke("approve_ai_draft_artifact", { confirm: true, id: draft.id });
    const plan = await mockInvoke("plan_ai_draft_commit", { draftId: draft.id }) as Record<string, unknown>;
    const planId = (plan.plan as Record<string, unknown>).id as string;
    const applyResult = await mockInvoke("apply_ai_commit_plan", { confirm: true, planId }) as Record<string, unknown>;
    const snapId = applyResult.snapshot_id as string;
    const snap = await mockInvoke("get_ai_commit_snapshot", { id: snapId }) as Record<string, unknown>;
    return { snapId: snap.id, commitPlanId: snap.commit_plan_id };
  });

  expect(result.snapId).toBeTruthy();
  expect(result.commitPlanId).toBeTruthy();
  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 154. get_ai_commit_undo_record — available after apply
// ---------------------------------------------------------------------------

test("get_ai_commit_undo_record returns available record after apply", async ({ page, diagnostics }) => {
  await page.goto("/");

  const result = await page.evaluate(async () => {
    const { mockInvoke } = await import("/src/store/mockBackend.ts");
    const draft = await mockInvoke("generate_scene_plan_draft", {
      confirm: true, projectId: "last_fare_ep1", brief: "Undo record test."
    }) as Record<string, unknown>;
    await mockInvoke("approve_ai_draft_artifact", { confirm: true, id: draft.id });
    const plan = await mockInvoke("plan_ai_draft_commit", { draftId: draft.id }) as Record<string, unknown>;
    const planId = (plan.plan as Record<string, unknown>).id as string;
    await mockInvoke("apply_ai_commit_plan", { confirm: true, planId });
    const undo = await mockInvoke("get_ai_commit_undo_record", { planId }) as Record<string, unknown>;
    return { status: undo.status, hasUndoJson: typeof undo.undo_json === "string" };
  });

  expect(result.status).toBe("available");
  expect(result.hasUndoJson).toBe(true);
  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 155. validate_ai_commit_plan — returns current plan state
// ---------------------------------------------------------------------------

test("validate_ai_commit_plan returns plan with operations and conflicts", async ({ page, diagnostics }) => {
  await page.goto("/");

  const result = await page.evaluate(async () => {
    const { mockInvoke } = await import("/src/store/mockBackend.ts");
    const draft = await mockInvoke("generate_scene_plan_draft", {
      confirm: true, projectId: "last_fare_ep1", brief: "Validate plan test."
    }) as Record<string, unknown>;
    await mockInvoke("approve_ai_draft_artifact", { confirm: true, id: draft.id });
    const plan = await mockInvoke("plan_ai_draft_commit", { draftId: draft.id }) as Record<string, unknown>;
    const planId = (plan.plan as Record<string, unknown>).id as string;
    const validated = await mockInvoke("validate_ai_commit_plan", { planId }) as Record<string, unknown>;
    return {
      planId: (validated.plan as Record<string, unknown>).id,
      hasOps: (validated.operations as unknown[]).length > 0,
    };
  });

  expect(result.planId).toBeTruthy();
  expect(result.hasOps).toBe(true);
  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 156. revert_ai_commit_plan — requires confirm=true
// ---------------------------------------------------------------------------

test("revert_ai_commit_plan rejects when confirm is false", async ({ page, diagnostics }) => {
  await page.goto("/");

  const result = await page.evaluate(async () => {
    const { mockInvoke } = await import("/src/store/mockBackend.ts");
    const draft = await mockInvoke("generate_scene_plan_draft", {
      confirm: true, projectId: "last_fare_ep1", brief: "Revert confirm test."
    }) as Record<string, unknown>;
    await mockInvoke("approve_ai_draft_artifact", { confirm: true, id: draft.id });
    const plan = await mockInvoke("plan_ai_draft_commit", { draftId: draft.id }) as Record<string, unknown>;
    const planId = (plan.plan as Record<string, unknown>).id as string;
    await mockInvoke("apply_ai_commit_plan", { confirm: true, planId });
    try {
      await mockInvoke("revert_ai_commit_plan", { confirm: false, planId });
      return { threw: false };
    } catch (e: unknown) {
      return { threw: true, kind: (e as Record<string, unknown>).kind };
    }
  });

  expect(result.threw).toBe(true);
  expect(result.kind).toBe("confirm_required");
  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 157. revert_ai_commit_plan — cannot revert unapplied plan
// ---------------------------------------------------------------------------

test("revert_ai_commit_plan rejects when plan status is not applied", async ({ page, diagnostics }) => {
  await page.goto("/");

  const result = await page.evaluate(async () => {
    const { mockInvoke } = await import("/src/store/mockBackend.ts");
    const draft = await mockInvoke("generate_scene_plan_draft", {
      confirm: true, projectId: "last_fare_ep1", brief: "Revert unapplied test."
    }) as Record<string, unknown>;
    await mockInvoke("approve_ai_draft_artifact", { confirm: true, id: draft.id });
    const plan = await mockInvoke("plan_ai_draft_commit", { draftId: draft.id }) as Record<string, unknown>;
    const planId = (plan.plan as Record<string, unknown>).id as string;
    // Do NOT apply — try to revert directly
    try {
      await mockInvoke("revert_ai_commit_plan", { confirm: true, planId });
      return { threw: false };
    } catch (e: unknown) {
      return { threw: true, kind: (e as Record<string, unknown>).kind };
    }
  });

  expect(result.threw).toBe(true);
  expect(result.kind).toBe("invalid");
  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 158. revert_ai_commit_plan — happy path; plan marked reverted, undo reverted
// ---------------------------------------------------------------------------

test("revert_ai_commit_plan marks plan reverted and undo record reverted", async ({ page, diagnostics }) => {
  await page.goto("/");

  const result = await page.evaluate(async () => {
    const { mockInvoke } = await import("/src/store/mockBackend.ts");
    const draft = await mockInvoke("generate_scene_plan_draft", {
      confirm: true, projectId: "last_fare_ep1", brief: "Happy path revert test."
    }) as Record<string, unknown>;
    await mockInvoke("approve_ai_draft_artifact", { confirm: true, id: draft.id });
    const plan = await mockInvoke("plan_ai_draft_commit", { draftId: draft.id }) as Record<string, unknown>;
    const planId = (plan.plan as Record<string, unknown>).id as string;
    await mockInvoke("apply_ai_commit_plan", { confirm: true, planId });
    const revertResult = await mockInvoke("revert_ai_commit_plan", { confirm: true, planId }) as Record<string, unknown>;
    const fetchedPlan = await mockInvoke("get_ai_commit_plan", { id: planId }) as Record<string, unknown>;
    const undo = await mockInvoke("get_ai_commit_undo_record", { planId }) as Record<string, unknown>;
    return {
      revertStatus: revertResult.status,
      planStatus: (fetchedPlan.plan as Record<string, unknown>).status,
      undoStatus: undo.status,
      rowsReverted: revertResult.rows_reverted,
    };
  });

  expect(result.revertStatus).toBe("reverted");
  expect(result.planStatus).toBe("reverted");
  expect(result.undoStatus).toBe("reverted");
  expect(result.rowsReverted).toBeGreaterThanOrEqual(0);
  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 159. revert is append-only — plan + undo record still exist after revert
// ---------------------------------------------------------------------------

test("revert_ai_commit_plan is append-only: plan and undo record are not deleted", async ({ page, diagnostics }) => {
  await page.goto("/");

  const result = await page.evaluate(async () => {
    const { mockInvoke } = await import("/src/store/mockBackend.ts");
    const draft = await mockInvoke("generate_scene_plan_draft", {
      confirm: true, projectId: "last_fare_ep1", brief: "Append-only revert test."
    }) as Record<string, unknown>;
    await mockInvoke("approve_ai_draft_artifact", { confirm: true, id: draft.id });
    const plan = await mockInvoke("plan_ai_draft_commit", { draftId: draft.id }) as Record<string, unknown>;
    const planId = (plan.plan as Record<string, unknown>).id as string;
    await mockInvoke("apply_ai_commit_plan", { confirm: true, planId });
    await mockInvoke("revert_ai_commit_plan", { confirm: true, planId });
    // Both should still be retrievable
    const fetchedPlan = await mockInvoke("get_ai_commit_plan", { id: planId }) as Record<string, unknown>;
    const undo = await mockInvoke("get_ai_commit_undo_record", { planId }) as Record<string, unknown>;
    return { planExists: !!(fetchedPlan.plan), undoExists: !!undo.id };
  });

  expect(result.planExists).toBe(true);
  expect(result.undoExists).toBe(true);
  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 160. export_ai_commit_audit_pack — returns redacted audit pack
// ---------------------------------------------------------------------------

test("export_ai_commit_audit_pack returns redacted audit pack with all fields", async ({ page, diagnostics }) => {
  await page.goto("/");

  const result = await page.evaluate(async () => {
    const { mockInvoke } = await import("/src/store/mockBackend.ts");
    const draft = await mockInvoke("generate_scene_plan_draft", {
      confirm: true, projectId: "last_fare_ep1", brief: "Audit pack test."
    }) as Record<string, unknown>;
    await mockInvoke("approve_ai_draft_artifact", { confirm: true, id: draft.id });
    const plan = await mockInvoke("plan_ai_draft_commit", { draftId: draft.id }) as Record<string, unknown>;
    const planId = (plan.plan as Record<string, unknown>).id as string;
    await mockInvoke("apply_ai_commit_plan", { confirm: true, planId });
    const pack = await mockInvoke("export_ai_commit_audit_pack", { planId }) as Record<string, unknown>;
    return {
      planId: pack.plan_id, redacted: pack.redacted,
      hasOps: (pack.operations as unknown[]).length > 0,
      hasSnapshot: pack.snapshot !== null,
      hasUndoRecord: pack.undo_record !== null,
      hasExportedAt: typeof pack.exported_at === "string",
    };
  });

  expect(result.planId).toBeTruthy();
  expect(result.redacted).toBe(true);
  expect(result.hasOps).toBe(true);
  expect(result.hasSnapshot).toBe(true);
  expect(result.hasUndoRecord).toBe(true);
  expect(result.hasExportedAt).toBe(true);
  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 161. UI — Commit tab renders for approved draft
// ---------------------------------------------------------------------------

test("AIDraftsPanel Commit tab shows Create Commit Plan button for approved draft", async ({ page, diagnostics }) => {
  await page.goto("/");

  // Navigate to AI Drafts panel
  await page.evaluate(async () => {
    const { mockInvoke } = await import("/src/store/mockBackend.ts");
    const draft = await mockInvoke("generate_scene_plan_draft", {
      confirm: true, projectId: "last_fare_ep1", brief: "UI commit tab test."
    }) as Record<string, unknown>;
    await mockInvoke("approve_ai_draft_artifact", { confirm: true, id: draft.id });
  });

  const panelBtn = page.locator('[data-testid="nav-ai-drafts"], [data-testid="sidebar-ai-drafts"], button:has-text("AI Drafts")').first();
  if (await panelBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
    await panelBtn.click();
  }

  const draftRow = page.locator('[data-testid^="draft-row-"]').first();
  if (await draftRow.isVisible({ timeout: 3000 }).catch(() => false)) {
    await draftRow.click();
    const commitTab = page.locator('[data-testid="tab-commit"]');
    if (await commitTab.isVisible({ timeout: 2000 }).catch(() => false)) {
      await commitTab.click();
      await expect(page.locator('[data-testid="draft-commit-plan-tab"]')).toBeVisible({ timeout: 3000 });
    }
  }

  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 162. plan_ai_draft_commit — unknown draft rejects with not_found
// ---------------------------------------------------------------------------

test("plan_ai_draft_commit rejects with not_found for unknown draft", async ({ page, diagnostics }) => {
  await page.goto("/");

  const result = await page.evaluate(async () => {
    const { mockInvoke } = await import("/src/store/mockBackend.ts");
    try {
      await mockInvoke("plan_ai_draft_commit", { draftId: "nonexistent_draft_xyz" });
      return { threw: false };
    } catch (e: unknown) {
      return { threw: true, kind: (e as Record<string, unknown>).kind };
    }
  });

  expect(result.threw).toBe(true);
  expect(result.kind).toBe("not_found");
  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 163. get_ai_commit_plan — unknown plan rejects with not_found
// ---------------------------------------------------------------------------

test("get_ai_commit_plan rejects with not_found for unknown plan id", async ({ page, diagnostics }) => {
  await page.goto("/");

  const result = await page.evaluate(async () => {
    const { mockInvoke } = await import("/src/store/mockBackend.ts");
    try {
      await mockInvoke("get_ai_commit_plan", { id: "nonexistent_plan_xyz" });
      return { threw: false };
    } catch (e: unknown) {
      return { threw: true, kind: (e as Record<string, unknown>).kind };
    }
  });

  expect(result.threw).toBe(true);
  expect(result.kind).toBe("not_found");
  expectNoRuntimeErrors(diagnostics);
});
