-- Phase K: AI Draft Versioning + Review Events
-- Rules:
--   - ai_draft_versions is append-only; rollback creates new version, never deletes.
--   - ai_draft_review_events is append-only.
--   - No secrets, no OAuth tokens stored in either table.

CREATE TABLE IF NOT EXISTS ai_draft_versions (
    id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(8)))),
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    draft_id TEXT NOT NULL REFERENCES ai_draft_artifacts(id) ON DELETE CASCADE,
    version_number INTEGER NOT NULL,
    source TEXT NOT NULL DEFAULT 'generated',  -- generated|edited|forked|rollback|imported
    content_json TEXT NOT NULL DEFAULT '{}',
    validation_errors_json TEXT NOT NULL DEFAULT '[]',
    content_hash TEXT NOT NULL DEFAULT '',
    notes TEXT,
    created_by TEXT NOT NULL DEFAULT 'user'
);

CREATE INDEX IF NOT EXISTS idx_adv_draft_id    ON ai_draft_versions(draft_id);
CREATE INDEX IF NOT EXISTS idx_adv_version     ON ai_draft_versions(draft_id, version_number);
CREATE UNIQUE INDEX IF NOT EXISTS idx_adv_uniq ON ai_draft_versions(draft_id, version_number);

CREATE TABLE IF NOT EXISTS ai_draft_review_events (
    id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(8)))),
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    draft_id TEXT NOT NULL REFERENCES ai_draft_artifacts(id) ON DELETE CASCADE,
    event_type TEXT NOT NULL,
    -- created|approved|rejected|committed|edited|forked|rollback|note_added|status_changed
    from_status TEXT,
    to_status TEXT,
    message TEXT,
    actor TEXT NOT NULL DEFAULT 'user',
    metadata_json TEXT NOT NULL DEFAULT '{}'
);

CREATE INDEX IF NOT EXISTS idx_adre_draft_id ON ai_draft_review_events(draft_id);
CREATE INDEX IF NOT EXISTS idx_adre_created  ON ai_draft_review_events(created_at);
