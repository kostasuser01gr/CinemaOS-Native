# Phase J — AI Workflow Authoring Layer

## Overview

Phase J adds a **draft-first AI content authoring system** to CinemaOS Native.
AI-generated content is stored as `draft` artifacts and requires explicit human
approval + confirmation before being committed to any project table. Nothing is
ever auto-committed.

## Acceptance criteria (all met)

- [x] SQLite migration `0008_ai_draft_artifacts.sql` — 17-column table with cascade delete
- [x] 10 Rust commands (5 generation + list/get/approve/reject/commit)
- [x] 5 strict JSON schemas (scene_plan, prompt_pack, character_bible, location_bible, qa_suggestions)
- [x] Draft-first: every generation lands as `status='draft'`; commit requires `status='approved'` + `confirm=true`
- [x] Inline schema validator reused from `gen_gated.rs` via `pub(crate)` visibility
- [x] Gemini audit written to `gemini_gated_events` for every generation call
- [x] `pub(crate) redact_key` used in all error paths — no raw key ever logged
- [x] TypeScript types `AIDraftArtifact`, `AIDraftGenerateResult`, `AIDraftCommitResult`
- [x] `aiDrafts` namespace in `commands/index.ts` binding all 10 commands
- [x] 10 mock backend cases with `mockDraftContent()` + `countDraftRows()` helpers
- [x] Store state: `aiDraftArtifacts`, `selectedDraft`; 11 store actions
- [x] `AIDraftsPanel` component: type selector, brief input, draft list, detail/preview, approve/reject/commit buttons
- [x] `nav-ai_drafts` nav item in Production group
- [x] `scripts/live-workflow-draft.sh` → `npm run live:workflow-draft`: opt-in guard, Keychain key, 1 scene_plan draft call, no commit, inspect:secrets
- [x] 121/121 Playwright tests (tests 104–121 are Phase J)
- [x] `cargo fmt` + `cargo check` clean (0 errors)
- [x] `typecheck` clean (0 errors)
- [x] `package:check` 38/38 passed
- [x] No image generation, no Veo generation, no auto-commit, no key exposure

## Constraints enforced (all)

- No auto-commit: generated content never written to project tables without `approve` + `commit(confirm=true)`
- No Veo generation
- No image generation  
- No external editors
- No capability gate bypass
- Raw Gemini key never logged, never returned to frontend
- All generation gated by capability DB query before API call
- `gemini_gated_events` audit row written for every generation attempt

## Database

Migration `0008_ai_draft_artifacts.sql` creates:

```sql
CREATE TABLE IF NOT EXISTS ai_draft_artifacts (
    id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(8)))),
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now')),
    project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    artifact_type TEXT NOT NULL,  -- scene_plan|prompt_pack|character_bible|location_bible|qa_suggestions
    source_route TEXT NOT NULL DEFAULT 'gemini_text',
    model TEXT NOT NULL DEFAULT '',
    title TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'draft',  -- draft|approved|rejected|committed
    schema_version TEXT NOT NULL DEFAULT '1.0',
    content_json TEXT NOT NULL DEFAULT '{}',
    validation_errors_json TEXT NOT NULL DEFAULT '[]',
    prompt_hash TEXT,
    source_context_hash TEXT,
    committed_at TEXT,
    committed_by TEXT DEFAULT 'user',
    notes TEXT
);
```

## Commit flow

```
generate_*_draft(confirm=true) → status='draft'
       ↓
approve_ai_draft_artifact(confirm=true) → status='approved'
       ↓
commit_ai_draft_artifact(confirm=true) → status='committed' + rows written
```

Reject is available from `draft` or `approved` → status='rejected' (terminal, cannot commit).

## Live script

```bash
npm run live:workflow-draft -- --confirm
```

- Loads Gemini key from macOS Keychain (never printed)
- Calls Gemini 1.5 Flash with structured JSON schema
- Prints title/scene count — NOT raw content
- Verifies no key in response
- Does NOT commit
- Runs `inspect:secrets`

## Test coverage

| Test | # | Description |
|------|---|-------------|
| confirm guard (scene_plan) | 104 | refuses without confirm=false |
| scene_plan draft result | 105 | returns correct shape |
| no auto-commit | 106 | status=draft, committed_at=null |
| list includes draft | 107 | freshly generated appears in list |
| approve transitions | 108 | draft→approved |
| approve confirm guard | 109 | refuses without confirm=false |
| reject transitions | 110 | draft→rejected |
| commit requires approved | 111 | fails on draft status |
| commit succeeds | 112 | approved→committed, rows_created |
| no key in response | 113 | no AIza/ya29 in result |
| prompt_pack draft | 114 | correct artifact_type |
| character_bible draft | 115 | correct artifact_type |
| location_bible draft | 116 | correct artifact_type |
| qa_suggestions draft | 117 | correct artifact_type |
| panel renders | 118 | nav-ai_drafts → panel visible |
| generate button | 119 | adds to draft list |
| store round-trip | 120 | generate→approve→commit |
| CLI guard mirror | 121 | mock mirrors shell opt-in |
