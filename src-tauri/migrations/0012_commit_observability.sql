-- Migration 0012: Commit Observability + Review Analytics + Failure Replay
-- Phase N: Adds operational visibility for the AI draft → commit → review → apply lifecycle.
-- All tables are append-only except status updates on failure_replays rows.
-- No secrets are stored. Token-shaped values must be redacted before export.

CREATE TABLE IF NOT EXISTS ai_commit_metrics_snapshots (
  id                       TEXT    PRIMARY KEY,
  created_at               TEXT    NOT NULL,
  project_id               TEXT    NOT NULL,
  total_plans              INTEGER NOT NULL DEFAULT 0,
  planned_count            INTEGER NOT NULL DEFAULT 0,
  applied_count            INTEGER NOT NULL DEFAULT 0,
  reverted_count           INTEGER NOT NULL DEFAULT 0,
  failed_count             INTEGER NOT NULL DEFAULT 0,
  queued_count             INTEGER NOT NULL DEFAULT 0,
  blocked_count            INTEGER NOT NULL DEFAULT 0,
  merge_group_count        INTEGER NOT NULL DEFAULT 0,
  avg_blockers_per_plan    REAL    NOT NULL DEFAULT 0,
  avg_warnings_per_plan    REAL    NOT NULL DEFAULT 0,
  avg_rows_planned         REAL    NOT NULL DEFAULT 0,
  avg_rows_applied         REAL    NOT NULL DEFAULT 0,
  target_table_counts_json TEXT    NOT NULL DEFAULT '{}',
  artifact_type_counts_json TEXT   NOT NULL DEFAULT '{}',
  queue_status_counts_json TEXT    NOT NULL DEFAULT '{}',
  reviewer_counts_json     TEXT    NOT NULL DEFAULT '{}',
  source_json              TEXT    NOT NULL DEFAULT '{}',
  actor                    TEXT    NOT NULL DEFAULT 'system'
);

CREATE INDEX IF NOT EXISTS idx_ai_commit_metrics_project
  ON ai_commit_metrics_snapshots(project_id);
CREATE INDEX IF NOT EXISTS idx_ai_commit_metrics_created
  ON ai_commit_metrics_snapshots(created_at);

-- Failure replay: stores failure context and deterministic replay steps.
-- status: open | replayed | resolved | ignored
-- failure_stage: plan | queue | compare | suggestion | merge_validate | merge_apply | phase_l_apply | revert | export
CREATE TABLE IF NOT EXISTS ai_commit_failure_replays (
  id                   TEXT    PRIMARY KEY,
  created_at           TEXT    NOT NULL,
  project_id           TEXT    NOT NULL,
  plan_id              TEXT,
  merge_group_id       TEXT,
  failure_stage        TEXT    NOT NULL,
  error_kind           TEXT    NOT NULL,
  error_message        TEXT    NOT NULL,
  input_snapshot_json  TEXT    NOT NULL DEFAULT '{}',
  replay_steps_json    TEXT    NOT NULL DEFAULT '[]',
  expected_outcome_json TEXT   NOT NULL DEFAULT '{}',
  status               TEXT    NOT NULL DEFAULT 'open',
  resolved_at          TEXT,
  actor                TEXT    NOT NULL DEFAULT 'system'
);

CREATE INDEX IF NOT EXISTS idx_ai_commit_failure_replays_project
  ON ai_commit_failure_replays(project_id);
CREATE INDEX IF NOT EXISTS idx_ai_commit_failure_replays_plan
  ON ai_commit_failure_replays(plan_id);
CREATE INDEX IF NOT EXISTS idx_ai_commit_failure_replays_status
  ON ai_commit_failure_replays(status);

