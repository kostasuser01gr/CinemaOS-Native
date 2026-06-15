-- ============================================================
-- CinemaOS Native — migration 0010 (Phase L)
-- Safe Commit Orchestrator: transactional apply + undo snapshots.
-- Stores commit plans, per-operation records, pre-apply snapshots,
-- and reversible undo manifests. No secrets or OAuth tokens stored.
-- ============================================================

PRAGMA foreign_keys = ON;

-- ---------- ai_commit_plans ----------
-- One plan per (draft × attempt). Append-only: revert never deletes the plan.
CREATE TABLE IF NOT EXISTS ai_commit_plans (
    id                TEXT    PRIMARY KEY,
    created_at        TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
    draft_id          TEXT    NOT NULL REFERENCES ai_draft_artifacts(id) ON DELETE CASCADE,
    project_id        TEXT    NOT NULL,
    artifact_type     TEXT    NOT NULL,
    status            TEXT    NOT NULL DEFAULT 'planned'
                              CHECK(status IN ('planned','applied','failed','reverted')),
    dry_run_json      TEXT    NOT NULL DEFAULT '{}',
    blockers_json     TEXT    NOT NULL DEFAULT '[]',
    warnings_json     TEXT    NOT NULL DEFAULT '[]',
    rows_planned      INTEGER NOT NULL DEFAULT 0,
    rows_applied      INTEGER NOT NULL DEFAULT 0,
    target_tables_json TEXT   NOT NULL DEFAULT '[]',
    snapshot_id       TEXT,
    applied_at        TEXT,
    reverted_at       TEXT,
    actor             TEXT    NOT NULL DEFAULT 'user',
    notes             TEXT
);

-- ---------- ai_commit_operations ----------
-- One row per planned operation (insert/update/skip/conflict).
-- Before/after JSON stores row data for undo. Never deleted.
CREATE TABLE IF NOT EXISTS ai_commit_operations (
    id              TEXT    PRIMARY KEY,
    commit_plan_id  TEXT    NOT NULL REFERENCES ai_commit_plans(id) ON DELETE CASCADE,
    op_index        INTEGER NOT NULL,
    operation_type  TEXT    NOT NULL
                            CHECK(operation_type IN ('insert','update','skip','conflict')),
    target_table    TEXT    NOT NULL,
    target_id       TEXT,
    before_json     TEXT    NOT NULL DEFAULT '{}',
    after_json      TEXT    NOT NULL DEFAULT '{}',
    status          TEXT    NOT NULL DEFAULT 'pending'
                            CHECK(status IN ('pending','applied','failed','skipped')),
    message         TEXT
);

-- ---------- ai_commit_snapshots ----------
-- Lightweight pre-apply snapshot of target table row counts and metadata.
-- Created before any mutation; used for audit. Not used for undo (undo_records handles that).
CREATE TABLE IF NOT EXISTS ai_commit_snapshots (
    id                TEXT    PRIMARY KEY,
    created_at        TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
    commit_plan_id    TEXT    NOT NULL,
    project_id        TEXT    NOT NULL,
    snapshot_json     TEXT    NOT NULL DEFAULT '{}',
    row_count         INTEGER NOT NULL DEFAULT 0,
    target_tables_json TEXT   NOT NULL DEFAULT '[]',
    actor             TEXT    NOT NULL DEFAULT 'system'
);

-- ---------- ai_commit_undo_records ----------
-- Stores the inverse operations needed to revert a commit.
-- undo_json: {"inserts":[{"table":"scenes","id":"abc"}], "updates":[...]}
-- Status: available → reverted (revert done) | expired (plan too old; never auto-expires,
--   only user-driven). Revert never deletes this record.
CREATE TABLE IF NOT EXISTS ai_commit_undo_records (
    id              TEXT    PRIMARY KEY,
    created_at      TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
    commit_plan_id  TEXT    NOT NULL,
    project_id      TEXT    NOT NULL,
    undo_json       TEXT    NOT NULL DEFAULT '{}',
    reverted_at     TEXT,
    reverted_by     TEXT,
    status          TEXT    NOT NULL DEFAULT 'available'
                            CHECK(status IN ('available','reverted','expired')),
    notes           TEXT
);

-- ---------- indexes ----------
CREATE INDEX IF NOT EXISTS idx_acp_draft_id    ON ai_commit_plans(draft_id);
CREATE INDEX IF NOT EXISTS idx_acp_project_id  ON ai_commit_plans(project_id);
CREATE INDEX IF NOT EXISTS idx_acp_status      ON ai_commit_plans(status);
CREATE INDEX IF NOT EXISTS idx_aco_plan_id     ON ai_commit_operations(commit_plan_id);
CREATE INDEX IF NOT EXISTS idx_acs_plan_id     ON ai_commit_snapshots(commit_plan_id);
CREATE INDEX IF NOT EXISTS idx_acur_plan_id    ON ai_commit_undo_records(commit_plan_id);
