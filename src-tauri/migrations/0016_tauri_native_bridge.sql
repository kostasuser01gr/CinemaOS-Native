-- 0016_tauri_native_bridge.sql — Phase R: Real Tauri/macOS Native Bridge
-- Tracks capability detection, window state, shortcut registry, menu events,
-- and audit bridge events for the native macOS integration layer.

CREATE TABLE IF NOT EXISTS tauri_native_capabilities (
    id          TEXT NOT NULL PRIMARY KEY,
    created_at  TEXT NOT NULL,
    updated_at  TEXT NOT NULL,
    project_id  TEXT NOT NULL,
    capability_name TEXT NOT NULL,
    available   INTEGER NOT NULL DEFAULT 0,
    source      TEXT NOT NULL DEFAULT '',
    notes       TEXT NOT NULL DEFAULT '',
    actor       TEXT NOT NULL DEFAULT 'system',
    UNIQUE(project_id, capability_name)
);

CREATE TABLE IF NOT EXISTS tauri_native_window_state (
    id          TEXT NOT NULL PRIMARY KEY,
    created_at  TEXT NOT NULL,
    updated_at  TEXT NOT NULL,
    project_id  TEXT NOT NULL,
    window_key  TEXT NOT NULL,
    title       TEXT NOT NULL DEFAULT '',
    x           INTEGER NOT NULL DEFAULT 0,
    y           INTEGER NOT NULL DEFAULT 0,
    width       INTEGER NOT NULL DEFAULT 1440,
    height      INTEGER NOT NULL DEFAULT 900,
    is_maximized  INTEGER NOT NULL DEFAULT 0,
    is_fullscreen INTEGER NOT NULL DEFAULT 0,
    is_focused    INTEGER NOT NULL DEFAULT 0,
    state_json  TEXT NOT NULL DEFAULT '{}',
    actor       TEXT NOT NULL DEFAULT 'system',
    UNIQUE(project_id, window_key)
);

CREATE TABLE IF NOT EXISTS tauri_native_shortcut_registry (
    id                  TEXT NOT NULL PRIMARY KEY,
    created_at          TEXT NOT NULL,
    updated_at          TEXT NOT NULL,
    project_id          TEXT NOT NULL,
    shortcut_key        TEXT NOT NULL,
    action              TEXT NOT NULL,
    scope               TEXT NOT NULL DEFAULT 'global',
    native_registered   INTEGER NOT NULL DEFAULT 0,
    fallback_registered INTEGER NOT NULL DEFAULT 1,
    enabled             INTEGER NOT NULL DEFAULT 1,
    actor               TEXT NOT NULL DEFAULT 'system',
    UNIQUE(project_id, shortcut_key)
);

CREATE TABLE IF NOT EXISTS tauri_native_menu_events (
    id          TEXT NOT NULL PRIMARY KEY,
    created_at  TEXT NOT NULL,
    project_id  TEXT NOT NULL,
    menu_id     TEXT NOT NULL,
    label       TEXT NOT NULL DEFAULT '',
    action      TEXT NOT NULL DEFAULT '',
    source      TEXT NOT NULL DEFAULT 'app_menu',
    actor       TEXT NOT NULL DEFAULT 'system'
);

CREATE TABLE IF NOT EXISTS tauri_native_bridge_events (
    id          TEXT NOT NULL PRIMARY KEY,
    created_at  TEXT NOT NULL,
    project_id  TEXT NOT NULL,
    event_type  TEXT NOT NULL,
    severity    TEXT NOT NULL DEFAULT 'info',
    message     TEXT NOT NULL DEFAULT '',
    metadata_json TEXT NOT NULL DEFAULT '{}',
    actor       TEXT NOT NULL DEFAULT 'system'
);
