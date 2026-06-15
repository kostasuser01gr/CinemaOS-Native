-- ============================================================
-- CinemaOS Native — SQLite schema (0001_init)
-- One DB at ~/CinemaOS/cinemaos.db. Binaries live on disk; rows store
-- metadata + relative paths. Everything is scoped by project_id.
-- Story hierarchy is project → act → sequence → scene → shot, so the
-- model scales to feature-length without artificial limits.
-- ============================================================

PRAGMA foreign_keys = ON;
PRAGMA journal_mode = WAL;

-- ---------- projects ----------
CREATE TABLE IF NOT EXISTS projects (
  id           TEXT PRIMARY KEY,
  title        TEXT NOT NULL,
  episode      TEXT,
  format       TEXT NOT NULL DEFAULT '9:16',
  res_w        INTEGER NOT NULL DEFAULT 1080,
  res_h        INTEGER NOT NULL DEFAULT 1920,
  fps          INTEGER NOT NULL DEFAULT 24,
  target_min   INTEGER,                 -- seconds
  target_max   INTEGER,
  phase        TEXT NOT NULL DEFAULT 'Development',
  deadline     TEXT,
  style        TEXT,
  logline      TEXT,
  budget_credits INTEGER,               -- user-set guardrail; NULL = no cap
  archived     INTEGER NOT NULL DEFAULT 0,
  created_at   TEXT NOT NULL,
  updated_at   TEXT NOT NULL
);

