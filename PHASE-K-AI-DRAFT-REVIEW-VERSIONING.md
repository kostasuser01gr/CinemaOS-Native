# Phase K — AI Draft Review + Versioning + Diff Engine

**Status:** Complete  
**Tests:** 142/142 passing (21 new tests: 122–142)  
**Typecheck:** 0 errors  
**Cargo check:** 0 errors  
**Package check:** 41/41 PASS

---

## What Was Added

### SQLite Migration `0009_ai_draft_versions.sql`

Two new tables:

**`ai_draft_versions`** — append-only version history for every AI draft artifact.

| Column | Type | Notes |
|---|---|---|
| `id` | TEXT PK | 16-char hex (first 8 bytes of UUID) |
| `created_at` | TEXT | ISO-8601, auto |
| `draft_id` | TEXT FK | → `ai_draft_artifacts(id) ON DELETE CASCADE` |
| `version_number` | INTEGER | monotonically increasing per draft |
| `source` | TEXT | `generated` \| `edited` \| `forked` \| `rollback` \| `imported` |
| `content_json` | TEXT | full snapshot of content at this version |
| `validation_errors_json` | TEXT | JSON array of error strings |
| `content_hash` | TEXT | SHA-256 first 8 bytes as 16 hex chars |
| `notes` | TEXT | nullable |
| `created_by` | TEXT | `system` \| `user` |

UNIQUE constraint: `(draft_id, version_number)` — gaps impossible.

**`ai_draft_review_events`** — audit trail of all review actions.

| Column | Type | Notes |
|---|---|---|
| `id` | TEXT PK | |
| `created_at` | TEXT | ISO-8601, auto |
| `draft_id` | TEXT FK | → `ai_draft_artifacts(id) ON DELETE CASCADE` |
| `event_type` | TEXT | `created` \| `approved` \| `rejected` \| `committed` \| `edited` \| `forked` \| `rollback` \| `note_added` \| `status_changed` |
| `from_status` | TEXT | nullable |
| `to_status` | TEXT | nullable |
| `message` | TEXT | nullable |
| `actor` | TEXT | |
| `metadata_json` | TEXT | `{}` minimum |

---

### Rust Commands (`src-tauri/src/commands/ai_draft_review.rs`)

10 new `#[tauri::command]` functions:

| Command | Confirm required | Notes |
|---|---|---|
| `list_ai_draft_versions(draftId)` | No | Lazy-creates version 1 on first call |
| `get_ai_draft_version(id)` | No | Returns one version or error |
| `create_ai_draft_version(draftId, contentJson, notes?)` | Yes | Creates v1 lazily if needed first |
| `rollback_ai_draft_to_version(draftId, versionId)` | Yes | Creates new version (append-only) |
| `fork_ai_draft_artifact(draftId, title?)` | Yes | New artifact + v1 with source=forked |
| `duplicate_ai_draft_artifact(draftId)` | Yes | "Copy of …" title, new artifact |
| `add_ai_draft_review_note(draftId, note)` | Yes | Inserts note_added event |
| `list_ai_draft_review_events(draftId)` | No | Ordered by created_at ASC |
| `diff_ai_draft_versions(draftId, leftVersionId, rightVersionId)` | No | 500-row cap, token redaction |
| `preview_ai_draft_commit(draftId)` | No | Read-only; qa_suggestions always blocked |

**Diff engine** (`fn diff_values`) — recursive JSON diff using `BTreeSet<String>` for deterministic sorted-key traversal. Capped at 500 rows. Redacts strings containing `AIza`, `ya29.`, `access_token`, `refresh_token`.

**Content hash** — SHA-256 of UTF-8 content bytes, first 8 bytes as 16 lowercase hex chars.

**Append-only invariant** — rollback never deletes history. It creates a new version that copies content from the target version, setting `source=rollback`.

---

### TypeScript Bindings (`src/commands/index.ts`)

`aiDraftReview` namespace with 10 bindings exposing all Rust commands. Parameter naming follows Tauri camelCase convention (`draftId`, `versionId`, `contentJson`, `leftVersionId`, `rightVersionId`).

### Types (`src/commands/types.ts`)

Four new interfaces: `AIDraftVersion`, `AIDraftReviewEvent`, `DiffRow`, `DiffResult`, `CommitPreview`.

### Store (`src/store/index.ts`)

State fields:
- `draftVersions: AIDraftVersion[]`
- `draftReviewEvents: AIDraftReviewEvent[]`
- `draftDiff: DiffResult | null`
- `draftCommitPreview: CommitPreview | null`

Actions: `loadDraftVersions`, `createDraftVersion`, `rollbackDraft`, `forkDraft`, `duplicateDraft`, `addDraftNote`, `loadDraftEvents`, `diffDraftVersions`, `getDraftCommitPreview`.

### UI (`src/components/AIDraftsPanel.tsx`)

Detail pane extended with 5-tab strip:

| Tab | `data-testid` | Content |
|---|---|---|
| Content | `tab-content` | Original draft detail (approve/reject/commit) |
| Versions | `tab-versions` | Version list with Rollback, Fork, Duplicate |
| Timeline | `tab-timeline` | Audit event log + Add Note input |
| Diff | `tab-diff` | Version pickers + visual diff rendering |
| Preview | `tab-preview` | Commit preview with blocker list |

### Mock Backend (`src/store/mockBackend.ts`)

10 new switch cases mirroring all Rust command behaviors:
- Module-level `mockAIDraftVersions` and `mockAIDraftReviewEvents` arrays
- `mockSimpleHash(s)` — FNV-1a 32-bit hash → 8-char hex (deterministic)
- `mockDiffJson(left, right, path, rows)` — recursive diff matching Rust output shape

### Script + npm entry

- `scripts/workflow-draft-review-smoke.sh` — mock/local smoke test with `--confirm` guard
- `package.json`: `"workflow-draft:review-smoke": "bash scripts/workflow-draft-review-smoke.sh"`
- `scripts/package-check.sh`: migration 0009 check + script existence + guard checks

---

## Constraints (Unchanged)

- No Veo generation
- No image generation
- No UI redesign (tab strip added to existing detail pane only)
- No fake modules
- No external editors
- No paid generation actions run automatically
- No bypass of capability gates
- No auto-commit of generated content
- No overwrite of draft content without preserving version history

---

## Test Coverage

| Range | Description |
|---|---|
| 122 | `list_ai_draft_versions` lazy v1 creation |
| 123 | `list_ai_draft_versions` empty for unknown draft |
| 124 | `create_ai_draft_version` confirm guard |
| 125 | `create_ai_draft_version` version number increment |
| 126 | `get_ai_draft_version` by id |
| 127 | `rollback_ai_draft_to_version` confirm guard |
| 128 | Rollback creates new version (append-only) |
| 129 | `fork_ai_draft_artifact` confirm guard |
| 130 | Fork creates new artifact with new id |
| 131 | Duplicate creates "Copy of …" artifact |
| 132 | `add_ai_draft_review_note` confirm guard |
| 133 | Note creates `note_added` event |
| 134 | `list_ai_draft_review_events` filtered by draft |
| 135 | Diff identical versions → 0 rows |
| 136 | Diff changed versions → rows with change_type |
| 137 | Commit preview `can_commit=true` for approved |
| 138 | Commit preview blocks `qa_suggestions` |
| 139 | Commit preview blocks `draft` status |
| 140 | Store `loadDraftVersions` action |
| 141 | Store `diffDraftVersions` action |
| 142 | Panel tab strip renders all 5 tabs (UI) |
