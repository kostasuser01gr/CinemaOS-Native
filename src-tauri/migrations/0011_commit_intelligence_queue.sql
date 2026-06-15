-- 0011_commit_intelligence_queue.sql
-- Phase M: Commit Intelligence + Plan Merge + Human Review Queue
-- Append-only semantics: rows are never deleted, only status-updated.

CREATE TABLE IF NOT EXISTS ai_commit_review_queue (
    id                  TEXT    PRIMARY KEY NOT NULL,
    created_at          TEXT    NOT NULL,
    updated_at          TEXT    NOT NULL,
    project_id          TEXT    NOT NULL,
    draft_id            TEXT    NOT NULL,
    plan_id             TEXT    NOT NULL,
    queue_status        TEXT    NOT NULL DEFAULT 'pending',
    -- pending | in_review | approved | rejected | applied | reverted | blocked
    priority            TEXT    NOT NULL DEFAULT 'normal',
    -- low | normal | high | critical
    reviewer            TEXT,
    assigned_to         TEXT,
    review_notes        TEXT,
    blocker_count       INTEGER NOT NULL DEFAULT 0,
    warning_count       INTEGER NOT NULL DEFAULT 0,
    target_tables_json  TEXT    NOT NULL DEFAULT '[]',
    due_at              TEXT,
    actor               TEXT    NOT NULL DEFAULT 'user'
);

CREATE TABLE IF NOT EXISTS ai_commit_plan_links (
    id              TEXT    PRIMARY KEY NOT NULL,
    created_at      TEXT    NOT NULL,
    project_id      TEXT    NOT NULL,
    source_plan_id  TEXT    NOT NULL,
    target_plan_id  TEXT    NOT NULL,
    relation_type   TEXT    NOT NULL,
    -- conflicts_with | supersedes | duplicates | depends_on | merge_candidate
    severity        TEXT    NOT NULL DEFAULT 'info',
    -- info | warning | blocker
    message         TEXT    NOT NULL DEFAULT '',
    metadata_json   TEXT    NOT NULL DEFAULT '{}'
);

CREATE TABLE IF NOT EXISTS ai_commit_resolution_suggestions (
    id                  TEXT    PRIMARY KEY NOT NULL,
    created_at          TEXT    NOT NULL,
    project_id          TEXT    NOT NULL,
    draft_id            TEXT    NOT NULL,
    plan_id             TEXT    NOT NULL,
    conflict_path       TEXT    NOT NULL DEFAULT '/',
    conflict_area       TEXT    NOT NULL DEFAULT '',
    severity            TEXT    NOT NULL DEFAULT 'warning',
    suggestion_type     TEXT    NOT NULL,
    -- rename | skip | merge | update_existing | manual_review | split_plan
    suggested_patch_json TEXT   NOT NULL DEFAULT '{}',
    message             TEXT    NOT NULL DEFAULT '',
    status              TEXT    NOT NULL DEFAULT 'open',
    -- open | accepted | rejected | applied
    actor               TEXT    NOT NULL DEFAULT 'system'
);

CREATE TABLE IF NOT EXISTS ai_commit_merge_groups (
    id              TEXT    PRIMARY KEY NOT NULL,
    created_at      TEXT    NOT NULL,
    project_id      TEXT    NOT NULL,
    status          TEXT    NOT NULL DEFAULT 'draft',
    -- draft | validated | applied | rejected
    title           TEXT    NOT NULL DEFAULT '',
    description     TEXT    NOT NULL DEFAULT '',
    merged_plan_json TEXT   NOT NULL DEFAULT '{}',
    blockers_json   TEXT    NOT NULL DEFAULT '[]',
    warnings_json   TEXT    NOT NULL DEFAULT '[]',
    actor           TEXT    NOT NULL DEFAULT 'user'
);

CREATE TABLE IF NOT EXISTS ai_commit_merge_items (
    id              TEXT    PRIMARY KEY NOT NULL,
    merge_group_id  TEXT    NOT NULL REFERENCES ai_commit_merge_groups(id) ON DELETE CASCADE,
    plan_id         TEXT    NOT NULL,
    draft_id        TEXT    NOT NULL,
    ord             INTEGER NOT NULL DEFAULT 0,
    status          TEXT    NOT NULL DEFAULT 'included',
    -- included | excluded | conflict
    reason          TEXT
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_acrq_project_id ON ai_commit_review_queue(project_id);
CREATE INDEX IF NOT EXISTS idx_acrq_plan_id    ON ai_commit_review_queue(plan_id);
CREATE INDEX IF NOT EXISTS idx_acrq_status     ON ai_commit_review_queue(queue_status);
CREATE INDEX IF NOT EXISTS idx_acpl_project_id ON ai_commit_plan_links(project_id);
CREATE INDEX IF NOT EXISTS idx_acpl_source     ON ai_commit_plan_links(source_plan_id);
CREATE INDEX IF NOT EXISTS idx_acrs_plan_id    ON ai_commit_resolution_suggestions(plan_id);
CREATE INDEX IF NOT EXISTS idx_acmg_project_id ON ai_commit_merge_groups(project_id);
CREATE INDEX IF NOT EXISTS idx_acmi_group_id   ON ai_commit_merge_items(merge_group_id);
