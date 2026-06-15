-- Migration 0015: Native macOS Workspace Layer
-- Five tables tracking workspace layouts, window states, shortcuts, events, and recovery points.
-- WAL mode applied separately via sqlite3 (cannot run inside sqlx transaction).

CREATE TABLE IF NOT EXISTS native_workspace_layouts (
    id            TEXT    NOT NULL PRIMARY KEY,
    created_at    TEXT    NOT NULL,
    updated_at    TEXT    NOT NULL,
    project_id    TEXT    NOT NULL,
    name          TEXT    NOT NULL DEFAULT 'Default',
    layout_json   TEXT    NOT NULL DEFAULT '{}',
    is_default    INTEGER NOT NULL DEFAULT 0,
    actor         TEXT    NOT NULL DEFAULT 'operator'
);

CREATE TABLE IF NOT EXISTS native_workspace_windows (
    id            TEXT    NOT NULL PRIMARY KEY,
    created_at    TEXT    NOT NULL,
    updated_at    TEXT    NOT NULL,
    project_id    TEXT    NOT NULL,
    window_key    TEXT    NOT NULL,
    title         TEXT    NOT NULL DEFAULT '',
    module        TEXT    NOT NULL DEFAULT '',
    mode          TEXT    NOT NULL DEFAULT 'docked',
    x             INTEGER NOT NULL DEFAULT 0,
    y             INTEGER NOT NULL DEFAULT 0,
    width         INTEGER NOT NULL DEFAULT 480,
    height        INTEGER NOT NULL DEFAULT 360,
    z_index       INTEGER NOT NULL DEFAULT 10,
    pinned        INTEGER NOT NULL DEFAULT 0,
    layout_id     TEXT    NOT NULL DEFAULT '',
    state_json    TEXT    NOT NULL DEFAULT '{}',
    actor         TEXT    NOT NULL DEFAULT 'operator'
);

CREATE TABLE IF NOT EXISTS native_workspace_shortcuts (
    id            TEXT    NOT NULL PRIMARY KEY,
    created_at    TEXT    NOT NULL,
    updated_at    TEXT    NOT NULL,
    project_id    TEXT    NOT NULL,
    shortcut_key  TEXT    NOT NULL,
    action        TEXT    NOT NULL,
    scope         TEXT    NOT NULL DEFAULT 'global',
    enabled       INTEGER NOT NULL DEFAULT 1,
    metadata_json TEXT    NOT NULL DEFAULT '{}',
    actor         TEXT    NOT NULL DEFAULT 'operator'
);

CREATE TABLE IF NOT EXISTS native_workspace_events (
    id            TEXT    NOT NULL PRIMARY KEY,
    created_at    TEXT    NOT NULL,
    project_id    TEXT    NOT NULL,
    event_type    TEXT    NOT NULL,
    severity      TEXT    NOT NULL DEFAULT 'info',
    message       TEXT    NOT NULL DEFAULT '',
    metadata_json TEXT    NOT NULL DEFAULT '{}',
    actor         TEXT    NOT NULL DEFAULT 'system'
);

CREATE TABLE IF NOT EXISTS native_workspace_recovery_points (
    id            TEXT    NOT NULL PRIMARY KEY,
    created_at    TEXT    NOT NULL,
    project_id    TEXT    NOT NULL,
    layout_id     TEXT    NOT NULL DEFAULT '',
    reason        TEXT    NOT NULL DEFAULT '',
    snapshot_json TEXT    NOT NULL DEFAULT '{}',
    actor         TEXT    NOT NULL DEFAULT 'operator'
);
