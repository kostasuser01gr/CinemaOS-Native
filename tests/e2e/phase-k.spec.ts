// Phase K tests — AI Draft Review + Versioning + Diff Engine (tests 122–142)
// All tests run against the browser mock backend. No real API calls.
// No Gemini/Veo calls. No auto-commit. No bypass of capability gates.

import { test, expect, expectNoRuntimeErrors } from "./fixtures";

// ---------------------------------------------------------------------------
// 122. list_ai_draft_versions — lazy version 1 creation
// ---------------------------------------------------------------------------

test("list_ai_draft_versions auto-creates version 1 from existing draft", async ({ page, diagnostics }) => {
  await page.goto("/");

  const result = await page.evaluate(async () => {
    const { mockInvoke } = await import("/src/store/mockBackend.ts");
    // Generate a draft first
    const draft = await mockInvoke("generate_scene_plan_draft", {
      confirm: true, projectId: "last_fare_ep1", brief: "Phase K test draft."
    }) as Record<string, unknown>;
    // Immediately list versions — should auto-create v1
    const versions = await mockInvoke("list_ai_draft_versions", { draftId: draft.id }) as Record<string, unknown>[];
    return { draftId: draft.id, versionCount: versions.length, firstVersion: versions[0] };
  });

  expect(result.versionCount).toBeGreaterThanOrEqual(1);
  const v = result.firstVersion as Record<string, unknown>;
  expect(v.version_number).toBe(1);
  expect(v.source).toBe("generated");
  expect(v.draft_id).toBe(result.draftId);
  expect(typeof v.content_hash).toBe("string");
  expect((v.content_hash as string).length).toBeGreaterThan(0);

  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 123. list_ai_draft_versions — unknown draft returns empty array
// ---------------------------------------------------------------------------

test("list_ai_draft_versions returns empty array for unknown draft id", async ({ page, diagnostics }) => {
  await page.goto("/");

  const result = await page.evaluate(async () => {
    const { mockInvoke } = await import("/src/store/mockBackend.ts");
    const versions = await mockInvoke("list_ai_draft_versions", { draftId: "nonexistent_draft_xyz" }) as unknown[];
    return { count: versions.length };
  });

  expect(result.count).toBe(0);
  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 124. create_ai_draft_version — refuses without confirm
// ---------------------------------------------------------------------------

test("create_ai_draft_version rejects when confirm is false", async ({ page, diagnostics }) => {
  await page.goto("/");

  const result = await page.evaluate(async () => {
    const { mockInvoke } = await import("/src/store/mockBackend.ts");
    const draft = await mockInvoke("generate_scene_plan_draft", {
      confirm: true, projectId: "last_fare_ep1", brief: "Version confirm guard test."
    }) as Record<string, unknown>;
    try {
      await mockInvoke("create_ai_draft_version", {
        confirm: false, draftId: draft.id, contentJson: '{"title":"nope"}'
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
// 125. create_ai_draft_version — succeeds and increments version number
// ---------------------------------------------------------------------------

test("create_ai_draft_version creates version with incremented number", async ({ page, diagnostics }) => {
  await page.goto("/");

  const result = await page.evaluate(async () => {
    const { mockInvoke } = await import("/src/store/mockBackend.ts");
    const draft = await mockInvoke("generate_scene_plan_draft", {
      confirm: true, projectId: "last_fare_ep1", brief: "Version number test."
    }) as Record<string, unknown>;
    const newVersion = await mockInvoke("create_ai_draft_version", {
      confirm: true, draftId: draft.id, contentJson: JSON.stringify({ title: "Updated", scenes: [] }), notes: "first manual edit"
    }) as Record<string, unknown>;
    const versions = await mockInvoke("list_ai_draft_versions", { draftId: draft.id }) as Record<string, unknown>[];
    return { newVersionNum: newVersion.version_number, totalVersions: versions.length, source: newVersion.source, notes: newVersion.notes };
  });

  expect(result.newVersionNum).toBeGreaterThan(1);
  expect(result.totalVersions).toBeGreaterThanOrEqual(2);
  expect(result.source).toBe("edited");
  expect(result.notes).toBe("first manual edit");
  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 126. get_ai_draft_version — retrieves a specific version by id
// ---------------------------------------------------------------------------

test("get_ai_draft_version returns version data by id", async ({ page, diagnostics }) => {
  await page.goto("/");

  const result = await page.evaluate(async () => {
    const { mockInvoke } = await import("/src/store/mockBackend.ts");
    const draft = await mockInvoke("generate_scene_plan_draft", {
      confirm: true, projectId: "last_fare_ep1", brief: "Get version by id test."
    }) as Record<string, unknown>;
    const versions = await mockInvoke("list_ai_draft_versions", { draftId: draft.id }) as Record<string, unknown>[];
    const v1 = versions[0] as Record<string, unknown>;
    const fetched = await mockInvoke("get_ai_draft_version", { id: v1.id }) as Record<string, unknown>;
    return { id: fetched.id, versionNumber: fetched.version_number, draftId: fetched.draft_id };
  });

  expect(result.id).toBeDefined();
  expect(result.versionNumber).toBe(1);
  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 127. rollback_ai_draft_to_version — refuses without confirm
// ---------------------------------------------------------------------------

test("rollback_ai_draft_to_version rejects when confirm is false", async ({ page, diagnostics }) => {
  await page.goto("/");

  const result = await page.evaluate(async () => {
    const { mockInvoke } = await import("/src/store/mockBackend.ts");
    const draft = await mockInvoke("generate_scene_plan_draft", {
      confirm: true, projectId: "last_fare_ep1", brief: "Rollback guard test."
    }) as Record<string, unknown>;
    const versions = await mockInvoke("list_ai_draft_versions", { draftId: draft.id }) as Record<string, unknown>[];
    const v1Id = (versions[0] as Record<string, unknown>).id as string;
    try {
      await mockInvoke("rollback_ai_draft_to_version", { confirm: false, draftId: draft.id, versionId: v1Id });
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
// 128. rollback_ai_draft_to_version — creates new version (append-only)
// ---------------------------------------------------------------------------

test("rollback creates a new version with source=rollback (history preserved)", async ({ page, diagnostics }) => {
  await page.goto("/");

  const result = await page.evaluate(async () => {
    const { mockInvoke } = await import("/src/store/mockBackend.ts");
    const draft = await mockInvoke("generate_scene_plan_draft", {
      confirm: true, projectId: "last_fare_ep1", brief: "Append-only rollback test."
    }) as Record<string, unknown>;

    // Create v2
    await mockInvoke("create_ai_draft_version", {
      confirm: true, draftId: draft.id, contentJson: JSON.stringify({ title: "v2 content", scenes: [] })
    });
    const vBefore = await mockInvoke("list_ai_draft_versions", { draftId: draft.id }) as Record<string, unknown>[];
    const v1Id = (vBefore[0] as Record<string, unknown>).id as string;
    const countBefore = vBefore.length;

    // Rollback to v1
    const rollbackVersion = await mockInvoke("rollback_ai_draft_to_version", {
      confirm: true, draftId: draft.id, versionId: v1Id
    }) as Record<string, unknown>;

    const vAfter = await mockInvoke("list_ai_draft_versions", { draftId: draft.id }) as Record<string, unknown>[];
    return { source: rollbackVersion.source, countBefore, countAfter: vAfter.length };
  });

  expect(result.source).toBe("rollback");
  expect(result.countAfter).toBe(result.countBefore + 1);
  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 129. fork_ai_draft_artifact — refuses without confirm
// ---------------------------------------------------------------------------

test("fork_ai_draft_artifact rejects when confirm is false", async ({ page, diagnostics }) => {
  await page.goto("/");

  const result = await page.evaluate(async () => {
    const { mockInvoke } = await import("/src/store/mockBackend.ts");
    const draft = await mockInvoke("generate_scene_plan_draft", {
      confirm: true, projectId: "last_fare_ep1", brief: "Fork guard test."
    }) as Record<string, unknown>;
    try {
      await mockInvoke("fork_ai_draft_artifact", { confirm: false, draftId: draft.id });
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
// 130. fork_ai_draft_artifact — creates new artifact with different id
// ---------------------------------------------------------------------------

test("fork_ai_draft_artifact creates new draft with forked title and draft status", async ({ page, diagnostics }) => {
  await page.goto("/");

  const result = await page.evaluate(async () => {
    const { mockInvoke } = await import("/src/store/mockBackend.ts");
    const orig = await mockInvoke("generate_scene_plan_draft", {
      confirm: true, projectId: "last_fare_ep1", brief: "Fork source draft."
    }) as Record<string, unknown>;
    const forked = await mockInvoke("fork_ai_draft_artifact", {
      confirm: true, draftId: orig.id, title: "My Fork"
    }) as Record<string, unknown>;
    return { origId: orig.id, forkedId: forked.id, forkedTitle: forked.title, forkedStatus: forked.status };
  });

  expect(result.forkedId).not.toBe(result.origId);
  expect(result.forkedTitle).toBe("My Fork");
  expect(result.forkedStatus).toBe("draft");
  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 131. duplicate_ai_draft_artifact — creates copy with "Copy of" title
// ---------------------------------------------------------------------------

test("duplicate_ai_draft_artifact creates copy with prefixed title and draft status", async ({ page, diagnostics }) => {
  await page.goto("/");

  const result = await page.evaluate(async () => {
    const { mockInvoke } = await import("/src/store/mockBackend.ts");
    const orig = await mockInvoke("generate_scene_plan_draft", {
      confirm: true, projectId: "last_fare_ep1", brief: "Duplicate source draft."
    }) as Record<string, unknown>;
    const duped = await mockInvoke("duplicate_ai_draft_artifact", {
      confirm: true, draftId: orig.id
    }) as Record<string, unknown>;
    return { origId: orig.id, dupId: duped.id, dupTitle: duped.title, dupStatus: duped.status };
  });

  expect(result.dupId).not.toBe(result.origId);
  expect(String(result.dupTitle).startsWith("Copy of")).toBe(true);
  expect(result.dupStatus).toBe("draft");
  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 132. add_ai_draft_review_note — refuses without confirm
// ---------------------------------------------------------------------------

test("add_ai_draft_review_note rejects when confirm is false", async ({ page, diagnostics }) => {
  await page.goto("/");

  const result = await page.evaluate(async () => {
    const { mockInvoke } = await import("/src/store/mockBackend.ts");
    const draft = await mockInvoke("generate_scene_plan_draft", {
      confirm: true, projectId: "last_fare_ep1", brief: "Note guard test."
    }) as Record<string, unknown>;
    try {
      await mockInvoke("add_ai_draft_review_note", { confirm: false, draftId: draft.id, note: "should fail" });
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
// 133. add_ai_draft_review_note — creates note_added event
// ---------------------------------------------------------------------------

test("add_ai_draft_review_note creates review event with note_added type", async ({ page, diagnostics }) => {
  await page.goto("/");

  const result = await page.evaluate(async () => {
    const { mockInvoke } = await import("/src/store/mockBackend.ts");
    const draft = await mockInvoke("generate_scene_plan_draft", {
      confirm: true, projectId: "last_fare_ep1", brief: "Note event test."
    }) as Record<string, unknown>;
    const event = await mockInvoke("add_ai_draft_review_note", {
      confirm: true, draftId: draft.id, note: "Looks good, minor issues with pacing."
    }) as Record<string, unknown>;
    return { eventType: event.event_type, message: event.message, actor: event.actor };
  });

  expect(result.eventType).toBe("note_added");
  expect(result.message).toBe("Looks good, minor issues with pacing.");
  expect(result.actor).toBe("user");
  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 134. list_ai_draft_review_events — returns events for the draft
// ---------------------------------------------------------------------------

test("list_ai_draft_review_events returns events filtered by draft id", async ({ page, diagnostics }) => {
  await page.goto("/");

  const result = await page.evaluate(async () => {
    const { mockInvoke } = await import("/src/store/mockBackend.ts");
    const draft = await mockInvoke("generate_scene_plan_draft", {
      confirm: true, projectId: "last_fare_ep1", brief: "Events list test."
    }) as Record<string, unknown>;
    await mockInvoke("add_ai_draft_review_note", { confirm: true, draftId: draft.id, note: "Note A" });
    await mockInvoke("add_ai_draft_review_note", { confirm: true, draftId: draft.id, note: "Note B" });
    const events = await mockInvoke("list_ai_draft_review_events", { draftId: draft.id }) as Record<string, unknown>[];
    const notes = events.filter((e) => e.event_type === "note_added");
    return { totalEvents: events.length, noteCount: notes.length };
  });

  expect(result.noteCount).toBeGreaterThanOrEqual(2);
  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 135. diff_ai_draft_versions — identical versions yield zero rows
// ---------------------------------------------------------------------------

test("diff_ai_draft_versions returns 0 rows for identical versions", async ({ page, diagnostics }) => {
  await page.goto("/");

  const result = await page.evaluate(async () => {
    const { mockInvoke } = await import("/src/store/mockBackend.ts");
    const draft = await mockInvoke("generate_scene_plan_draft", {
      confirm: true, projectId: "last_fare_ep1", brief: "Diff identical test."
    }) as Record<string, unknown>;
    const versions = await mockInvoke("list_ai_draft_versions", { draftId: draft.id }) as Record<string, unknown>[];
    const v1Id = (versions[0] as Record<string, unknown>).id as string;
    const diff = await mockInvoke("diff_ai_draft_versions", {
      draftId: draft.id, leftVersionId: v1Id, rightVersionId: v1Id
    }) as Record<string, unknown>;
    return { totalRows: diff.total_rows, rowsLength: (diff.rows as unknown[]).length };
  });

  expect(result.totalRows).toBe(0);
  expect(result.rowsLength).toBe(0);
  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 136. diff_ai_draft_versions — detects changes between versions
// ---------------------------------------------------------------------------

test("diff_ai_draft_versions detects changes between v1 and v2", async ({ page, diagnostics }) => {
  await page.goto("/");

  const result = await page.evaluate(async () => {
    const { mockInvoke } = await import("/src/store/mockBackend.ts");
    const draft = await mockInvoke("generate_scene_plan_draft", {
      confirm: true, projectId: "last_fare_ep1", brief: "Diff changes test."
    }) as Record<string, unknown>;
    const v1List = await mockInvoke("list_ai_draft_versions", { draftId: draft.id }) as Record<string, unknown>[];
    const v1Id = (v1List[0] as Record<string, unknown>).id as string;

    await mockInvoke("create_ai_draft_version", {
      confirm: true, draftId: draft.id,
      contentJson: JSON.stringify({ title: "Changed Title", summary: "New summary", scenes: [] })
    });
    const v2List = await mockInvoke("list_ai_draft_versions", { draftId: draft.id }) as Record<string, unknown>[];
    const v2 = v2List[v2List.length - 1] as Record<string, unknown>;

    const diff = await mockInvoke("diff_ai_draft_versions", {
      draftId: draft.id, leftVersionId: v1Id, rightVersionId: v2.id
    }) as Record<string, unknown>;
    const rows = diff.rows as Record<string, unknown>[];
    return {
      totalRows: diff.total_rows,
      hasRows: rows.length > 0,
      changeTypes: [...new Set(rows.map((r) => r.change_type))],
    };
  });

  expect(result.totalRows).toBeGreaterThan(0);
  expect(result.hasRows).toBe(true);
  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 137. preview_ai_draft_commit — can_commit=true for approved non-qa draft
// ---------------------------------------------------------------------------

test("preview_ai_draft_commit reports can_commit=true for approved scene_plan", async ({ page, diagnostics }) => {
  await page.goto("/");

  const result = await page.evaluate(async () => {
    const { mockInvoke } = await import("/src/store/mockBackend.ts");
    const draft = await mockInvoke("generate_scene_plan_draft", {
      confirm: true, projectId: "last_fare_ep1", brief: "Commit preview test."
    }) as Record<string, unknown>;
    await mockInvoke("approve_ai_draft_artifact", { confirm: true, id: draft.id });
    const preview = await mockInvoke("preview_ai_draft_commit", { draftId: draft.id }) as Record<string, unknown>;
    return {
      canCommit: preview.can_commit,
      status: preview.status,
      blockers: (preview.blockers as string[]).length,
      artifactType: preview.artifact_type,
    };
  });

  expect(result.canCommit).toBe(true);
  expect(result.status).toBe("approved");
  expect(result.blockers).toBe(0);
  expect(result.artifactType).toBe("scene_plan");
  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 138. preview_ai_draft_commit — always blocks qa_suggestions
// ---------------------------------------------------------------------------

test("preview_ai_draft_commit blocks qa_suggestions artifact type", async ({ page, diagnostics }) => {
  await page.goto("/");

  const result = await page.evaluate(async () => {
    const { mockInvoke } = await import("/src/store/mockBackend.ts");
    const draft = await mockInvoke("generate_qa_suggestions_draft", {
      confirm: true, projectId: "last_fare_ep1"
    }) as Record<string, unknown>;
    await mockInvoke("approve_ai_draft_artifact", { confirm: true, id: draft.id });
    const preview = await mockInvoke("preview_ai_draft_commit", { draftId: draft.id }) as Record<string, unknown>;
    return {
      canCommit: preview.can_commit,
      blockers: preview.blockers as string[],
    };
  });

  expect(result.canCommit).toBe(false);
  expect(result.blockers.some((b: string) => b.includes("qa_suggestions"))).toBe(true);
  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 139. preview_ai_draft_commit — blocks draft (not approved) status
// ---------------------------------------------------------------------------

test("preview_ai_draft_commit blocks draft-status artifact (not yet approved)", async ({ page, diagnostics }) => {
  await page.goto("/");

  const result = await page.evaluate(async () => {
    const { mockInvoke } = await import("/src/store/mockBackend.ts");
    const draft = await mockInvoke("generate_scene_plan_draft", {
      confirm: true, projectId: "last_fare_ep1", brief: "Status block test."
    }) as Record<string, unknown>;
    // Do NOT approve — status remains "draft"
    const preview = await mockInvoke("preview_ai_draft_commit", { draftId: draft.id }) as Record<string, unknown>;
    return {
      canCommit: preview.can_commit,
      status: preview.status,
      blockers: preview.blockers as string[],
    };
  });

  expect(result.canCommit).toBe(false);
  expect(result.status).toBe("draft");
  expect(result.blockers.length).toBeGreaterThan(0);
  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 140. Store loadDraftVersions action updates draftVersions state
// ---------------------------------------------------------------------------

test("store loadDraftVersions action populates draftVersions state", async ({ page, diagnostics }) => {
  await page.goto("/");
  await page.waitForFunction(() => !!(globalThis as unknown as Record<string, unknown>).__cinemaInvokeReady);

  const result = await page.evaluate(async () => {
    const { useStore } = await import("/src/store/index.ts");
    const store = useStore.getState();

    const draft = await store.generateScenePlanDraft("Store versions action test.");
    if (!draft) return { ok: false, reason: "no draft" };

    await store.loadDraftVersions(draft.id);
    const versions = useStore.getState().draftVersions;
    return { ok: true, count: versions.length, hasDraftId: versions.every((v) => v.draft_id === draft.id) };
  });

  expect(result.ok).toBe(true);
  expect(result.count).toBeGreaterThanOrEqual(1);
  expect(result.hasDraftId).toBe(true);
  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 141. Store diffDraftVersions action updates draftDiff state
// ---------------------------------------------------------------------------

test("store diffDraftVersions action populates draftDiff state", async ({ page, diagnostics }) => {
  await page.goto("/");
  await page.waitForFunction(() => !!(globalThis as unknown as Record<string, unknown>).__cinemaInvokeReady);

  const result = await page.evaluate(async () => {
    const { useStore } = await import("/src/store/index.ts");
    const store = useStore.getState();
    await store.loadProject("cinemaos-native");

    const draft = await store.generateScenePlanDraft("Diff action test.");
    if (!draft) return { ok: false, reason: "no draft" };

    await store.loadDraftVersions(draft.id);
    const versions = useStore.getState().draftVersions;
    if (versions.length < 1) return { ok: false, reason: "no versions" };

    const v1Id = versions[0].id;
    await store.diffDraftVersions(draft.id, v1Id, v1Id);
    const diff = useStore.getState().draftDiff;
    if (!diff) return { ok: false, reason: "no diff" };

    return { ok: true, totalRows: diff.total_rows, truncated: diff.truncated };
  });

  expect(result.ok).toBe(true);
  expect(typeof result.totalRows).toBe("number");
  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 142. AIDraftsPanel renders Phase K tab strip with all five tabs
// ---------------------------------------------------------------------------

test("AIDraftsPanel renders Versions/Timeline/Diff/Preview tabs after draft selection", async ({ page, diagnostics }) => {
  await page.goto("/");
  await page.waitForFunction(() => !!(globalThis as unknown as Record<string, unknown>).__cinemaInvokeReady);

  // Switch to AI Drafts module
  await page.evaluate(() => {
    const { useStore } = (globalThis as unknown as Record<string, unknown>).__store__ as { useStore: { getState: () => { setActive: (m: string) => void } } } | undefined
      ?? { useStore: { getState: () => ({ setActive: () => {} }) } };
    useStore.getState().setActive("ai_drafts");
  });

  // Use the mock backend to generate a draft and select it via the store
  const draftId = await page.evaluate(async () => {
    const { useStore } = await import("/src/store/index.ts");
    const store = useStore.getState();
    await store.loadProject("cinemaos-native");
    store.setActive("ai_drafts");
    const draft = await store.generateScenePlanDraft("Tab render test brief.");
    if (!draft) return null;
    await store.selectDraft(draft.id);
    return draft.id;
  });

  expect(draftId).not.toBeNull();

  // Panel should be visible
  const panel = page.locator('[data-testid="ai-drafts-panel"]');
  await expect(panel).toBeVisible();

  // Tab strip should exist
  const tabStrip = page.locator('[data-testid="detail-tab-strip"]');
  await expect(tabStrip).toBeVisible();

  // All five tabs present
  for (const tab of ["content", "versions", "timeline", "diff", "preview"]) {
    await expect(page.locator(`[data-testid="tab-${tab}"]`)).toBeVisible();
  }

  // Click Versions tab — versions tab body should appear
  await page.locator('[data-testid="tab-versions"]').click();
  await expect(page.locator('[data-testid="draft-versions-tab"]')).toBeVisible();

  // Fork and Duplicate buttons present in Versions tab
  await expect(page.locator('[data-testid="btn-fork-draft"]')).toBeVisible();
  await expect(page.locator('[data-testid="btn-duplicate-draft"]')).toBeVisible();

  // Click Timeline tab
  await page.locator('[data-testid="tab-timeline"]').click();
  await expect(page.locator('[data-testid="draft-timeline-tab"]')).toBeVisible();
  await expect(page.locator('[data-testid="input-review-note"]')).toBeVisible();
  await expect(page.locator('[data-testid="btn-add-review-note"]')).toBeVisible();

  // Click Diff tab
  await page.locator('[data-testid="tab-diff"]').click();
  await expect(page.locator('[data-testid="draft-diff-tab"]')).toBeVisible();
  await expect(page.locator('[data-testid="select-diff-left"]')).toBeVisible();
  await expect(page.locator('[data-testid="select-diff-right"]')).toBeVisible();

  // Click Preview tab
  await page.locator('[data-testid="tab-preview"]').click();
  await expect(page.locator('[data-testid="draft-commit-preview-tab"]')).toBeVisible();

  expectNoRuntimeErrors(diagnostics);
});
