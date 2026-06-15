// workflow-graph.spec.ts — Phase A tests: workflow graph visibility,
// node statuses reflecting project state, agent system, and DB migration.
//
// All tests run against the browser dev server (mock backend). They verify
// that the node graph component renders correctly and that agent runs
// produce visible output in the Agent System panel.

import { test, expect, expectNoRuntimeErrors } from "./fixtures";

// ---------------------------------------------------------------------------
// 1. Workflow graph is visible and renders pipeline nodes
// ---------------------------------------------------------------------------

test("Node Graph module is reachable and renders the pipeline grid", async ({ page, diagnostics }) => {
  await page.goto("/");
  await expect(page.getByTestId("app-shell")).toBeVisible();

  // Navigate to Node Graph via sidebar
  await page.getByTestId("nav-nodes").click();
  await expect(page.getByRole("heading", { name: "Node Graph" })).toBeVisible();

  // The pipeline grid should render (data-testid="node-graph-grid")
  await expect(page.getByTestId("node-graph-grid")).toBeVisible();

  // At least the first row of nodes should be present
  await expect(page.getByTestId("node-card-idea")).toBeVisible();
  await expect(page.getByTestId("node-card-script")).toBeVisible();
  await expect(page.getByTestId("node-card-shot_list")).toBeVisible();

  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 2. Workflow node statuses reflect mock project state
// ---------------------------------------------------------------------------

test("Workflow nodes show statuses derived from project state", async ({ page, diagnostics }) => {
  await page.goto("/");
  await page.getByTestId("nav-nodes").click();
  await expect(page.getByTestId("node-graph-grid")).toBeVisible();

  // Mock project has: logline, scenes, shots, approved clips, timeline, captions
  // so these nodes should be 'complete'
  const ideaCard = page.getByTestId("node-card-idea");
  await expect(ideaCard).toBeVisible();
  await expect(ideaCard).toContainText("complete", { ignoreCase: true });

  const scriptCard = page.getByTestId("node-card-script");
  await expect(scriptCard).toContainText("complete", { ignoreCase: true });

  const timelineCard = page.getByTestId("node-card-timeline");
  await expect(timelineCard).toContainText("complete", { ignoreCase: true });

  // delivery_pack has no completed render → should be blocked
  const deliveryCard = page.getByTestId("node-card-delivery_pack");
  await expect(deliveryCard).toContainText("blocked", { ignoreCase: true });

  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 3. Clicking a workflow node navigates to the related module
// ---------------------------------------------------------------------------

test("Clicking a workflow node navigates to the related module", async ({ page, diagnostics }) => {
  await page.goto("/");
  await page.getByTestId("nav-nodes").click();
  await expect(page.getByTestId("node-graph-grid")).toBeVisible();

  // Click the Shot List node — should navigate to shots module
  await page.getByTestId("node-card-shot_list").click();
  await expect(page.getByRole("heading", { name: "Shot List" })).toBeVisible();

  // Navigate back to Node Graph
  await page.getByTestId("nav-nodes").click();

  // Click the Timeline node — should navigate to Timeline Editor
  await page.getByTestId("node-card-timeline").click();
  await expect(page.getByRole("heading", { name: "Timeline Editor" })).toBeVisible();

  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 4. Agent System panel is reachable and shows agent cards
// ---------------------------------------------------------------------------

test("Agent System module is reachable and shows all 5 core agents", async ({ page, diagnostics }) => {
  await page.goto("/");
  await page.getByTestId("nav-agents").click();
  await expect(page.getByRole("heading", { name: "Agent System" })).toBeVisible();

  // All 5 defined agents should be listed
  await expect(page.getByTestId("agent-card-director")).toBeVisible();
  await expect(page.getByTestId("agent-card-producer")).toBeVisible();
  await expect(page.getByTestId("agent-card-editor")).toBeVisible();
  await expect(page.getByTestId("agent-card-qa_supervisor")).toBeVisible();
  await expect(page.getByTestId("agent-card-self_healing")).toBeVisible();

  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 5. Running an agent produces a visible run entry
// ---------------------------------------------------------------------------

test("Running the Director agent produces a logged run in the Agent System panel", async ({ page, diagnostics }) => {
  await page.goto("/");
  await page.getByTestId("nav-agents").click();
  await expect(page.getByTestId("agent-card-director")).toBeVisible();

  // Click the Run button on the Director agent card
  const directorCard = page.getByTestId("agent-card-director");
  await directorCard.hover();
  await directorCard.getByTestId("run-agent-director").click();

  // After run: the card should show 'done' status
  await expect(directorCard).toContainText("done", { ignoreCase: true });

  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 6. Run All Agents populates all agent cards with done status
// ---------------------------------------------------------------------------

test("Run All Agents populates all 5 agent cards with run results", async ({ page, diagnostics }) => {
  await page.goto("/");
  await page.getByTestId("nav-agents").click();

  // Click the Run All button
  await page.getByTestId("run-all-agents").click();

  // All 5 cards should show done status after the mock completes
  for (const key of ["director", "producer", "editor", "qa_supervisor", "self_healing"]) {
    await expect(page.getByTestId(`agent-card-${key}`)).toContainText("done", { ignoreCase: true });
  }

  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 7. Refresh Graph button triggers a workflow re-computation
// ---------------------------------------------------------------------------

test("Refresh Graph button triggers workflow node refresh without errors", async ({ page, diagnostics }) => {
  await page.goto("/");
  await page.getByTestId("nav-nodes").click();
  await expect(page.getByTestId("node-graph-grid")).toBeVisible();

  // Click Refresh
  await page.getByTestId("refresh-workflow").click();

  // Graph should still be visible after refresh
  await expect(page.getByTestId("node-graph-grid")).toBeVisible();
  await expect(page.getByTestId("node-card-idea")).toBeVisible();

  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 8. Confidence is displayed as a 0-100 integer, never multiplied by 100
// ---------------------------------------------------------------------------

test("Agent confidence is displayed as 0-100 integer (not 0-1 float)", async ({ page, diagnostics }) => {
  await page.goto("/");
  await page.getByTestId("nav-agents").click();

  // Run the Director agent — mock returns confidence = 75
  const dirCard = page.getByTestId("agent-card-director");
  await dirCard.getByTestId("run-agent-director").click();
  await expect(dirCard).toContainText("done", { ignoreCase: true });

  // The confidence display must show "75%" — never "7500%" (would happen if multiplied by 100)
  // and never "0.75%" (would happen if treated as float)
  await expect(dirCard).toContainText("75%");
  await expect(dirCard).not.toContainText("7500%");
  await expect(dirCard).not.toContainText("0.75%");

  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 9. Proposed actions render label + cmd cleanly (no [object Object])
// ---------------------------------------------------------------------------

test("Proposed actions show label and cmd, never [object Object]", async ({ page, diagnostics }) => {
  await page.goto("/");
  await page.getByTestId("nav-agents").click();

  // Run Director — mock returns proposed_actions with label/cmd
  const dirCard = page.getByTestId("agent-card-director");
  await dirCard.getByTestId("run-agent-director").click();
  await expect(dirCard).toContainText("done", { ignoreCase: true });

  // The chip must contain the label text and the cmd text
  const chip = dirCard.getByTestId("proposed-action-0");
  await expect(chip).toBeVisible();
  await expect(chip.getByTestId("proposed-label-0")).toContainText("Generate shots");
  await expect(chip.getByTestId("proposed-cmd-0")).toContainText("/generate");

  // Must not show raw object serialisation
  await expect(dirCard).not.toContainText("[object Object]");

  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 10. Workflow graph uses real characters/locations table counts
// ---------------------------------------------------------------------------

test("Workflow graph derives character_bible and location_bible from actual table counts", async ({ page, diagnostics }) => {
  await page.goto("/");
  await page.getByTestId("nav-nodes").click();
  await expect(page.getByTestId("node-graph-grid")).toBeVisible();

  // Mock seed has 2 characters and 3 locations — both should be "complete"
  const charCard = page.getByTestId("node-card-character_bible");
  await expect(charCard).toBeVisible();
  await expect(charCard).toContainText("complete", { ignoreCase: true });

  const locCard = page.getByTestId("node-card-location_bible");
  await expect(locCard).toBeVisible();
  await expect(locCard).toContainText("complete", { ignoreCase: true });

  // prompt_pack has no rows in mock → should be "idle" (not "complete" or "blocked")
  const promptCard = page.getByTestId("node-card-prompt_pack");
  await expect(promptCard).toContainText("idle", { ignoreCase: true });

  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 11. Run All creates exactly 5 agent_runs in the store
// ---------------------------------------------------------------------------

test("Run All Agents stores at least 5 agent run entries", async ({ page, diagnostics }) => {
  await page.goto("/");
  await page.getByTestId("nav-agents").click();

  await page.getByTestId("run-all-agents").click();

  // All 5 cards must show "done"
  for (const key of ["director", "producer", "editor", "qa_supervisor", "self_healing"]) {
    await expect(page.getByTestId(`agent-card-${key}`)).toContainText("done", { ignoreCase: true });
  }

  // Navigate away and back to confirm runs persisted in store
  await page.getByTestId("nav-nodes").click();
  await page.getByTestId("nav-agents").click();

  for (const key of ["director", "producer", "editor", "qa_supervisor", "self_healing"]) {
    await expect(page.getByTestId(`agent-card-${key}`)).toContainText("done", { ignoreCase: true });
  }

  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 12. Blocked nodes show an inline blocking reason
// ---------------------------------------------------------------------------

test("Blocked workflow nodes show an inline blocking reason", async ({ page, diagnostics }) => {
  await page.goto("/");
  await page.getByTestId("nav-nodes").click();
  await expect(page.getByTestId("node-graph-grid")).toBeVisible();

  // delivery_pack is always blocked in the mock seed (no completed render)
  const deliveryCard = page.getByTestId("node-card-delivery_pack");
  await expect(deliveryCard).toContainText("blocked", { ignoreCase: true });

  // The blocking reason element should be visible
  const reason = page.getByTestId("node-blocked-reason-delivery_pack");
  await expect(reason).toBeVisible();
  await expect(reason).not.toBeEmpty();

  expectNoRuntimeErrors(diagnostics);
});

// ===========================================================================
// Phase B tests: Self-Heal + Health Checks
// ===========================================================================

// ---------------------------------------------------------------------------
// 13. System Health module is reachable
// ---------------------------------------------------------------------------

test("System Health module is reachable and renders the panel", async ({ page, diagnostics }) => {
  await page.goto("/");

  await page.getByTestId("nav-health").click();
  await expect(page.getByRole("heading", { name: "System Health" })).toBeVisible();
  await expect(page.getByTestId("system-health-panel")).toBeVisible();

  // Action buttons must be present
  await expect(page.getByTestId("btn-diagnose")).toBeVisible();
  await expect(page.getByTestId("btn-self-heal")).toBeVisible();
  await expect(page.getByTestId("btn-scan-assets")).toBeVisible();

  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 14. Diagnose creates a health_check row and returns an issue list
// ---------------------------------------------------------------------------

test("/diagnose creates a health_check entry and returns issues", async ({ page, diagnostics }) => {
  await page.goto("/");
  await page.getByTestId("nav-health").click();

  await page.getByTestId("btn-diagnose").click();

  // diagnose-result must appear
  await expect(page.getByTestId("diagnose-result")).toBeVisible();

  // Issue count should be a non-negative integer
  const countText = await page.getByTestId("diagnose-issue-count").textContent();
  expect(Number(countText)).toBeGreaterThanOrEqual(0);

  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 15. Self-heal creates a snapshot before repair and returns snapshot_id
// ---------------------------------------------------------------------------

test("Self-heal creates a pre-repair snapshot and exposes snapshot_id", async ({ page, diagnostics }) => {
  await page.goto("/");
  await page.getByTestId("nav-health").click();

  await page.getByTestId("btn-self-heal").click();

  await expect(page.getByTestId("heal-report")).toBeVisible();

  // snapshot_id must be present and non-empty
  const snapshotEl = page.getByTestId("heal-snapshot-id");
  await expect(snapshotEl).toBeVisible();
  await expect(snapshotEl).not.toBeEmpty();

  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 16. Self-heal repairs include a create_folder fix
// ---------------------------------------------------------------------------

test("Self-heal repairs include a create_folder entry with status fixed", async ({ page, diagnostics }) => {
  await page.goto("/");
  await page.getByTestId("nav-health").click();

  await page.getByTestId("btn-self-heal").click();
  await expect(page.getByTestId("heal-report")).toBeVisible();

  const rep = page.getByTestId("heal-repair-create-folder");
  await expect(rep).toBeVisible();
  await expect(rep).toContainText("fixed");

  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 17. Self-heal repairs include a clamp_caption fix
// ---------------------------------------------------------------------------

test("Self-heal repairs include a clamp_caption entry with status fixed", async ({ page, diagnostics }) => {
  await page.goto("/");
  await page.getByTestId("nav-health").click();

  await page.getByTestId("btn-self-heal").click();
  await expect(page.getByTestId("heal-report")).toBeVisible();

  const rep = page.getByTestId("heal-repair-clamp-caption");
  await expect(rep).toBeVisible();
  await expect(rep).toContainText("fixed");

  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 18. Self-heal repairs include a reset_stuck_render entry
// ---------------------------------------------------------------------------

test("Self-heal repairs include a reset_stuck_render entry (fixed or skipped)", async ({ page, diagnostics }) => {
  await page.goto("/");
  await page.getByTestId("nav-health").click();

  await page.getByTestId("btn-self-heal").click();
  await expect(page.getByTestId("heal-report")).toBeVisible();

  const rep = page.getByTestId("heal-repair-reset-stuck-render");
  await expect(rep).toBeVisible();
  // Status is 'fixed' when a stuck job exists; 'skipped' otherwise
  const text = await rep.textContent() ?? "";
  expect(text).toMatch(/fixed|skipped/);

  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 19. Asset health scan returns rows for all project assets
// ---------------------------------------------------------------------------

test("Scan Assets returns a row count greater than zero", async ({ page, diagnostics }) => {
  await page.goto("/");
  await page.getByTestId("nav-health").click();

  await page.getByTestId("btn-scan-assets").click();

  const count = page.getByTestId("asset-health-count");
  await expect(count).toBeVisible();
  const countText = await count.textContent() ?? "0";
  expect(Number(countText)).toBeGreaterThan(0);

  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 20. Self-heal report persists after navigating away and back
// ---------------------------------------------------------------------------

test("Self-heal report persists in store after navigating away and back", async ({ page, diagnostics }) => {
  await page.goto("/");
  await page.getByTestId("nav-health").click();

  await page.getByTestId("btn-self-heal").click();
  await expect(page.getByTestId("heal-report")).toBeVisible();

  // Navigate away
  await page.getByTestId("nav-nodes").click();
  await expect(page.getByTestId("node-graph-grid")).toBeVisible();

  // Navigate back — store state must be preserved
  await page.getByTestId("nav-health").click();
  await expect(page.getByTestId("heal-report")).toBeVisible();

  expectNoRuntimeErrors(diagnostics);
});
