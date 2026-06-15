-- Migration 0014: Release Candidate Gate
-- Four append-only tables tracking RC runs, check results, gate events, and approvals.
-- WAL mode applied separately via sqlite3 (cannot run inside sqlx transaction).

CREATE TABLE IF NOT EXISTS release_candidate_runs (
    id            TEXT    NOT NULL PRIMARY KEY,
    created_at    TEXT    NOT NULL,
    project_id    TEXT    NOT NULL,
    rc_version    TEXT    NOT NULL DEFAULT '0.0.0',
    status        TEXT    NOT NULL DEFAULT 'running',
    blocker_count INTEGER NOT NULL DEFAULT 0,
    critical_count INTEGER NOT NULL DEFAULT 0,
    warning_count INTEGER NOT NULL DEFAULT 0,
    info_count    INTEGER NOT NULL DEFAULT 0,
    passed_count  INTEGER NOT NULL DEFAULT 0,
    total_checks  INTEGER NOT NULL DEFAULT 0,
    tests_failed  INTEGER NOT NULL DEFAULT 0,
    tests_flaky   INTEGER NOT NULL DEFAULT 0,
    score         INTEGER NOT NULL DEFAULT 0,
    actor         TEXT    NOT NULL DEFAULT 'operator'
);

CREATE TABLE IF NOT EXISTS release_candidate_check_results (
    id             TEXT NOT NULL PRIMARY KEY,
    created_at     TEXT NOT NULL,
    rc_run_id      TEXT NOT NULL,
    project_id     TEXT NOT NULL,
    check_name     TEXT NOT NULL,
    category       TEXT NOT NULL DEFAULT 'db',
    status         TEXT NOT NULL DEFAULT 'pass',
    severity       TEXT NOT NULL DEFAULT 'info',
    command        TEXT NOT NULL DEFAULT '',
    output_summary TEXT NOT NULL DEFAULT '',
    details_json   TEXT NOT NULL DEFAULT '{}',
    suggested_fix  TEXT NOT NULL DEFAULT '',
    actor          TEXT NOT NULL DEFAULT 'system',
    FOREIGN KEY (rc_run_id) REFERENCES release_candidate_runs(id)
);

CREATE TABLE IF NOT EXISTS release_candidate_gate_events (
    id           TEXT NOT NULL PRIMARY KEY,
    created_at   TEXT NOT NULL,
    rc_run_id    TEXT NOT NULL,
    project_id   TEXT NOT NULL,
    event_type   TEXT NOT NULL DEFAULT 'checks_run',
    actor        TEXT NOT NULL DEFAULT 'operator',
    details_json TEXT NOT NULL DEFAULT '{}',
    FOREIGN KEY (rc_run_id) REFERENCES release_candidate_runs(id)
);

CREATE TABLE IF NOT EXISTS release_candidate_approvals (
    id             TEXT NOT NULL PRIMARY KEY,
    created_at     TEXT NOT NULL,
    rc_run_id      TEXT NOT NULL,
    project_id     TEXT NOT NULL,
    decision       TEXT NOT NULL DEFAULT 'rejected',
    reason         TEXT NOT NULL DEFAULT '',
    actor          TEXT NOT NULL DEFAULT 'operator',
    gate_event_id  TEXT NOT NULL DEFAULT '',
    FOREIGN KEY (rc_run_id) REFERENCES release_candidate_runs(id)
);
