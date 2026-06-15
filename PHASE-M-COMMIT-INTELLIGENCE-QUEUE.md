# Phase M — Commit Intelligence + Plan Merge + Human Review Queue

Upgrades the Safe Commit Orchestrator from a single-plan apply/revert system into an
intelligent review workflow supporting plan comparison, conflict resolution suggestions,
merge groups, and a human review queue. All Phase L transactional guarantees are preserved.

## Constraints (unchanged from spec)

- No Veo generation. No image generation. No UI redesign. No fake modules.
- No external editors. No paid generation actions run automatically.
- No capability gate bypass. No auto-commit of generated content.
- No overwrite of project content without transaction + snapshot + audit trail.
- No deletion of draft/version/review/commit history.
- Phase L transactional guarantees are not weakened.

## New Tables (migration 0011)

| Table | Purpose |
|-------|---------|
| `ai_commit_review_queue` | One row per plan enqueued for human review. Status: pending→in_review→approved/rejected/applied/reverted/blocked. |
| `ai_commit_plan_links` | Relation between two plans: conflicts_with, supersedes, duplicates, depends_on, merge_candidate. |
| `ai_commit_resolution_suggestions` | Deterministic fix suggestions for each conflict: rename, skip, merge, update_existing, manual_review, split_plan. |
| `ai_commit_merge_groups` | A named group of plans to be applied together. Status: draft→validated→applied/rejected. |
| `ai_commit_merge_items` | Items in a merge group; each references a plan. Status: included, excluded, conflict. |

All tables are append-only. Status transitions only move forward; records are never deleted.

## New Commands (12)

| Command | Confirm | Description |
|---------|---------|-------------|
| `enqueue_ai_commit_plan` | — | Add a plan to the human review queue. Status = blocked if plan has blockers. |
| `list_ai_commit_review_queue` | — | List all queue rows for a project. |
| `update_ai_commit_queue_status` | required for approved/rejected/blocked/applied/reverted | Transition a queue row's status, optionally set review_notes. |
| `compare_ai_commit_plans` | — | Deterministically compare two plans; store a plan link. Returns conflicts, shared_targets, safe_to_apply_together, recommended_order. |
| `inspect_ai_commit_plan_links` | — | List all plan links for a project. |
| `generate_ai_commit_resolution_suggestions` | — | Generate deterministic resolution suggestions for a plan's blockers/warnings. |
| `apply_ai_commit_resolution_suggestion` | required | Mark a suggestion accepted; append review event to the draft. |
| `create_ai_commit_merge_group` | — | Create a merge group for N plans (all must be status=planned, same project). |
| `validate_ai_commit_merge_group` | — | Re-run conflict detection; set status=validated if no blockers, draft otherwise. |
| `apply_ai_commit_merge_group` | required | Apply all included plans sequentially using Phase L mechanics. Rolls back on first failure. |
| `reject_ai_commit_merge_group` | required | Mark a merge group rejected. Cannot reject an applied group. |
| `export_ai_commit_queue_report` | — | Export redacted queue report. `AIza`, `ya29.`, `access_token`, `refresh_token` → `[REDACTED]` in review_notes. |

## Plan Comparison Logic

`compare_ai_commit_plans` is fully deterministic (no Gemini):

1. **Row conflicts (blocker)**: same `target_table` + same `target_id` targeted by both plans.
2. **Duplicate inserts (warning)**: both plans insert a row in the same table with the same title/name/body value.
3. **Shared tables**: the union of target tables from both plans.
4. **Relation type**: `conflicts_with` (blocker), `merge_candidate` (shared tables, no blocker), `depends_on` (no overlap).
5. **Recommended order**: character_bible → location_bible → scene_plan → prompt_pack.

## Resolution Suggestion Types

| Type | When triggered |
|------|----------------|
| `skip` | Plan has no items, or an empty/missing array |
| `rename` | Duplicate title in scene_plan |
| `update_existing` | Duplicate name in character_bible or location_bible |
| `split_plan` | Scene plan exceeds 12 scenes |
| `manual_review` | qa_suggestions artifact, unsupported type, image/video route, unrecognized conflict |
| `merge` | (available for future use) |

## Merge Group Apply Sequence

For each `included` plan in `ord` order:

1. Load plan; assert status=planned and no blockers.
2. Load draft; assert status=approved.
3. Pre-apply snapshot: count rows per target table.
4. Build undo manifest from pending operations.
5. Begin transaction.
6. Insert snapshot row.
7. Insert undo record (status=available).
8. For each operation: apply insert or update via Phase L helpers (`apply_insert`, `apply_update`).
9. Mark draft status=committed; append "committed" review event.
10. Mark plan status=applied, set rows_applied + snapshot_id.
11. Commit transaction.

On any failure: transaction rolls back; merge group status reverts to 'draft'; remaining plans are not applied.

## UI Changes

Two new tabs added to `AIDraftsPanel`:

- **Queue tab** (`data-testid="review-queue-tab"`): lists all review queue rows for the project.
  Allows starting review, approving, rejecting, and generating resolution suggestions per row.
- **Merge tab** (`data-testid="merge-group-tab"`): plan comparison input, checkbox plan selector,
  merge group creation with optional title, validate/apply/reject lifecycle for the active group.

## Testing

```bash
# Phase M unit smoke
npm run workflow-commit-queue:smoke -- --confirm

# Phase M e2e only
npx playwright test tests/e2e/phase-m.spec.ts

# Full suite
npx playwright test --retries=1
```

25 tests, 164–188. 188/188 pass with retries=1.

## Token Redaction

`export_ai_commit_queue_report` redacts `review_notes` containing:
- `AIza` (Gemini API key prefix)
- `ya29.` (Google OAuth access token prefix)
- `access_token`
- `refresh_token`

Original values remain in `ai_commit_review_queue.review_notes` in SQLite. Only the export JSON is redacted.