-- Structured audit log of observability lifecycle events.
-- event_type: metric_snapshot | failure_recorded | replay_created | replay_resolved | health_check | analytics_refresh | audit_export
-- entity_type: plan | draft | queue | merge_group | suggestion | system
-- severity: info | warning | blocker | critical
CREATE TABLE IF NOT EXISTS ai_commit_observability_events (
  id            TEXT PRIMARY KEY,
  created_at    TEXT NOT NULL,
  project_id    TEXT NOT NULL,
  event_type    TEXT NOT NULL,
  entity_type   TEXT NOT NULL,
  entity_id     TEXT NOT NULL DEFAULT '',
  severity      TEXT NOT NULL DEFAULT 'info',
  message       TEXT NOT NULL,
  metadata_json TEXT NOT NULL DEFAULT '{}',
  actor         TEXT NOT NULL DEFAULT 'system'
);

CREATE INDEX IF NOT EXISTS idx_ai_commit_obs_events_project
  ON ai_commit_observability_events(project_id);
CREATE INDEX IF NOT EXISTS idx_ai_commit_obs_events_type
  ON ai_commit_observability_events(event_type);
CREATE INDEX IF NOT EXISTS idx_ai_commit_obs_events_severity
  ON ai_commit_observability_events(severity);

-- Aggregated analytics over a review period.
CREATE TABLE IF NOT EXISTS ai_commit_review_analytics (
  id                       TEXT    PRIMARY KEY,
  created_at               TEXT    NOT NULL,
  project_id               TEXT    NOT NULL,
  period_start             TEXT    NOT NULL,
  period_end               TEXT    NOT NULL,
  total_reviewed           INTEGER NOT NULL DEFAULT 0,
  approved_count           INTEGER NOT NULL DEFAULT 0,
  rejected_count           INTEGER NOT NULL DEFAULT 0,
  blocked_count            INTEGER NOT NULL DEFAULT 0,
  applied_count            INTEGER NOT NULL DEFAULT 0,
  reverted_count           INTEGER NOT NULL DEFAULT 0,
  avg_time_to_review_seconds REAL  NOT NULL DEFAULT 0,
  avg_time_to_apply_seconds  REAL  NOT NULL DEFAULT 0,
  reviewer_breakdown_json  TEXT    NOT NULL DEFAULT '{}',
  artifact_breakdown_json  TEXT    NOT NULL DEFAULT '{}',
  bottlenecks_json         TEXT    NOT NULL DEFAULT '[]',
  recommendations_json     TEXT    NOT NULL DEFAULT '[]',
  actor                    TEXT    NOT NULL DEFAULT 'system'
);

CREATE INDEX IF NOT EXISTS idx_ai_commit_analytics_project
  ON ai_commit_review_analytics(project_id);
CREATE INDEX IF NOT EXISTS idx_ai_commit_analytics_period
  ON ai_commit_review_analytics(period_start, period_end);

-- Per-run health check results stored for history and trend analysis.
-- check_name: plans_have_operations | applied_plans_have_snapshot | applied_plans_have_undo |
--             queue_rows_reference_existing_plans | queue_blocked_matches_plan_blockers |
--             merge_groups_have_items | applied_merge_groups_have_applied_plans |
--             suggestions_reference_existing_plans | no_token_shapes_in_observability_tables |
--             no_auto_commit_detected | no_image_or_veo_generation_tables_mutated_by_commit
-- status: pass | warn | fail
-- severity: info | warning | blocker | critical
CREATE TABLE IF NOT EXISTS ai_commit_health_checks (
  id           TEXT PRIMARY KEY,
  created_at   TEXT NOT NULL,
  project_id   TEXT NOT NULL,
  check_name   TEXT NOT NULL,
  status       TEXT NOT NULL DEFAULT 'pass',
  severity     TEXT NOT NULL DEFAULT 'info',
  message      TEXT NOT NULL,
  details_json TEXT NOT NULL DEFAULT '{}',
  suggested_fix TEXT NOT NULL DEFAULT '',
  actor        TEXT NOT NULL DEFAULT 'system'
);

CREATE INDEX IF NOT EXISTS idx_ai_commit_health_checks_project
  ON ai_commit_health_checks(project_id);
CREATE INDEX IF NOT EXISTS idx_ai_commit_health_checks_status
  ON ai_commit_health_checks(status);
CREATE INDEX IF NOT EXISTS idx_ai_commit_health_checks_name
  ON ai_commit_health_checks(check_name);
