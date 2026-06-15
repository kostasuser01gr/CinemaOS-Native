-- Migration 0008: AI draft artifact system (Phase J).
-- Stores generated workflow content as drafts pending approval + commit.
-- No secrets stored. No API keys. No OAuth tokens. No auto-commit.

CREATE TABLE IF NOT EXISTS ai_draft_artifacts (
    id                    TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(8)))),
    created_at            TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at            TEXT NOT NULL DEFAULT (datetime('now')),
    project_id            TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    artifact_type         TEXT NOT NULL, -- scene_plan|prompt_pack|character_bible|location_bible|qa_suggestions
    source_route          TEXT NOT NULL DEFAULT 'gemini_text',
    model                 TEXT NOT NULL DEFAULT '',
    title                 TEXT NOT NULL DEFAULT '',
    status                TEXT NOT NULL DEFAULT 'draft', -- draft|approved|rejected|committed
    schema_version        TEXT NOT NULL DEFAULT '1.0',
    content_json          TEXT NOT NULL DEFAULT '{}',
    validation_errors_json TEXT NOT NULL DEFAULT '[]',
    prompt_hash           TEXT,
    source_context_hash   TEXT,
    committed_at          TEXT,
    committed_by          TEXT DEFAULT 'user',
    notes                 TEXT
);

CREATE INDEX IF NOT EXISTS idx_ai_draft_project  ON ai_draft_artifacts (project_id);
CREATE INDEX IF NOT EXISTS idx_ai_draft_status   ON ai_draft_artifacts (status);
CREATE INDEX IF NOT EXISTS idx_ai_draft_type     ON ai_draft_artifacts (artifact_type);
CREATE INDEX IF NOT EXISTS idx_ai_draft_created  ON ai_draft_artifacts (created_at);
