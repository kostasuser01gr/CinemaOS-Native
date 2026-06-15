-- Migration 0006: Gemini capability metadata (Phase H).
-- Stores discovered model capabilities — NO secrets, NO API keys.
-- Only safe metadata: model names, limits, supported actions, classification.

CREATE TABLE IF NOT EXISTS gemini_capabilities (
    id                   TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(8)))),
    discovered_at        TEXT NOT NULL DEFAULT (datetime('now')),
    model_name           TEXT NOT NULL,
    display_name         TEXT NOT NULL DEFAULT '',
    version              TEXT NOT NULL DEFAULT '',
    supported_actions_json TEXT NOT NULL DEFAULT '[]',
    input_token_limit    INTEGER NOT NULL DEFAULT 0,
    output_token_limit   INTEGER NOT NULL DEFAULT 0,
    capability_kind      TEXT NOT NULL DEFAULT 'unknown',
    available            INTEGER NOT NULL DEFAULT 1,
    notes                TEXT NOT NULL DEFAULT '',
    raw_redacted_json    TEXT
);

CREATE INDEX IF NOT EXISTS idx_gemini_capabilities_model ON gemini_capabilities (model_name);
CREATE INDEX IF NOT EXISTS idx_gemini_capabilities_kind  ON gemini_capabilities (capability_kind);
