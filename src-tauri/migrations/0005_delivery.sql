-- ============================================================
-- CinemaOS Ultra — Phase D schema additions (0005_delivery)
-- Extends delivery_packs with versioning + Drive upload tracking.
-- Adds drive_oauth_meta for non-token connection state (email, scopes).
-- SECURITY: raw OAuth tokens are NEVER stored here — Keychain only.
-- ============================================================

PRAGMA foreign_keys = ON;

-- Extend delivery_packs with versioning + Drive upload tracking.
-- Using ADD COLUMN (safe on existing rows; NULLable by default).
ALTER TABLE delivery_packs ADD COLUMN version TEXT;          -- 'v001', 'v002', …
ALTER TABLE delivery_packs ADD COLUMN local_path TEXT;       -- absolute path to delivery folder
ALTER TABLE delivery_packs ADD COLUMN drive_folder_id TEXT;  -- Drive folder id (NOT a URL, NOT a token)
ALTER TABLE delivery_packs ADD COLUMN drive_upload_status TEXT NOT NULL DEFAULT 'none'; -- none|uploading|done|failed
ALTER TABLE delivery_packs ADD COLUMN verified_at TEXT;      -- ISO timestamp when Drive upload verified
ALTER TABLE delivery_packs ADD COLUMN share_link TEXT;       -- public share URL (no token embedded)

-- Non-token Drive OAuth metadata only: connected_at, email, scopes.
-- id = 1 enforced so there is always exactly one row (UPSERT pattern).
-- Raw access_token and refresh_token live exclusively in macOS Keychain.
CREATE TABLE IF NOT EXISTS drive_oauth_meta (
    id            INTEGER PRIMARY KEY CHECK (id = 1),
    connected_at  TEXT,
    email         TEXT,      -- user display email only, safe to persist
    scopes        TEXT       -- space-separated scopes granted
);

CREATE INDEX IF NOT EXISTS idx_delivery_project ON delivery_packs(project_id, created_at DESC);
