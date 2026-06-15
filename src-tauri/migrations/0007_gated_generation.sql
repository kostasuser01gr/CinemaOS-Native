-- Migration 0007: Gated generation audit trail (Phase I).
-- Extends quota_events with model/token tracking columns.
-- Adds gemini_gated_events for full gated generation audit trail.
-- No secrets stored. No API keys. No OAuth tokens.

-- Extend quota_events with per-call metadata (all nullable for ALTER TABLE compatibility)
ALTER TABLE quota_events ADD COLUMN model               TEXT;
ALTER TABLE quota_events ADD COLUMN action              TEXT;
ALTER TABLE quota_events ADD COLUMN prompt_tokens_est   INTEGER DEFAULT 0;
ALTER TABLE quota_events ADD COLUMN output_tokens_limit INTEGER DEFAULT 0;
ALTER TABLE quota_events ADD COLUMN credits_estimated   INTEGER DEFAULT 0;
ALTER TABLE quota_events ADD COLUMN credits_confirmed   INTEGER DEFAULT 0;
ALTER TABLE quota_events ADD COLUMN confirmation_source TEXT    DEFAULT 'user';

-- Full audit log for gated generation calls
CREATE TABLE IF NOT EXISTS gemini_gated_events (
    id                   TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(8)))),
    created_at           TEXT NOT NULL DEFAULT (datetime('now')),
    route                TEXT NOT NULL,
    action               TEXT NOT NULL,
    model                TEXT NOT NULL,
    confirmation_source  TEXT NOT NULL DEFAULT 'user',
    prompt_tokens_est    INTEGER NOT NULL DEFAULT 0,
    output_tokens_limit  INTEGER NOT NULL DEFAULT 0,
    credits_estimated    INTEGER NOT NULL DEFAULT 0,
    credits_confirmed    INTEGER NOT NULL DEFAULT 0,
    status               TEXT NOT NULL DEFAULT 'ok',
    validation_errors    TEXT NOT NULL DEFAULT '[]',
    error_redacted       TEXT,
    retry_suggested      INTEGER NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_gated_route    ON gemini_gated_events (route);
CREATE INDEX IF NOT EXISTS idx_gated_created  ON gemini_gated_events (created_at);