-- ---------- story hierarchy ----------
CREATE TABLE IF NOT EXISTS acts (
  id          TEXT PRIMARY KEY,
  project_id  TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  n           INTEGER NOT NULL,
  title       TEXT,
  purpose     TEXT,
  ord         INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS sequences (
  id          TEXT PRIMARY KEY,
  act_id      TEXT NOT NULL REFERENCES acts(id) ON DELETE CASCADE,
  project_id  TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  n           INTEGER NOT NULL,
  title       TEXT,
  ord         INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS scenes (
  id          TEXT PRIMARY KEY,
  sequence_id TEXT REFERENCES sequences(id) ON DELETE SET NULL,
  project_id  TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  n           INTEGER NOT NULL,
  title       TEXT,
  dur         REAL NOT NULL DEFAULT 0,   -- target seconds
  purpose     TEXT,
  beat        TEXT,                      -- Hook|Inciting|Rising|Escalation|Climax|Cliffhanger
  status      TEXT NOT NULL DEFAULT 'planning',
  notes       TEXT,
  ord         INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS shots (
  id           TEXT PRIMARY KEY,
  scene_id     TEXT NOT NULL REFERENCES scenes(id) ON DELETE CASCADE,
  project_id   TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  code         TEXT NOT NULL,            -- e.g. S1-03
  idx          INTEGER NOT NULL,         -- global order
  t            REAL NOT NULL DEFAULT 0,  -- start offset within cut
  dur          REAL NOT NULL DEFAULT 6,
  characters   TEXT,                     -- JSON array of character ids
  location     TEXT REFERENCES locations(id) ON DELETE SET NULL,
  action       TEXT,
  framing      TEXT,
  camera       TEXT,
  lighting     TEXT,
  dialogue     TEXT,
  sound        TEXT,
  route        TEXT NOT NULL DEFAULT 'veo',   -- veo|image|manual
  status       TEXT NOT NULL DEFAULT 'planned',-- planned|queued|generated|approved|rejected
  clip_id      TEXT REFERENCES assets(id) ON DELETE SET NULL,
  rating       INTEGER NOT NULL DEFAULT 0,
  regen_count  INTEGER NOT NULL DEFAULT 0,
  cost_credits INTEGER NOT NULL DEFAULT 0,    -- per-shot accumulated spend
  notes        TEXT
);

-- ---------- bibles ----------
CREATE TABLE IF NOT EXISTS characters (
  id          TEXT PRIMARY KEY,
  project_id  TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  name        TEXT NOT NULL,
  role        TEXT,
  face        TEXT, hair TEXT, build TEXT, wardrobe TEXT, arc TEXT,
  ref_prompt  TEXT,
  rules       TEXT,
  approved    INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS locations (
  id          TEXT PRIMARY KEY,
  project_id  TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  name        TEXT NOT NULL,
  lighting    TEXT, weather TEXT, props TEXT, ambience TEXT,
  img_prompt  TEXT,
  rules       TEXT
);

-- ---------- prompts ----------
-- Editable prompt records, decoupled from shots so templates + history persist.
CREATE TABLE IF NOT EXISTS prompts (
  id          TEXT PRIMARY KEY,
  project_id  TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  shot_id     TEXT REFERENCES shots(id) ON DELETE CASCADE,
  kind        TEXT NOT NULL,    -- planner|qa|image|veo_t2v|veo_i2v|regen|voice|sound|caption|process
  body        TEXT NOT NULL,
  negative    TEXT,
  version     INTEGER NOT NULL DEFAULT 1,
  created_at  TEXT NOT NULL
);

-- ---------- assets / clips ----------
CREATE TABLE IF NOT EXISTS assets (
  id          TEXT PRIMARY KEY,
  project_id  TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  shot_id     TEXT REFERENCES shots(id) ON DELETE SET NULL,
  filename    TEXT NOT NULL,
  type        TEXT NOT NULL,    -- video|image|voice|music|sfx|export|note
  source      TEXT,             -- 'Veo route' | 'Imagen' | 'Manual import' | 'FFmpeg'
  rel_path    TEXT NOT NULL,    -- relative to project folder
  duration    REAL,
  resolution  TEXT,
  fps         INTEGER,
  status      TEXT NOT NULL DEFAULT 'generated', -- generated|imported|approved|rejected
  rating      INTEGER NOT NULL DEFAULT 0,
  version     INTEGER NOT NULL DEFAULT 1,
  seed        INTEGER,
  bytes       INTEGER,
  notes       TEXT,
  created_at  TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS captions (
  id          TEXT PRIMARY KEY,
  project_id  TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  shot_id     TEXT REFERENCES shots(id) ON DELETE SET NULL,
  text        TEXT NOT NULL,
  start       REAL NOT NULL,
  end         REAL NOT NULL,
  ord         INTEGER NOT NULL DEFAULT 0
);

-- ---------- timeline ----------
CREATE TABLE IF NOT EXISTS timeline_tracks (
  id          TEXT PRIMARY KEY,
  project_id  TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  kind        TEXT NOT NULL,    -- video|voice|music|sfx|captions|overlay
  ord         INTEGER NOT NULL DEFAULT 0,
  enabled     INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS timeline_items (
  id          TEXT PRIMARY KEY,
  track_id    TEXT NOT NULL REFERENCES timeline_tracks(id) ON DELETE CASCADE,
  project_id  TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  ref_kind    TEXT NOT NULL,    -- asset|caption|title|black
  ref_id      TEXT,             -- asset/caption id (NULL for title/black cards)
  start       REAL NOT NULL,
  trim_in     REAL NOT NULL DEFAULT 0,
  trim_out    REAL,
  dur         REAL,
  vol         REAL NOT NULL DEFAULT 0,    -- dB
  muted       INTEGER NOT NULL DEFAULT 0,
  fade_in     REAL NOT NULL DEFAULT 0,
  fade_out    REAL NOT NULL DEFAULT 0,
  transition  TEXT NOT NULL DEFAULT 'cut',
  duck        INTEGER NOT NULL DEFAULT 0, -- music ducks under dialogue
  ord         INTEGER NOT NULL DEFAULT 0,
  payload     TEXT              -- JSON: caption style, title text, watermark, opacity
);

-- ---------- render jobs ----------
CREATE TABLE IF NOT EXISTS render_jobs (
  id          TEXT PRIMARY KEY,
  project_id  TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  preset      TEXT NOT NULL,    -- Draft Preview|Final Submission|Archive Master|Audio-only|Captions SRT
  render_mode TEXT NOT NULL DEFAULT 'simulated_render', -- real_render|simulated_render|missing_media|ffmpeg_unavailable
  status      TEXT NOT NULL DEFAULT 'queued', -- queued|running|done|failed|cancelled
  progress    REAL NOT NULL DEFAULT 0,
  stage       TEXT,
  range_in    REAL, range_out REAL,           -- optional render range
  out_path    TEXT,
  bytes       INTEGER,
  probe_json  TEXT,             -- ffprobe -print_format json output
  log_path    TEXT,             -- relative path to render_*.log
  error       TEXT,
  started_at  TEXT,
  finished_at TEXT
);

-- ---------- qa ----------
CREATE TABLE IF NOT EXISTS qa_checks (
  id          TEXT PRIMARY KEY,
  project_id  TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  run_id      TEXT NOT NULL,    -- groups a single QA run
  check_id    TEXT NOT NULL,    -- final|res|aspect|dur|shots|caps|audio|wm|heygen|logos|note|drive
  label       TEXT NOT NULL,
  ok          INTEGER NOT NULL,
  detail      TEXT,
  fix_action  TEXT,             -- command id the "Fix" button dispatches
  at          TEXT NOT NULL
);

-- ---------- google route status ----------
CREATE TABLE IF NOT EXISTS api_route_status (
  route       TEXT PRIMARY KEY, -- gemini|image|veo|drive
  model_id    TEXT,
  status      TEXT NOT NULL,    -- available|limited|unavailable|unknown|error
  detail      TEXT,
  last_error  TEXT,
  checked_at  TEXT
);

-- ---------- logs ----------
CREATE TABLE IF NOT EXISTS command_logs (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  project_id  TEXT,
  ts          TEXT NOT NULL,
  level       TEXT NOT NULL,    -- ok|info|warn|err
  source      TEXT,             -- chat|ui|render|gen|drive|system
  command     TEXT,             -- action id, when applicable
  msg         TEXT NOT NULL
);

-- ---------- quota / credit ledger ----------
CREATE TABLE IF NOT EXISTS quota_events (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  project_id  TEXT REFERENCES projects(id) ON DELETE CASCADE,
  ts          TEXT NOT NULL,
  route       TEXT NOT NULL,    -- gemini|image|veo
  kind        TEXT NOT NULL,    -- estimate|confirmed|failed|refund
  shot_id     TEXT,
  credits     INTEGER NOT NULL DEFAULT 0,
  note        TEXT
);

-- ---------- delivery packs ----------
CREATE TABLE IF NOT EXISTS delivery_packs (
  id           TEXT PRIMARY KEY,
  project_id   TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  items        TEXT NOT NULL,   -- JSON array of {label, rel_path}
  drive_link   TEXT,
  drive_folder TEXT,
  process_note TEXT,            -- markdown
  prompt_log   TEXT,            -- JSON
  created_at   TEXT NOT NULL,
  uploaded_at  TEXT
);

-- ---------- version history ----------
CREATE TABLE IF NOT EXISTS versions (
  id            TEXT PRIMARY KEY,
  project_id    TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  label         TEXT NOT NULL,  -- v1, v2, ...
  snapshot_path TEXT NOT NULL,  -- relative path to versions/<label>.json
  summary       TEXT,
  at            TEXT NOT NULL
);

-- ---------- indexes ----------
CREATE INDEX IF NOT EXISTS idx_shots_project   ON shots(project_id, idx);
CREATE INDEX IF NOT EXISTS idx_shots_scene      ON shots(scene_id);
CREATE INDEX IF NOT EXISTS idx_assets_project   ON assets(project_id);
CREATE INDEX IF NOT EXISTS idx_assets_shot      ON assets(shot_id);
CREATE INDEX IF NOT EXISTS idx_tlitems_project  ON timeline_items(project_id, track_id, ord);
CREATE INDEX IF NOT EXISTS idx_captions_project ON captions(project_id, ord);
CREATE INDEX IF NOT EXISTS idx_logs_project     ON command_logs(project_id, id DESC);
CREATE INDEX IF NOT EXISTS idx_quota_project    ON quota_events(project_id, id DESC);
CREATE INDEX IF NOT EXISTS idx_render_project   ON render_jobs(project_id, started_at DESC);
CREATE INDEX IF NOT EXISTS idx_qa_run           ON qa_checks(project_id, run_id);
