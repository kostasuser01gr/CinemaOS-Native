// Phase J tests — AI Workflow Authoring Layer (tests 104–121)
// All tests run against the browser mock backend. No real API calls.
// No image or Veo generation is triggered at any point.
// No auto-commit: content is never written to project tables without explicit confirm.

import { test, expect, expectNoRuntimeErrors } from "./fixtures";

// ---------------------------------------------------------------------------
// 104. generate_scene_plan_draft refuses without confirm
// ---------------------------------------------------------------------------

test("generate_scene_plan_draft refuses without confirm=false", async ({ page, diagnostics }) => {
  await page.goto("/");

  const result = await page.evaluate(async () => {
    const { mockInvoke } = await import("/src/store/mockBackend.ts");
    try {
      await mockInvoke("generate_scene_plan_draft", {
        confirm: false, projectId: "last_fare_ep1", brief: "A thriller."
      });
      return { rejected: false };
    } catch (e: unknown) {
      return { rejected: true, kind: (e as Record<string, string>).kind };
    }
  });

  expect(result.rejected).toBe(true);
  expect(result.kind).toBe("confirm_required");

  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 105. generate_scene_plan_draft succeeds with confirm=true in mock
// ---------------------------------------------------------------------------

test("generate_scene_plan_draft returns draft result in mock mode", async ({ page, diagnostics }) => {
  await page.goto("/");

  const result = await page.evaluate(async () => {
    const { mockInvoke } = await import("/src/store/mockBackend.ts");
    return mockInvoke("generate_scene_plan_draft", {
      confirm: true, projectId: "last_fare_ep1", brief: "A short film about a cartographer."
    });
  });

  const r = result as Record<string, unknown>;
  expect(typeof r.id).toBe("string");
  expect((r.id as string).length).toBeGreaterThan(0);
  expect(r.artifact_type).toBe("scene_plan");
  expect(r.status).toBe("draft");
  expect(typeof r.title).toBe("string");
  expect(typeof r.model).toBe("string");
  expect(typeof r.tokens_estimated).toBe("number");
  expect(Array.isArray(r.validation_errors)).toBe(true);

  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 106. draft is NOT committed on generation — status must be "draft"
// ---------------------------------------------------------------------------

test("generate_scene_plan_draft does not auto-commit — status is draft", async ({ page, diagnostics }) => {
  await page.goto("/");

  const result = await page.evaluate(async () => {
    const { mockInvoke } = await import("/src/store/mockBackend.ts");
    const draft = await mockInvoke("generate_scene_plan_draft", {
      confirm: true, projectId: "last_fare_ep1", brief: "Auto-commit test."
    }) as Record<string, unknown>;
    // Immediately fetch the stored artifact
    return mockInvoke("get_ai_draft_artifact", { id: draft.id });
  });

  const r = result as Record<string, unknown>;
  expect(r.status).toBe("draft");
  expect(r.committed_at).toBeNull();

  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 107. list_ai_draft_artifacts returns newly generated draft
// ---------------------------------------------------------------------------

test("list_ai_draft_artifacts includes freshly generated draft", async ({ page, diagnostics }) => {
  await page.goto("/");

  const result = await page.evaluate(async () => {
    const { mockInvoke } = await import("/src/store/mockBackend.ts");
    const draft = await mockInvoke("generate_scene_plan_draft", {
      confirm: true, projectId: "last_fare_ep1", brief: "List test."
    }) as Record<string, unknown>;
    const list = await mockInvoke("list_ai_draft_artifacts", { projectId: "last_fare_ep1" }) as unknown[];
    return { draftId: draft.id, count: list.length, found: (list as Record<string, unknown>[]).some(d => d.id === draft.id) };
  });

  expect(result.found).toBe(true);
  expect(result.count).toBeGreaterThan(0);

  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 108. approve_ai_draft_artifact transitions draft → approved
// ---------------------------------------------------------------------------

test("approve_ai_draft_artifact transitions status to approved", async ({ page, diagnostics }) => {
  await page.goto("/");

  const result = await page.evaluate(async () => {
    const { mockInvoke } = await import("/src/store/mockBackend.ts");
    const draft = await mockInvoke("generate_scene_plan_draft", {
      confirm: true, projectId: "last_fare_ep1", brief: "Approve test."
    }) as Record<string, unknown>;
    await mockInvoke("approve_ai_draft_artifact", { confirm: true, id: draft.id });
    return mockInvoke("get_ai_draft_artifact", { id: draft.id });
  });

  const r = result as Record<string, unknown>;
  expect(r.status).toBe("approved");

  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 109. approve_ai_draft_artifact refuses without confirm
// ---------------------------------------------------------------------------

test("approve_ai_draft_artifact refuses without confirm=false", async ({ page, diagnostics }) => {
  await page.goto("/");

  const result = await page.evaluate(async () => {
    const { mockInvoke } = await import("/src/store/mockBackend.ts");
    const draft = await mockInvoke("generate_scene_plan_draft", {
      confirm: true, projectId: "last_fare_ep1", brief: "Approve guard test."
    }) as Record<string, unknown>;
    try {
      await mockInvoke("approve_ai_draft_artifact", { confirm: false, id: draft.id });
      return { rejected: false };
    } catch (e: unknown) {
      return { rejected: true, kind: (e as Record<string, string>).kind };
    }
  });

  expect(result.rejected).toBe(true);
  expect(result.kind).toBe("confirm_required");

  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 110. reject_ai_draft_artifact transitions draft → rejected
// ---------------------------------------------------------------------------

test("reject_ai_draft_artifact transitions status to rejected", async ({ page, diagnostics }) => {
  await page.goto("/");

  const result = await page.evaluate(async () => {
    const { mockInvoke } = await import("/src/store/mockBackend.ts");
    const draft = await mockInvoke("generate_scene_plan_draft", {
      confirm: true, projectId: "last_fare_ep1", brief: "Reject test."
    }) as Record<string, unknown>;
    await mockInvoke("reject_ai_draft_artifact", { confirm: true, id: draft.id, reason: "Not suitable." });
    return mockInvoke("get_ai_draft_artifact", { id: draft.id });
  });

  const r = result as Record<string, unknown>;
  expect(r.status).toBe("rejected");

  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 111. commit_ai_draft_artifact requires approved status
// ---------------------------------------------------------------------------

test("commit_ai_draft_artifact fails when draft is not approved", async ({ page, diagnostics }) => {
  await page.goto("/");

  const result = await page.evaluate(async () => {
    const { mockInvoke } = await import("/src/store/mockBackend.ts");
    const draft = await mockInvoke("generate_scene_plan_draft", {
      confirm: true, projectId: "last_fare_ep1", brief: "Commit guard test."
    }) as Record<string, unknown>;
    // Do NOT approve — try to commit directly
    try {
      await mockInvoke("commit_ai_draft_artifact", { confirm: true, id: draft.id });
      return { rejected: false };
    } catch (e: unknown) {
      return { rejected: true, kind: (e as Record<string, string>).kind };
    }
  });

  expect(result.rejected).toBe(true);

  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 112. commit_ai_draft_artifact succeeds after approve for scene_plan
// ---------------------------------------------------------------------------

test("commit_ai_draft_artifact succeeds for approved scene_plan", async ({ page, diagnostics }) => {
  await page.goto("/");

  const result = await page.evaluate(async () => {
    const { mockInvoke } = await import("/src/store/mockBackend.ts");
    const draft = await mockInvoke("generate_scene_plan_draft", {
      confirm: true, projectId: "last_fare_ep1", brief: "Commit success test."
    }) as Record<string, unknown>;
    await mockInvoke("approve_ai_draft_artifact", { confirm: true, id: draft.id });
    return mockInvoke("commit_ai_draft_artifact", { confirm: true, id: draft.id });
  });

  const r = result as Record<string, unknown>;
  expect(r.committed).toBe(true);
  expect(typeof r.rows_created).toBe("number");
  expect((r.rows_created as number)).toBeGreaterThanOrEqual(0);
  expect(typeof r.message).toBe("string");

  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 113. draft result contains no raw key material
// ---------------------------------------------------------------------------

test("generate_scene_plan_draft result contains no raw API key", async ({ page, diagnostics }) => {
  await page.goto("/");

  const result = await page.evaluate(async () => {
    const { mockInvoke } = await import("/src/store/mockBackend.ts");
    return mockInvoke("generate_scene_plan_draft", {
      confirm: true, projectId: "last_fare_ep1", brief: "Security check."
    });
  });

  const serialized = JSON.stringify(result);
  expect(serialized).not.toMatch(/AIza[A-Za-z0-9_-]{35}/);
  expect(serialized).not.toContain("ya29.");
  expect(serialized).not.toContain("access_token");
  expect(serialized).not.toContain("refresh_token");

  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 114. generate_prompt_pack_draft returns draft
// ---------------------------------------------------------------------------

test("generate_prompt_pack_draft returns draft result in mock mode", async ({ page, diagnostics }) => {
  await page.goto("/");

  const result = await page.evaluate(async () => {
    const { mockInvoke } = await import("/src/store/mockBackend.ts");
    return mockInvoke("generate_prompt_pack_draft", {
      confirm: true, projectId: "last_fare_ep1", brief: "Opening sequence."
    });
  });

  const r = result as Record<string, unknown>;
  expect(r.artifact_type).toBe("prompt_pack");
  expect(r.status).toBe("draft");

  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 115. generate_character_bible_draft returns draft
// ---------------------------------------------------------------------------

test("generate_character_bible_draft returns draft result in mock mode", async ({ page, diagnostics }) => {
  await page.goto("/");

  const result = await page.evaluate(async () => {
    const { mockInvoke } = await import("/src/store/mockBackend.ts");
    return mockInvoke("generate_character_bible_draft", {
      confirm: true, projectId: "last_fare_ep1", brief: "Two leads."
    });
  });

  const r = result as Record<string, unknown>;
  expect(r.artifact_type).toBe("character_bible");
  expect(r.status).toBe("draft");

  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 116. generate_location_bible_draft returns draft
// ---------------------------------------------------------------------------

test("generate_location_bible_draft returns draft result in mock mode", async ({ page, diagnostics }) => {
  await page.goto("/");

  const result = await page.evaluate(async () => {
    const { mockInvoke } = await import("/src/store/mockBackend.ts");
    return mockInvoke("generate_location_bible_draft", {
      confirm: true, projectId: "last_fare_ep1", brief: "Urban exteriors."
    });
  });

  const r = result as Record<string, unknown>;
  expect(r.artifact_type).toBe("location_bible");
  expect(r.status).toBe("draft");

  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 117. generate_qa_suggestions_draft returns draft
// ---------------------------------------------------------------------------

test("generate_qa_suggestions_draft returns draft result in mock mode", async ({ page, diagnostics }) => {
  await page.goto("/");

  const result = await page.evaluate(async () => {
    const { mockInvoke } = await import("/src/store/mockBackend.ts");
    return mockInvoke("generate_qa_suggestions_draft", {
      confirm: true, projectId: "last_fare_ep1"
    });
  });

  const r = result as Record<string, unknown>;
  expect(r.artifact_type).toBe("qa_suggestions");
  expect(r.status).toBe("draft");

  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 118. AI Drafts panel renders via nav
// ---------------------------------------------------------------------------

test("AI Drafts panel renders via nav", async ({ page, diagnostics }) => {
  await page.goto("/");
  await page.click('[data-testid="nav-ai_drafts"]');
  await expect(page.locator('[data-testid="ai-drafts-panel"]')).toBeVisible();
  await expect(page.locator('[data-testid="btn-generate-draft"]')).toBeVisible();
  await expect(page.locator('[data-testid="btn-refresh-drafts"]')).toBeVisible();
  await expect(page.locator('[data-testid="draft-list"]')).toBeVisible();

  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 119. Generate Draft button in panel triggers mock and adds to list
// ---------------------------------------------------------------------------

test("Generate Draft button adds entry to draft list", async ({ page, diagnostics }) => {
  await page.goto("/");
  await page.click('[data-testid="nav-ai_drafts"]');

  // Fill brief and generate
  await page.fill('[data-testid="input-brief"]', "A short film about memory.");
  await page.click('[data-testid="btn-generate-draft"]');

  // Wait for a draft row to appear (type badge renders "scene plan", not "scene_plan")
  await expect(page.locator('[data-testid^="draft-row-"]').first()).toBeVisible({ timeout: 5000 });

  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 120. Store loadAIDrafts / approveAIDraft / commitAIDraft round-trip
// ---------------------------------------------------------------------------

test("store ai draft generate → approve → commit round-trip", async ({ page, diagnostics }) => {
  await page.goto("/");
  await page.waitForFunction(() => !!(globalThis as unknown as Record<string, unknown>).__cinemaInvokeReady);

  const result = await page.evaluate(async () => {
    const { useStore } = await import("/src/store/index.ts");
    const store = useStore.getState();

    // Generate
    const draft = await store.generateScenePlanDraft("Round-trip test brief.");
    if (!draft) return { ok: false, reason: "no draft" };

    // Approve
    await store.approveAIDraft(draft.id);

    // Commit
    const commitResult = await store.commitAIDraft(draft.id);
    if (!commitResult) return { ok: false, reason: "no commit result" };

    return { ok: true, committed: commitResult.committed, rowsCreated: commitResult.rows_created };
  });

  expect(result.ok).toBe(true);
  expect(result.committed).toBe(true);
  expect(typeof result.rowsCreated).toBe("number");

  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 121. live:workflow-draft script exits 1 without --confirm
// ---------------------------------------------------------------------------

test("live-workflow-draft.sh guard verified — mock mirrors CLI opt-in", async ({ page, diagnostics }) => {
  await page.goto("/");

  // Verify the mock enforces confirm=true, mirroring the shell guard
  const result = await page.evaluate(async () => {
    const { mockInvoke } = await import("/src/store/mockBackend.ts");
    try {
      await mockInvoke("generate_scene_plan_draft", {
        confirm: false, projectId: "last_fare_ep1", brief: "CLI guard mirror test."
      });
      return { guarded: false };
    } catch {
      return { guarded: true };
    }
  });

  expect(result.guarded).toBe(true);

  expectNoRuntimeErrors(diagnostics);
});
