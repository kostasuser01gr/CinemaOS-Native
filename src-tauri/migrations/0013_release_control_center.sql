-- Phase O: Release Control Center + Operator Runbooks + Recovery Drill System.
-- Append-only except explicit status updates on release_recovery_drills rows.
-- No secrets, OAuth tokens, or raw keys stored.
-- Exported reports redact token-shaped values.
PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS release_readiness_checks (
  id             TEXT PRIMARY KEY,
  created_at     TEXT NOT NULL,
  project_id     TEXT NOT NULL,
  check_name     TEXT NOT NULL,
  category       TEXT NOT NULL,
  status         TEXT NOT NULL CHECK(status IN ('pass','warn','fail')),
  severity       TEXT NOT NULL CHECK(severity IN ('info','warning','blocker','critical')),
  message        TEXT NOT NULL,
  details_json   TEXT NOT NULL DEFAULT '{}',
  suggested_fix  TEXT NOT NULL DEFAULT '',
  actor          TEXT NOT NULL DEFAULT 'system'
);
CREATE INDEX IF NOT EXISTS idx_rrc_project  ON release_readiness_checks(project_id);
CREATE INDEX IF NOT EXISTS idx_rrc_created  ON release_readiness_checks(created_at);
CREATE INDEX IF NOT EXISTS idx_rrc_status   ON release_readiness_checks(status);
CREATE INDEX IF NOT EXISTS idx_rrc_category ON release_readiness_checks(category);

CREATE TABLE IF NOT EXISTS release_manifests (
  id                    TEXT PRIMARY KEY,
  created_at            TEXT NOT NULL,
  project_id            TEXT NOT NULL,
  release_version       TEXT NOT NULL,
  git_branch            TEXT,
  git_commit            TEXT,
  build_status          TEXT NOT NULL DEFAULT 'unknown',
  test_status           TEXT NOT NULL DEFAULT 'unknown',
  package_status        TEXT NOT NULL DEFAULT 'unknown',
  db_status             TEXT NOT NULL DEFAULT 'unknown',
  security_status       TEXT NOT NULL DEFAULT 'unknown',
  observability_status  TEXT NOT NULL DEFAULT 'unknown',
  readiness_score       INTEGER NOT NULL DEFAULT 0,
  blocker_count         INTEGER NOT NULL DEFAULT 0,
  warning_count         INTEGER NOT NULL DEFAULT 0,
  files_changed_json    TEXT NOT NULL DEFAULT '[]',
  commands_run_json     TEXT NOT NULL DEFAULT '[]',
  checks_summary_json   TEXT NOT NULL DEFAULT '{}',
  redacted_report_json  TEXT NOT NULL DEFAULT '{}',
  actor                 TEXT NOT NULL DEFAULT 'system'
);
CREATE INDEX IF NOT EXISTS idx_rm_project ON release_manifests(project_id);
CREATE INDEX IF NOT EXISTS idx_rm_created ON release_manifests(created_at);

CREATE TABLE IF NOT EXISTS release_runbooks (
  id                   TEXT PRIMARY KEY,
  created_at           TEXT NOT NULL,
  project_id           TEXT NOT NULL,
  runbook_type         TEXT NOT NULL,
  title                TEXT NOT NULL,
  steps_json           TEXT NOT NULL DEFAULT '[]',
  expected_outcome_json TEXT NOT NULL DEFAULT '{}',
  severity             TEXT NOT NULL DEFAULT 'info',
  status               TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active','archived')),
  actor                TEXT NOT NULL DEFAULT 'system'
);
CREATE INDEX IF NOT EXISTS idx_rrb_project ON release_runbooks(project_id);
CREATE INDEX IF NOT EXISTS idx_rrb_type    ON release_runbooks(runbook_type);
CREATE INDEX IF NOT EXISTS idx_rrb_status  ON release_runbooks(status);

CREATE TABLE IF NOT EXISTS release_recovery_drills (
  id             TEXT PRIMARY KEY,
  created_at     TEXT NOT NULL,
  project_id     TEXT NOT NULL,
  drill_type     TEXT NOT NULL,
  status         TEXT NOT NULL DEFAULT 'planned' CHECK(status IN ('planned','running','passed','failed','skipped')),
  started_at     TEXT,
  completed_at   TEXT,
  input_json     TEXT NOT NULL DEFAULT '{}',
  result_json    TEXT NOT NULL DEFAULT '{}',
  failure_reason TEXT,
  actor          TEXT NOT NULL DEFAULT 'system'
);
CREATE INDEX IF NOT EXISTS idx_rrd_project ON release_recovery_drills(project_id);
CREATE INDEX IF NOT EXISTS idx_rrd_type    ON release_recovery_drills(drill_type);
CREATE INDEX IF NOT EXISTS idx_rrd_status  ON release_recovery_drills(status);

CREATE TABLE IF NOT EXISTS release_operator_events (
  id            TEXT PRIMARY KEY,
  created_at    TEXT NOT NULL,
  project_id    TEXT NOT NULL,
  event_type    TEXT NOT NULL,
  entity_type   TEXT NOT NULL DEFAULT 'system',
  entity_id     TEXT NOT NULL DEFAULT '',
  severity      TEXT NOT NULL DEFAULT 'info' CHECK(severity IN ('info','warning','blocker','critical')),
  message       TEXT NOT NULL,
  metadata_json TEXT NOT NULL DEFAULT '{}',
  actor         TEXT NOT NULL DEFAULT 'system'
);
CREATE INDEX IF NOT EXISTS idx_roe_project    ON release_operator_events(project_id);
CREATE INDEX IF NOT EXISTS idx_roe_event_type ON release_operator_events(event_type);
CREATE INDEX IF NOT EXISTS idx_roe_created    ON release_operator_events(created_at);

CREATE TABLE IF NOT EXISTS release_gate_decisions (
  id                   TEXT PRIMARY KEY,
  created_at           TEXT NOT NULL,
  project_id           TEXT NOT NULL,
  release_manifest_id  TEXT NOT NULL,
  decision             TEXT NOT NULL CHECK(decision IN ('approved','rejected','blocked','needs_review')),
  reason               TEXT NOT NULL DEFAULT '',
  approved_by          TEXT NOT NULL DEFAULT 'operator',
  readiness_score      INTEGER NOT NULL DEFAULT 0,
  blocker_count        INTEGER NOT NULL DEFAULT 0,
  warning_count        INTEGER NOT NULL DEFAULT 0,
  conditions_json      TEXT NOT NULL DEFAULT '[]',
  actor                TEXT NOT NULL DEFAULT 'system'
);
CREATE INDEX IF NOT EXISTS idx_rgd_project  ON release_gate_decisions(project_id);
CREATE INDEX IF NOT EXISTS idx_rgd_manifest ON release_gate_decisions(release_manifest_id);
CREATE INDEX IF NOT EXISTS idx_rgd_decision ON release_gate_decisions(decision);
