-- Phase V: Runtime diagnostics panel.
-- Append-only event log (one row per event) + optional session summaries.

CREATE TABLE IF NOT EXISTS runtime_diagnostics_events (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  created_at TEXT    NOT NULL DEFAULT (datetime('now')),
  project_id TEXT    NOT NULL,
  level      TEXT    NOT NULL DEFAULT 'info',
  category   TEXT    NOT NULL DEFAULT 'system',
  message    TEXT    NOT NULL,
  details_json TEXT,
  actor      TEXT    NOT NULL DEFAULT 'system'
);

CREATE TABLE IF NOT EXISTS runtime_diagnostics_sessions (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  started_at  TEXT NOT NULL DEFAULT (datetime('now')),
  ended_at    TEXT,
  project_id  TEXT NOT NULL,
  summary_json TEXT,
  actor       TEXT NOT NULL DEFAULT 'system'
);
