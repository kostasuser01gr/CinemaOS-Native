// tests/e2e/phase-m.spec.ts — Phase M: Commit Intelligence + Plan Merge + Human Review Queue
// Tests 164–188 (25 tests).
// All tests run against the in-browser mock backend (no Tauri runtime, no Gemini calls).

import { test, expect, expectNoRuntimeErrors } from "./fixtures";

// ---------------------------------------------------------------------------
// 164. enqueue_ai_commit_plan — clean plan → pending
// ---------------------------------------------------------------------------

test("enqueue_ai_commit_plan creates queue row with status pending for clean plan", async ({ page, diagnostics }) => {
  await page.goto("/");
  const result = await page.evaluate(async () => {
    const { mockInvoke } = await import("/src/store/mockBackend.ts");
    const draft = await mockInvoke("generate_scene_plan_draft", { confirm: true, projectId: "last_fare_ep1", brief: "enqueue test" }) as Record<string, unknown>;
    await mockInvoke("approve_ai_draft_artifact", { confirm: true, id: draft.id });
    const plan = await mockInvoke("plan_ai_draft_commit", { draftId: draft.id }) as Record<string, Record<string, unknown>>;
    const row = await mockInvoke("enqueue_ai_commit_plan", { planId: plan.plan.id }) as Record<string, unknown>;
    return { queue_status: row.queue_status, plan_id: row.plan_id };
  });
  expect(result.plan_id).toBeTruthy();
  expect(["pending", "blocked"]).toContain(result.queue_status);
  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 165. enqueue_ai_commit_plan — not_found for unknown plan
// ---------------------------------------------------------------------------

test("enqueue_ai_commit_plan returns not_found for unknown plan", async ({ page, diagnostics }) => {
  await page.goto("/");
  const result = await page.evaluate(async () => {
    const { mockInvoke } = await import("/src/store/mockBackend.ts");
    try {
      await mockInvoke("enqueue_ai_commit_plan", { planId: "no_such_plan" });
      return null;
    } catch (e) { return e as Record<string, unknown>; }
  });
  expect(result?.kind).toBe("not_found");
  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 166. list_ai_commit_review_queue — returns rows after enqueue
// ---------------------------------------------------------------------------

test("list_ai_commit_review_queue returns enqueued rows", async ({ page, diagnostics }) => {
  await page.goto("/");
  const result = await page.evaluate(async () => {
    const { mockInvoke } = await import("/src/store/mockBackend.ts");
    const draft = await mockInvoke("generate_scene_plan_draft", { confirm: true, projectId: "last_fare_ep1", brief: "list queue test" }) as Record<string, unknown>;
    await mockInvoke("approve_ai_draft_artifact", { confirm: true, id: draft.id });
    const plan = await mockInvoke("plan_ai_draft_commit", { draftId: draft.id }) as Record<string, Record<string, unknown>>;
    await mockInvoke("enqueue_ai_commit_plan", { planId: plan.plan.id });
    const queue = await mockInvoke("list_ai_commit_review_queue", { projectId: "last_fare_ep1" }) as unknown[];
    return { count: queue.length };
  });
  expect(result.count).toBeGreaterThan(0);
  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 167. update_ai_commit_queue_status — requires confirm for 'approved'
// ---------------------------------------------------------------------------

test("update_ai_commit_queue_status requires confirm=true for approved", async ({ page, diagnostics }) => {
  await page.goto("/");
  const result = await page.evaluate(async () => {
    const { mockInvoke } = await import("/src/store/mockBackend.ts");
    const draft = await mockInvoke("generate_scene_plan_draft", { confirm: true, projectId: "last_fare_ep1", brief: "confirm guard test" }) as Record<string, unknown>;
    await mockInvoke("approve_ai_draft_artifact", { confirm: true, id: draft.id });
    const plan = await mockInvoke("plan_ai_draft_commit", { draftId: draft.id }) as Record<string, Record<string, unknown>>;
    const row = await mockInvoke("enqueue_ai_commit_plan", { planId: plan.plan.id }) as Record<string, unknown>;
    try {
      await mockInvoke("update_ai_commit_queue_status", { confirm: false, queueId: row.id, status: "approved" });
      return null;
    } catch (e) { return e as Record<string, unknown>; }
  });
  expect(result?.kind).toBe("confirm_required");
  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 168. update_ai_commit_queue_status — pending → in_review without confirm
// ---------------------------------------------------------------------------

test("update_ai_commit_queue_status transitions pending to in_review without confirm", async ({ page, diagnostics }) => {
  await page.goto("/");
  const result = await page.evaluate(async () => {
    const { mockInvoke } = await import("/src/store/mockBackend.ts");
    const draft = await mockInvoke("generate_scene_plan_draft", { confirm: true, projectId: "last_fare_ep1", brief: "in_review test" }) as Record<string, unknown>;
    await mockInvoke("approve_ai_draft_artifact", { confirm: true, id: draft.id });
    const plan = await mockInvoke("plan_ai_draft_commit", { draftId: draft.id }) as Record<string, Record<string, unknown>>;
    const row = await mockInvoke("enqueue_ai_commit_plan", { planId: plan.plan.id }) as Record<string, unknown>;
    const updated = await mockInvoke("update_ai_commit_queue_status", { confirm: false, queueId: row.id, status: "in_review" }) as Record<string, unknown>;
    return { queue_status: updated.queue_status };
  });
  expect(result.queue_status).toBe("in_review");
  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 169. update_ai_commit_queue_status — sets review_notes on approved
// ---------------------------------------------------------------------------

test("update_ai_commit_queue_status sets review_notes", async ({ page, diagnostics }) => {
  await page.goto("/");
  const result = await page.evaluate(async () => {
    const { mockInvoke } = await import("/src/store/mockBackend.ts");
    const draft = await mockInvoke("generate_scene_plan_draft", { confirm: true, projectId: "last_fare_ep1", brief: "notes test" }) as Record<string, unknown>;
    await mockInvoke("approve_ai_draft_artifact", { confirm: true, id: draft.id });
    const plan = await mockInvoke("plan_ai_draft_commit", { draftId: draft.id }) as Record<string, Record<string, unknown>>;
    const row = await mockInvoke("enqueue_ai_commit_plan", { planId: plan.plan.id }) as Record<string, unknown>;
    const updated = await mockInvoke("update_ai_commit_queue_status", { confirm: true, queueId: row.id, status: "approved", notes: "LGTM ship it" }) as Record<string, unknown>;
    return { queue_status: updated.queue_status, review_notes: updated.review_notes };
  });
  expect(result.queue_status).toBe("approved");
  expect(result.review_notes).toBe("LGTM ship it");
  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 170. update_ai_commit_queue_status — rejects invalid status
// ---------------------------------------------------------------------------

test("update_ai_commit_queue_status rejects invalid status string", async ({ page, diagnostics }) => {
  await page.goto("/");
  const result = await page.evaluate(async () => {
    const { mockInvoke } = await import("/src/store/mockBackend.ts");
    const draft = await mockInvoke("generate_scene_plan_draft", { confirm: true, projectId: "last_fare_ep1", brief: "bad status test" }) as Record<string, unknown>;
    await mockInvoke("approve_ai_draft_artifact", { confirm: true, id: draft.id });
    const plan = await mockInvoke("plan_ai_draft_commit", { draftId: draft.id }) as Record<string, Record<string, unknown>>;
    const row = await mockInvoke("enqueue_ai_commit_plan", { planId: plan.plan.id }) as Record<string, unknown>;
    try {
      await mockInvoke("update_ai_commit_queue_status", { confirm: true, queueId: row.id, status: "flying_saucer" });
      return null;
    } catch (e) { return e as Record<string, unknown>; }
  });
  expect(result?.kind).toBe("invalid");
  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 171. compare_ai_commit_plans — returns comparison shape
// ---------------------------------------------------------------------------

test("compare_ai_commit_plans returns comparison with relation_type", async ({ page, diagnostics }) => {
  await page.goto("/");
  const result = await page.evaluate(async () => {
    const { mockInvoke } = await import("/src/store/mockBackend.ts");
    const d1 = await mockInvoke("generate_scene_plan_draft", { confirm: true, projectId: "last_fare_ep1", brief: "compare left" }) as Record<string, unknown>;
    const d2 = await mockInvoke("generate_scene_plan_draft", { confirm: true, projectId: "last_fare_ep1", brief: "compare right" }) as Record<string, unknown>;
    await mockInvoke("approve_ai_draft_artifact", { confirm: true, id: d1.id });
    await mockInvoke("approve_ai_draft_artifact", { confirm: true, id: d2.id });
    const p1 = await mockInvoke("plan_ai_draft_commit", { draftId: d1.id }) as Record<string, Record<string, unknown>>;
    const p2 = await mockInvoke("plan_ai_draft_commit", { draftId: d2.id }) as Record<string, Record<string, unknown>>;
    const cmp = await mockInvoke("compare_ai_commit_plans", { leftPlanId: p1.plan.id, rightPlanId: p2.plan.id }) as Record<string, unknown>;
    return { left: cmp.left_plan_id, right: cmp.right_plan_id, relation: cmp.relation_type, safe: cmp.safe_to_apply_together };
  });
  expect(result.left).toBeTruthy();
  expect(result.right).toBeTruthy();
  expect(["conflicts_with", "merge_candidate", "depends_on", "supersedes", "duplicates"]).toContain(result.relation);
  expect(typeof result.safe).toBe("boolean");
  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 172. compare_ai_commit_plans — not_found for unknown plan
// ---------------------------------------------------------------------------

test("compare_ai_commit_plans returns not_found for unknown plan", async ({ page, diagnostics }) => {
  await page.goto("/");
  const result = await page.evaluate(async () => {
    const { mockInvoke } = await import("/src/store/mockBackend.ts");
    try {
      await mockInvoke("compare_ai_commit_plans", { leftPlanId: "ghost_a", rightPlanId: "ghost_b" });
      return null;
    } catch (e) { return e as Record<string, unknown>; }
  });
  expect(result?.kind).toBe("not_found");
  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 173. inspect_ai_commit_plan_links — returns links stored by compare
// ---------------------------------------------------------------------------

test("inspect_ai_commit_plan_links returns links stored by compare", async ({ page, diagnostics }) => {
  await page.goto("/");
  const result = await page.evaluate(async () => {
    const { mockInvoke } = await import("/src/store/mockBackend.ts");
    const d1 = await mockInvoke("generate_scene_plan_draft", { confirm: true, projectId: "last_fare_ep1", brief: "links left" }) as Record<string, unknown>;
    const d2 = await mockInvoke("generate_scene_plan_draft", { confirm: true, projectId: "last_fare_ep1", brief: "links right" }) as Record<string, unknown>;
    await mockInvoke("approve_ai_draft_artifact", { confirm: true, id: d1.id });
    await mockInvoke("approve_ai_draft_artifact", { confirm: true, id: d2.id });
    const p1 = await mockInvoke("plan_ai_draft_commit", { draftId: d1.id }) as Record<string, Record<string, unknown>>;
    const p2 = await mockInvoke("plan_ai_draft_commit", { draftId: d2.id }) as Record<string, Record<string, unknown>>;
    await mockInvoke("compare_ai_commit_plans", { leftPlanId: p1.plan.id, rightPlanId: p2.plan.id });
    const links = await mockInvoke("inspect_ai_commit_plan_links", { projectId: "last_fare_ep1" }) as unknown[];
    return { count: links.length };
  });
  expect(result.count).toBeGreaterThan(0);
  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 174. generate_ai_commit_resolution_suggestions — clean plan → info suggestion
// ---------------------------------------------------------------------------

test("generate_ai_commit_resolution_suggestions returns array for clean plan", async ({ page, diagnostics }) => {
  await page.goto("/");
  const result = await page.evaluate(async () => {
    const { mockInvoke } = await import("/src/store/mockBackend.ts");
    const draft = await mockInvoke("generate_scene_plan_draft", { confirm: true, projectId: "last_fare_ep1", brief: "suggestions test" }) as Record<string, unknown>;
    await mockInvoke("approve_ai_draft_artifact", { confirm: true, id: draft.id });
    const plan = await mockInvoke("plan_ai_draft_commit", { draftId: draft.id }) as Record<string, Record<string, unknown>>;
    const suggestions = await mockInvoke("generate_ai_commit_resolution_suggestions", { planId: plan.plan.id }) as unknown[];
    return { count: suggestions.length, first: (suggestions[0] as Record<string, unknown>)?.status };
  });
  expect(result.count).toBeGreaterThan(0);
  expect(result.first).toBe("open");
  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 175. generate_ai_commit_resolution_suggestions — not_found for unknown plan
// ---------------------------------------------------------------------------

test("generate_ai_commit_resolution_suggestions returns not_found for unknown plan", async ({ page, diagnostics }) => {
  await page.goto("/");
  const result = await page.evaluate(async () => {
    const { mockInvoke } = await import("/src/store/mockBackend.ts");
    try {
      await mockInvoke("generate_ai_commit_resolution_suggestions", { planId: "ghost_plan" });
      return null;
    } catch (e) { return e as Record<string, unknown>; }
  });
  expect(result?.kind).toBe("not_found");
  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 176. apply_ai_commit_resolution_suggestion — requires confirm
// ---------------------------------------------------------------------------

test("apply_ai_commit_resolution_suggestion requires confirm=true", async ({ page, diagnostics }) => {
  await page.goto("/");
  const result = await page.evaluate(async () => {
    const { mockInvoke } = await import("/src/store/mockBackend.ts");
    const draft = await mockInvoke("generate_scene_plan_draft", { confirm: true, projectId: "last_fare_ep1", brief: "suggestion confirm" }) as Record<string, unknown>;
    await mockInvoke("approve_ai_draft_artifact", { confirm: true, id: draft.id });
    const plan = await mockInvoke("plan_ai_draft_commit", { draftId: draft.id }) as Record<string, Record<string, unknown>>;
    const suggestions = await mockInvoke("generate_ai_commit_resolution_suggestions", { planId: plan.plan.id }) as Array<Record<string, unknown>>;
    try {
      await mockInvoke("apply_ai_commit_resolution_suggestion", { confirm: false, suggestionId: suggestions[0].id });
      return null;
    } catch (e) { return e as Record<string, unknown>; }
  });
  expect(result?.kind).toBe("confirm_required");
  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 177. apply_ai_commit_resolution_suggestion — marks accepted
// ---------------------------------------------------------------------------

test("apply_ai_commit_resolution_suggestion marks suggestion accepted", async ({ page, diagnostics }) => {
  await page.goto("/");
  const result = await page.evaluate(async () => {
    const { mockInvoke } = await import("/src/store/mockBackend.ts");
    const draft = await mockInvoke("generate_scene_plan_draft", { confirm: true, projectId: "last_fare_ep1", brief: "suggestion accept" }) as Record<string, unknown>;
    await mockInvoke("approve_ai_draft_artifact", { confirm: true, id: draft.id });
    const plan = await mockInvoke("plan_ai_draft_commit", { draftId: draft.id }) as Record<string, Record<string, unknown>>;
    const suggestions = await mockInvoke("generate_ai_commit_resolution_suggestions", { planId: plan.plan.id }) as Array<Record<string, unknown>>;
    const updated = await mockInvoke("apply_ai_commit_resolution_suggestion", { confirm: true, suggestionId: suggestions[0].id }) as Record<string, unknown>;
    return { status: updated.status };
  });
  expect(result.status).toBe("accepted");
  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 178. create_ai_commit_merge_group — requires non-empty plan_ids
// ---------------------------------------------------------------------------

test("create_ai_commit_merge_group requires non-empty plan_ids", async ({ page, diagnostics }) => {
  await page.goto("/");
  const result = await page.evaluate(async () => {
    const { mockInvoke } = await import("/src/store/mockBackend.ts");
    try {
      await mockInvoke("create_ai_commit_merge_group", { projectId: "last_fare_ep1", planIds: [] });
      return null;
    } catch (e) { return e as Record<string, unknown>; }
  });
  expect(result?.kind).toBe("invalid");
  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 179. create_ai_commit_merge_group — creates group with items
// ---------------------------------------------------------------------------

test("create_ai_commit_merge_group creates group with 2 items", async ({ page, diagnostics }) => {
  await page.goto("/");
  const result = await page.evaluate(async () => {
    const { mockInvoke } = await import("/src/store/mockBackend.ts");
    const d1 = await mockInvoke("generate_scene_plan_draft", { confirm: true, projectId: "last_fare_ep1", brief: "merge left" }) as Record<string, unknown>;
    const d2 = await mockInvoke("generate_scene_plan_draft", { confirm: true, projectId: "last_fare_ep1", brief: "merge right" }) as Record<string, unknown>;
    await mockInvoke("approve_ai_draft_artifact", { confirm: true, id: d1.id });
    await mockInvoke("approve_ai_draft_artifact", { confirm: true, id: d2.id });
    const p1 = await mockInvoke("plan_ai_draft_commit", { draftId: d1.id }) as Record<string, Record<string, unknown>>;
    const p2 = await mockInvoke("plan_ai_draft_commit", { draftId: d2.id }) as Record<string, Record<string, unknown>>;
    const groupResult = await mockInvoke("create_ai_commit_merge_group", {
      projectId: "last_fare_ep1", planIds: [p1.plan.id, p2.plan.id], title: "Phase M test merge",
    }) as Record<string, unknown>;
    const group = groupResult.group as Record<string, unknown>;
    const items = groupResult.items as unknown[];
    return { status: group.status, title: group.title, itemCount: items.length };
  });
  expect(result.status).toBe("draft");
  expect(result.title).toBe("Phase M test merge");
  expect(result.itemCount).toBe(2);
  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 180. create_ai_commit_merge_group — rejects applied plan
// ---------------------------------------------------------------------------

test("create_ai_commit_merge_group rejects plan with non-planned status", async ({ page, diagnostics }) => {
  await page.goto("/");
  const result = await page.evaluate(async () => {
    const { mockInvoke } = await import("/src/store/mockBackend.ts");
    const draft = await mockInvoke("generate_scene_plan_draft", { confirm: true, projectId: "last_fare_ep1", brief: "applied plan test" }) as Record<string, unknown>;
    await mockInvoke("approve_ai_draft_artifact", { confirm: true, id: draft.id });
    const plan = await mockInvoke("plan_ai_draft_commit", { draftId: draft.id }) as Record<string, Record<string, unknown>>;
    // Apply so it's no longer 'planned'
    await mockInvoke("apply_ai_commit_plan", { confirm: true, planId: plan.plan.id });
    try {
      await mockInvoke("create_ai_commit_merge_group", { projectId: "last_fare_ep1", planIds: [plan.plan.id] });
      return null;
    } catch (e) { return e as Record<string, unknown>; }
  });
  expect(result?.kind).toBe("invalid");
  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 181. validate_ai_commit_merge_group — validates and returns status
// ---------------------------------------------------------------------------

test("validate_ai_commit_merge_group returns validated or draft status", async ({ page, diagnostics }) => {
  await page.goto("/");
  const result = await page.evaluate(async () => {
    const { mockInvoke } = await import("/src/store/mockBackend.ts");
    const draft = await mockInvoke("generate_scene_plan_draft", { confirm: true, projectId: "last_fare_ep1", brief: "validate merge test" }) as Record<string, unknown>;
    await mockInvoke("approve_ai_draft_artifact", { confirm: true, id: draft.id });
    const plan = await mockInvoke("plan_ai_draft_commit", { draftId: draft.id }) as Record<string, Record<string, unknown>>;
    const groupResult = await mockInvoke("create_ai_commit_merge_group", { projectId: "last_fare_ep1", planIds: [plan.plan.id] }) as Record<string, unknown>;
    const group = groupResult.group as Record<string, unknown>;
    const validated = await mockInvoke("validate_ai_commit_merge_group", { groupId: group.id }) as Record<string, unknown>;
    const vGroup = validated.group as Record<string, unknown>;
    return { status: vGroup.status };
  });
  expect(["validated", "draft"]).toContain(result.status);
  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 182. validate_ai_commit_merge_group — not_found for unknown group
// ---------------------------------------------------------------------------

test("validate_ai_commit_merge_group returns not_found for unknown group", async ({ page, diagnostics }) => {
  await page.goto("/");
  const result = await page.evaluate(async () => {
    const { mockInvoke } = await import("/src/store/mockBackend.ts");
    try {
      await mockInvoke("validate_ai_commit_merge_group", { groupId: "no_such_group" });
      return null;
    } catch (e) { return e as Record<string, unknown>; }
  });
  expect(result?.kind).toBe("not_found");
  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 183. apply_ai_commit_merge_group — requires confirm
// ---------------------------------------------------------------------------

test("apply_ai_commit_merge_group requires confirm=true", async ({ page, diagnostics }) => {
  await page.goto("/");
  const result = await page.evaluate(async () => {
    const { mockInvoke } = await import("/src/store/mockBackend.ts");
    const draft = await mockInvoke("generate_scene_plan_draft", { confirm: true, projectId: "last_fare_ep1", brief: "merge confirm guard" }) as Record<string, unknown>;
    await mockInvoke("approve_ai_draft_artifact", { confirm: true, id: draft.id });
    const plan = await mockInvoke("plan_ai_draft_commit", { draftId: draft.id }) as Record<string, Record<string, unknown>>;
    const groupResult = await mockInvoke("create_ai_commit_merge_group", { projectId: "last_fare_ep1", planIds: [plan.plan.id] }) as Record<string, unknown>;
    const group = groupResult.group as Record<string, unknown>;
    try {
      await mockInvoke("apply_ai_commit_merge_group", { confirm: false, groupId: group.id });
      return null;
    } catch (e) { return e as Record<string, unknown>; }
  });
  expect(result?.kind).toBe("confirm_required");
  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 184. apply_ai_commit_merge_group — applies all included plans
// ---------------------------------------------------------------------------

test("apply_ai_commit_merge_group applies all plans and marks group applied", async ({ page, diagnostics }) => {
  await page.goto("/");
  const result = await page.evaluate(async () => {
    const { mockInvoke } = await import("/src/store/mockBackend.ts");
    const draft = await mockInvoke("generate_scene_plan_draft", { confirm: true, projectId: "last_fare_ep1", brief: "merge apply test" }) as Record<string, unknown>;
    await mockInvoke("approve_ai_draft_artifact", { confirm: true, id: draft.id });
    const plan = await mockInvoke("plan_ai_draft_commit", { draftId: draft.id }) as Record<string, Record<string, unknown>>;
    const groupResult = await mockInvoke("create_ai_commit_merge_group", { projectId: "last_fare_ep1", planIds: [plan.plan.id] }) as Record<string, unknown>;
    const group = groupResult.group as Record<string, unknown>;
    await mockInvoke("validate_ai_commit_merge_group", { groupId: group.id });
    const applyResult = await mockInvoke("apply_ai_commit_merge_group", { confirm: true, groupId: group.id }) as Record<string, unknown>;
    return { status: applyResult.status, plans_applied: applyResult.plans_applied };
  });
  expect(result.status).toBe("applied");
  expect(Number(result.plans_applied)).toBeGreaterThan(0);
  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 185. apply_ai_commit_merge_group — rejects already-applied group
// ---------------------------------------------------------------------------

test("apply_ai_commit_merge_group rejects already-applied group", async ({ page, diagnostics }) => {
  await page.goto("/");
  const result = await page.evaluate(async () => {
    const { mockInvoke } = await import("/src/store/mockBackend.ts");
    const draft = await mockInvoke("generate_scene_plan_draft", { confirm: true, projectId: "last_fare_ep1", brief: "double apply test" }) as Record<string, unknown>;
    await mockInvoke("approve_ai_draft_artifact", { confirm: true, id: draft.id });
    const plan = await mockInvoke("plan_ai_draft_commit", { draftId: draft.id }) as Record<string, Record<string, unknown>>;
    const groupResult = await mockInvoke("create_ai_commit_merge_group", { projectId: "last_fare_ep1", planIds: [plan.plan.id] }) as Record<string, unknown>;
    const group = groupResult.group as Record<string, unknown>;
    await mockInvoke("validate_ai_commit_merge_group", { groupId: group.id });
    await mockInvoke("apply_ai_commit_merge_group", { confirm: true, groupId: group.id });
    try {
      await mockInvoke("apply_ai_commit_merge_group", { confirm: true, groupId: group.id });
      return null;
    } catch (e) { return e as Record<string, unknown>; }
  });
  expect(result?.kind).toBe("invalid");
  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 186. reject_ai_commit_merge_group — requires confirm
// ---------------------------------------------------------------------------

test("reject_ai_commit_merge_group requires confirm=true", async ({ page, diagnostics }) => {
  await page.goto("/");
  const result = await page.evaluate(async () => {
    const { mockInvoke } = await import("/src/store/mockBackend.ts");
    const draft = await mockInvoke("generate_scene_plan_draft", { confirm: true, projectId: "last_fare_ep1", brief: "reject confirm guard" }) as Record<string, unknown>;
    await mockInvoke("approve_ai_draft_artifact", { confirm: true, id: draft.id });
    const plan = await mockInvoke("plan_ai_draft_commit", { draftId: draft.id }) as Record<string, Record<string, unknown>>;
    const groupResult = await mockInvoke("create_ai_commit_merge_group", { projectId: "last_fare_ep1", planIds: [plan.plan.id] }) as Record<string, unknown>;
    const group = groupResult.group as Record<string, unknown>;
    try {
      await mockInvoke("reject_ai_commit_merge_group", { confirm: false, groupId: group.id });
      return null;
    } catch (e) { return e as Record<string, unknown>; }
  });
  expect(result?.kind).toBe("confirm_required");
  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 187. reject_ai_commit_merge_group — marks group rejected
// ---------------------------------------------------------------------------

test("reject_ai_commit_merge_group marks group rejected with reason", async ({ page, diagnostics }) => {
  await page.goto("/");
  const result = await page.evaluate(async () => {
    const { mockInvoke } = await import("/src/store/mockBackend.ts");
    const draft = await mockInvoke("generate_scene_plan_draft", { confirm: true, projectId: "last_fare_ep1", brief: "reject group test" }) as Record<string, unknown>;
    await mockInvoke("approve_ai_draft_artifact", { confirm: true, id: draft.id });
    const plan = await mockInvoke("plan_ai_draft_commit", { draftId: draft.id }) as Record<string, Record<string, unknown>>;
    const groupResult = await mockInvoke("create_ai_commit_merge_group", { projectId: "last_fare_ep1", planIds: [plan.plan.id] }) as Record<string, unknown>;
    const group = groupResult.group as Record<string, unknown>;
    const rejected = await mockInvoke("reject_ai_commit_merge_group", { confirm: true, groupId: group.id, reason: "Not ready" }) as Record<string, unknown>;
    return { status: rejected.status };
  });
  expect(result.status).toBe("rejected");
  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 188. export_ai_commit_queue_report — returns redacted report with counts
// ---------------------------------------------------------------------------

test("export_ai_commit_queue_report returns redacted report with total and queue", async ({ page, diagnostics }) => {
  await page.goto("/");
  const result = await page.evaluate(async () => {
    const { mockInvoke } = await import("/src/store/mockBackend.ts");
    const draft = await mockInvoke("generate_scene_plan_draft", { confirm: true, projectId: "last_fare_ep1", brief: "queue report test" }) as Record<string, unknown>;
    await mockInvoke("approve_ai_draft_artifact", { confirm: true, id: draft.id });
    const plan = await mockInvoke("plan_ai_draft_commit", { draftId: draft.id }) as Record<string, Record<string, unknown>>;
    await mockInvoke("enqueue_ai_commit_plan", { planId: plan.plan.id });
    const report = await mockInvoke("export_ai_commit_queue_report", { projectId: "last_fare_ep1" }) as Record<string, unknown>;
    return {
      redacted: report.redacted, total: report.total,
      hasQueue: Array.isArray(report.queue), hasLinks: Array.isArray(report.plan_links),
    };
  });
  expect(result.redacted).toBe(true);
  expect(Number(result.total)).toBeGreaterThan(0);
  expect(result.hasQueue).toBe(true);
  expect(result.hasLinks).toBe(true);
  expectNoRuntimeErrors(diagnostics);
});
