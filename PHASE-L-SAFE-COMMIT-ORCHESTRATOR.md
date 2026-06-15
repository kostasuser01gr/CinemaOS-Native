# Phase L: Safe Commit Orchestrator + Transactional Apply + Undo Snapshots

## Overview

Phase L adds a deterministic, transactional layer between AI draft approval and project data
mutation. No generated content enters the project database without passing through a commit plan,
snapshot, and undo record. Every apply is fully reversible. Every revert is append-only.

## Database Tables (`0010_commit_orchestrator.sql`)

| Table | Purpose |
|---|---|
| `ai_commit_plans` | One plan per draft commit attempt; status: planned→applied→reverted/failed |
| `ai_commit_operations` | Per-row operations (insert/update/skip/conflict) with before/after JSON |
| `ai_commit_snapshots` | Pre-apply row count snapshot; created inside the apply transaction |
| `ai_commit_undo_records` | Undo manifest: insert IDs to delete, update before-state to restore |

All tables use `ON DELETE CASCADE` from `ai_commit_plans`. Revert marks rows as `reverted` —
it never deletes history rows.

## Rust Commands (`ai_commit_orchestrator.rs`)

| Command | Description |
|---|---|
| `plan_ai_draft_commit` | Build a dry-run plan for a draft; detect conflicts; pre-generate op target IDs |
| `get_ai_commit_plan` | Fetch plan + operations + conflicts by plan ID |
| `list_ai_commit_plans` | List all plans for a project, newest first |
| `apply_ai_commit_plan` | Transactionally apply a planned commit (requires `confirm=true`) |
| `revert_ai_commit_plan` | Revert an applied commit (requires `confirm=true`; append-only) |
| `get_ai_commit_snapshot` | Fetch the pre-apply snapshot by snapshot ID |
| `get_ai_commit_undo_record` | Fetch the latest undo record for a plan |
| `validate_ai_commit_plan` | Re-run conflict detection against a stored plan |
| `inspect_ai_commit_conflicts` | Conflict check only (no plan stored) |
| `export_ai_commit_audit_pack` | Export plan + ops + snapshot + undo record (tokens redacted) |

## Conflict Severity Levels

- **blocker** — prevents apply; must be resolved first
- **warning** — shown to user; does not block apply
- **info** — informational only

## Artifact-Specific Rules

| Type | Blocker if… | Warning if… |
|---|---|---|
| `scene_plan` | scenes missing or empty; duplicate title in project | >12 scenes |
| `prompt_pack` | prompts missing or empty; empty body | `image_future`/`video_future` route used |
| `character_bible` | characters missing or empty | duplicate name; empty `visual_notes` |
| `location_bible` | locations missing or empty | duplicate name; empty `lighting` |
| `qa_suggestions` | **always blocked** — requires manual review | — |
| other | unsupported type (blocker) | — |

## Apply Sequence

1. Verify plan status is `planned`
2. Verify no hard blockers in `blockers_json`
3. Verify draft status is `approved`
4. `BEGIN` transaction
5. Create `ai_commit_snapshots` row (pre-apply row counts)
6. Collect undo manifest (insert IDs, update before-states)
7. Create `ai_commit_undo_records` row
8. For each pending operation: `apply_insert` or `apply_update`
9. Update draft status → `committed`; set `committed_at`
10. Append `committed` event to `ai_draft_review_events`
11. Update plan: status → `applied`, `rows_applied`, `snapshot_id`, `applied_at`
12. `COMMIT`

## Revert Sequence

1. Verify plan status is `applied`
2. Verify an `available` undo record exists
3. `BEGIN` transaction
4. `DELETE` inserts by their pre-generated `target_id`s
5. Restore updates from `before_json`
6. Mark plan → `reverted`; set `reverted_at`
7. Mark undo record → `reverted`
8. Append `rollback` event to `ai_draft_review_events`
9. `COMMIT`

Note: draft status is NOT changed back to `approved` on revert. Draft history is untouched.

## Token Redaction

The audit export redacts strings containing: `AIza`, `ya29.`, `access_token`, `refresh_token`.
Replacement: `[REDACTED]`.

## UI (Commit Tab in AIDraftsPanel)

- **Create Commit Plan** — enabled only when draft is `approved`
- **Apply Plan** — enabled when plan status is `planned` and no blockers
- **Revert Plan** — enabled when plan status is `applied`
- **Export Audit** — always available once a plan exists
- Conflict panel: blockers (red), warnings (amber), info (blue)
- Operations list: color-coded by type (insert=green, update=blue, conflict=red, skip=grey)
- Snapshot and undo record status displayed after apply

## Smoke Script

```bash
npm run workflow-commit:smoke -- --confirm
```

Checks: source file presence, TypeScript typecheck, cargo check, Phase L Playwright tests,
secret scan. No Gemini calls. No auto-commit. No paid actions.

## Tests (143–163)

21 Playwright tests covering:
- Conflict detection (not-approved, approved, qa_suggestions blocker)
- Plan creation (blocker when not approved, success for approved)
- Plan retrieval (`get_ai_commit_plan`, `list_ai_commit_plans`)
- Apply guards (confirm required, blocked by conflicts)
- Apply happy path (snapshot created, undo record created)
- Snapshot and undo record retrieval
- Validate plan
- Revert guards (confirm required, cannot revert unapplied)
- Revert happy path (plan and undo marked reverted)
- Append-only invariant (plan + undo still exist after revert)
- Audit pack export (all fields, redacted=true)
- UI tab rendering
- Error cases (not_found for unknown draft/plan)

## Constraints Observed

- No Veo generation
- No image generation
- No UI redesign
- No fake modules
- No external editors
- No paid generation actions run automatically
- No capability gate bypass
- No auto-commit of generated content
- No project content overwrite without transaction + snapshot + audit trail
- No draft/version/review history deleted
