-- ============================================================
-- CinemaOS Ultra — Phase A schema additions (0004_ultra)
-- New tables: agent system, node graph, self-heal, health,
-- security audits, cost events, performance, asset health,
-- continuity, render presets, macros, command chains,
-- project snapshots.
-- ============================================================

PRAGMA foreign_keys = ON;

-- ---------- agent_runs ----------
-- One row per agent invocation. Agents write here so the UI can
-- display live status, confidence, and proposed actions.
CREATE TABLE IF NOT EXISTS agent_runs (
  id              TEXT PRIMARY KEY,
  project_id      TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  agent           TEXT NOT NULL,          -- director|producer|screenwriter|etc.
  action          TEXT NOT NULL,          -- human-readable task description
  status          TEXT NOT NULL DEFAULT 'pending', -- pending|running|done|failed|skipped
  confidence      INTEGER,                -- 0-100
  input_json      TEXT,                   -- JSON blob passed to agent
  output_json     TEXT,                   -- JSON blob returned by agent
  proposed_actions TEXT,                  -- JSON array of {label, cmd, args, risky}
  confirmed       INTEGER NOT NULL DEFAULT 0,
  error           TEXT,
  started_at      TEXT,
  finished_at     TEXT
);
CREATE INDEX IF NOT EXISTS idx_agent_runs_project ON agent_runs(project_id, started_at DESC);

-- ---------- project_snapshots ----------
-- Pre-repair, pre-render, and manual checkpoints. JSON blob is the
-- full serialised project (scenes, shots, assets, timeline, captions).
CREATE TABLE IF NOT EXISTS project_snapshots (
  id            TEXT PRIMARY KEY,
  project_id    TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  label         TEXT NOT NULL,            -- 'pre-repair'|'pre-render'|'manual'
  snapshot_json TEXT NOT NULL,
  trigger       TEXT,                     -- 'self-heal'|'render'|'user'|'agent'
  created_at    TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_snapshots_project ON project_snapshots(project_id, created_at DESC);

-- ---------- workflow_nodes ----------
-- One row per pipeline node per project. Status is computed and written
-- by the workflow module; the frontend reads it to paint the graph.
CREATE TABLE IF NOT EXISTS workflow_nodes (
  id              TEXT PRIMARY KEY,        -- composite: '<project_id>:<node_kind>'
  project_id      TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  kind            TEXT NOT NULL,
  status          TEXT NOT NULL DEFAULT 'idle', -- idle|ready|running|blocked|failed|complete
  label           TEXT NOT NULL,
  agent_owner     TEXT,
  estimated_cost  INTEGER,                 -- credits; NULL = no API cost
  error           TEXT,
  payload_json    TEXT,                    -- extra context JSON
  updated_at      TEXT NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_workflow_nodes_unique ON workflow_nodes(project_id, kind);

-- ---------- workflow_edges ----------
-- Static dependency graph. Re-seeded on every workflow refresh.
CREATE TABLE IF NOT EXISTS workflow_edges (
  id          TEXT PRIMARY KEY,
  project_id  TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  from_node   TEXT NOT NULL,
  to_node     TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_workflow_edges_project ON workflow_edges(project_id);

-- ---------- self_heal_reports ----------
CREATE TABLE IF NOT EXISTS self_heal_reports (
  id              TEXT PRIMARY KEY,
  project_id      TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  trigger         TEXT NOT NULL,           -- 'auto'|'manual'|'/diagnose'|'/self-heal'
  issues_found    INTEGER NOT NULL DEFAULT 0,
  issues_fixed    INTEGER NOT NULL DEFAULT 0,
  issues_skipped  INTEGER NOT NULL DEFAULT 0,
  report_json     TEXT NOT NULL,           -- JSON array of HealIssue
  snapshot_id     TEXT REFERENCES project_snapshots(id) ON DELETE SET NULL,
  created_at      TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_heal_reports_project ON self_heal_reports(project_id, created_at DESC);

-- ---------- health_checks ----------
-- Lightweight periodic system checks (DB, FFmpeg, disk).
CREATE TABLE IF NOT EXISTS health_checks (
  id            TEXT PRIMARY KEY,
  db_connected  INTEGER NOT NULL,
  ffmpeg_found  INTEGER NOT NULL,
  ffprobe_found INTEGER NOT NULL,
  storage_mb    INTEGER,
  db_size_kb    INTEGER,
  checked_at    TEXT NOT NULL
);

-- ---------- security_audits ----------
CREATE TABLE IF NOT EXISTS security_audits (
  id              TEXT PRIMARY KEY,
  project_id      TEXT REFERENCES projects(id) ON DELETE SET NULL,
  passed          INTEGER NOT NULL,
  checks_total    INTEGER NOT NULL DEFAULT 0,
  checks_passed   INTEGER NOT NULL DEFAULT 0,
  findings_json   TEXT,                    -- JSON array of SecurityFinding
  created_at      TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_security_audits_project ON security_audits(project_id, created_at DESC);

-- ---------- cost_events ----------
-- Every credit-spending action is recorded here for Cost Controller.
CREATE TABLE IF NOT EXISTS cost_events (
  id          TEXT PRIMARY KEY,
  project_id  TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  route       TEXT NOT NULL,               -- 'gemini_text'|'gemini_image'|'veo_video'
  action      TEXT NOT NULL,               -- human label
  credits     INTEGER NOT NULL,
  confirmed   INTEGER NOT NULL DEFAULT 0,
  shot_id     TEXT REFERENCES shots(id) ON DELETE SET NULL,
  agent       TEXT,
  created_at  TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_cost_events_project ON cost_events(project_id, created_at DESC);

-- ---------- performance_events ----------
-- Timing measurements: DB queries, renders, FFmpeg runs, asset scans.
CREATE TABLE IF NOT EXISTS performance_events (
  id          TEXT PRIMARY KEY,
  project_id  TEXT REFERENCES projects(id) ON DELETE SET NULL,
  kind        TEXT NOT NULL,               -- 'db_query'|'render'|'ffmpeg'|'asset_scan'|'agent'
  duration_ms INTEGER NOT NULL,
  detail      TEXT,
  created_at  TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_perf_events_kind ON performance_events(kind, created_at DESC);

-- ---------- asset_health ----------
-- Per-asset health snapshot. Re-run by /repair-assets or asset scan.
CREATE TABLE IF NOT EXISTS asset_health (
  id            TEXT PRIMARY KEY,
  asset_id      TEXT NOT NULL REFERENCES assets(id) ON DELETE CASCADE,
  project_id    TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  file_exists   INTEGER NOT NULL,
  size_bytes    INTEGER,
  is_orphaned   INTEGER NOT NULL DEFAULT 0,
  has_duplicate INTEGER NOT NULL DEFAULT 0,
  ffprobe_ok    INTEGER,
  issue         TEXT,
  checked_at    TEXT NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_asset_health_asset ON asset_health(asset_id);

-- ---------- continuity_checks ----------
-- Continuity Supervisor writes warnings here.
CREATE TABLE IF NOT EXISTS continuity_checks (
  id            TEXT PRIMARY KEY,
  project_id    TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  shot_id       TEXT REFERENCES shots(id) ON DELETE CASCADE,
  kind          TEXT NOT NULL,             -- character|wardrobe|location|lighting|time|props|emotional
  severity      TEXT NOT NULL DEFAULT 'warning', -- warning|error|info
  detail        TEXT NOT NULL,
  suggested_fix TEXT,
  status        TEXT NOT NULL DEFAULT 'open', -- open|resolved|ignored
  created_at    TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_continuity_project ON continuity_checks(project_id, status);

-- ---------- render_presets ----------
CREATE TABLE IF NOT EXISTS render_presets (
  id            TEXT PRIMARY KEY,
  project_id    TEXT REFERENCES projects(id) ON DELETE CASCADE,
  name          TEXT NOT NULL,
  preset_json   TEXT NOT NULL,             -- codec, bitrate, resolution, caption style, etc.
  is_default    INTEGER NOT NULL DEFAULT 0,
  is_builtin    INTEGER NOT NULL DEFAULT 0,
  created_at    TEXT NOT NULL
);

-- Seed built-in presets (project_id NULL = global).
INSERT OR IGNORE INTO render_presets (id, project_id, name, preset_json, is_default, is_builtin, created_at)
VALUES
  ('preset_draft', NULL, 'Draft',
   '{"codec":"libx264","crf":28,"preset":"ultrafast","audio_bitrate":"96k","scale":"1080:1920","suffix":"_draft"}',
   0, 1, datetime('now')),
  ('preset_review', NULL, 'Review',
   '{"codec":"libx264","crf":22,"preset":"fast","audio_bitrate":"128k","scale":"1080:1920","suffix":"_review"}',
   0, 1, datetime('now')),
  ('preset_final', NULL, 'Final',
   '{"codec":"libx264","crf":18,"preset":"slow","audio_bitrate":"192k","scale":"1080:1920","suffix":"_final"}',
   1, 1, datetime('now')),
  ('preset_archive', NULL, 'Archive Master',
   '{"codec":"libx264","crf":15,"preset":"veryslow","audio_bitrate":"320k","scale":"1080:1920","suffix":"_archive"}',
   0, 1, datetime('now'));

-- ---------- macros ----------
-- Saved command chains the user can replay.
CREATE TABLE IF NOT EXISTS macros (
  id          TEXT PRIMARY KEY,
  project_id  TEXT REFERENCES projects(id) ON DELETE CASCADE,
  name        TEXT NOT NULL,
  description TEXT,
  steps_json  TEXT NOT NULL,               -- JSON array of {cmd, args}
  created_at  TEXT NOT NULL
);

-- ---------- command_chains ----------
-- Runtime history of multi-step command executions (including macro runs).
CREATE TABLE IF NOT EXISTS command_chains (
  id          TEXT PRIMARY KEY,
  project_id  TEXT REFERENCES projects(id) ON DELETE CASCADE,
  macro_id    TEXT REFERENCES macros(id) ON DELETE SET NULL,
  label       TEXT NOT NULL DEFAULT 'chain',
  steps_json  TEXT NOT NULL,               -- JSON array of {cmd,args,status,result,ts}
  status      TEXT NOT NULL DEFAULT 'pending', -- pending|running|done|failed|rolled_back
  started_at  TEXT,
  finished_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_chains_project ON command_chains(project_id, started_at DESC);
