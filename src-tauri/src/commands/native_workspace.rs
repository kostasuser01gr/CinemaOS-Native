// commands::native_workspace — Phase Q: Native Workspace Layer.
//
// Manages persistent native window layouts, window state, keyboard shortcuts,
// workspace events, and recovery points for CinemaOS Native projects.
//
// SECURITY invariants:
//   - restore_native_workspace_recovery_point requires confirm=true.
//   - No Gemini call, no image generation, no Veo, no auto-commit.
//   - All queries use dynamic sqlx — no compile-time macros.

use crate::error::{AppError, AppResult};
use crate::state::AppState;
use serde_json::{json, Value};
use sqlx::Column;
use sqlx::Row;
use tauri::State;
use uuid::Uuid;

// ---------- local helpers ----------

fn nid() -> String {
    Uuid::new_v4().to_string()
}

fn now_ts() -> String {
    chrono::Utc::now().format("%Y-%m-%dT%H:%M:%SZ").to_string()
}

fn row_to_json(row: &sqlx::sqlite::SqliteRow) -> Value {
    let mut map = serde_json::Map::new();
    for col in row.columns() {
        let name = col.name().to_string();
        let val: Value = if let Ok(v) = row.try_get::<String, _>(col.ordinal()) {
            Value::String(v)
        } else if let Ok(v) = row.try_get::<i64, _>(col.ordinal()) {
            json!(v)
        } else if let Ok(v) = row.try_get::<f64, _>(col.ordinal()) {
            json!(v)
        } else if let Ok(v) = row.try_get::<bool, _>(col.ordinal()) {
            json!(v)
        } else {
            Value::Null
        };
        map.insert(name, val);
    }
    Value::Object(map)
}

// ---------- 1. save_native_workspace_layout ----------

#[tauri::command]
pub async fn save_native_workspace_layout(
    state: State<'_, AppState>,
    project_id: String,
    name: String,
    layout_json: String,
    is_default: Option<bool>,
) -> AppResult<Value> {
    let db = &state.db;
    let now = now_ts();
    let make_default = is_default.unwrap_or(false);

    // If marking as default, clear all others for this project first
    if make_default {
        let clear_sql =
            "UPDATE native_workspace_layouts SET is_default=0, updated_at=? WHERE project_id=?";
        sqlx::query(clear_sql)
            .bind(&now)
            .bind(&project_id)
            .execute(db)
            .await
            .map_err(AppError::Db)?;
    }

    // Check if a layout with the same project_id + name already exists
    let exists_sql = "SELECT COUNT(*) FROM native_workspace_layouts WHERE project_id=? AND name=?";
    let exists: i64 = sqlx::query_scalar::<_, i64>(exists_sql)
        .bind(&project_id)
        .bind(&name)
        .fetch_one(db)
        .await
        .unwrap_or(0);

    if exists > 0 {
        // UPDATE
        let update_sql = "UPDATE native_workspace_layouts \
            SET updated_at=?, layout_json=?, is_default=?, actor='operator' \
            WHERE project_id=? AND name=?";
        sqlx::query(update_sql)
            .bind(&now)
            .bind(&layout_json)
            .bind(make_default as i64)
            .bind(&project_id)
            .bind(&name)
            .execute(db)
            .await
            .map_err(AppError::Db)?;
    } else {
        // INSERT
        let id = nid();
        let insert_sql = "INSERT INTO native_workspace_layouts \
            (id, created_at, updated_at, project_id, name, layout_json, is_default, actor) \
            VALUES (?, ?, ?, ?, ?, ?, ?, 'operator')";
        sqlx::query(insert_sql)
            .bind(&id)
            .bind(&now)
            .bind(&now)
            .bind(&project_id)
            .bind(&name)
            .bind(&layout_json)
            .bind(make_default as i64)
            .execute(db)
            .await
            .map_err(AppError::Db)?;
    }

    // Return the full row
    let select_sql = "SELECT * FROM native_workspace_layouts WHERE project_id=? AND name=?";
    let row = sqlx::query(select_sql)
        .bind(&project_id)
        .bind(&name)
        .fetch_one(db)
        .await
        .map_err(AppError::Db)?;

    Ok(row_to_json(&row))
}

// ---------- 2. list_native_workspace_layouts ----------

#[tauri::command]
pub async fn list_native_workspace_layouts(
    state: State<'_, AppState>,
    project_id: String,
) -> AppResult<Vec<Value>> {
    let db = &state.db;
    let sql = "SELECT * FROM native_workspace_layouts \
               WHERE project_id=? \
               ORDER BY is_default DESC, created_at ASC";
    let rows = sqlx::query(sql)
        .bind(&project_id)
        .fetch_all(db)
        .await
        .map_err(AppError::Db)?;

    Ok(rows.iter().map(row_to_json).collect())
}

// ---------- 3. load_native_workspace_layout ----------

#[tauri::command]
pub async fn load_native_workspace_layout(
    state: State<'_, AppState>,
    layout_id: String,
) -> AppResult<Value> {
    let db = &state.db;
    let sql = "SELECT * FROM native_workspace_layouts WHERE id=?";
    let row = sqlx::query(sql)
        .bind(&layout_id)
        .fetch_optional(db)
        .await
        .map_err(AppError::Db)?;

    match row {
        Some(r) => Ok(row_to_json(&r)),
        None => Err(AppError::Invalid(format!(
            "Layout not found: {}",
            layout_id
        ))),
    }
}

// ---------- 4. save_native_workspace_window ----------

#[tauri::command]
pub async fn save_native_workspace_window(
    state: State<'_, AppState>,
    project_id: String,
    window_key: String,
    title: String,
    module: String,
    mode: String,
    x: i64,
    y: i64,
    width: i64,
    height: i64,
    z_index: i64,
    pinned: bool,
    layout_id: Option<String>,
    state_json: Option<String>,
) -> AppResult<Value> {
    let db = &state.db;
    let now = now_ts();
    let layout_id_val = layout_id.unwrap_or_default();
    let state_json_val = state_json.unwrap_or_default();

    // Check if a window with the same project_id + window_key exists
    let exists_sql =
        "SELECT COUNT(*) FROM native_workspace_windows WHERE project_id=? AND window_key=?";
    let exists: i64 = sqlx::query_scalar::<_, i64>(exists_sql)
        .bind(&project_id)
        .bind(&window_key)
        .fetch_one(db)
        .await
        .unwrap_or(0);

    if exists > 0 {
        // UPDATE
        let update_sql = "UPDATE native_workspace_windows SET \
            updated_at=?, title=?, module=?, mode=?, x=?, y=?, width=?, height=?, \
            z_index=?, pinned=?, layout_id=?, state_json=?, actor='operator' \
            WHERE project_id=? AND window_key=?";
        sqlx::query(update_sql)
            .bind(&now)
            .bind(&title)
            .bind(&module)
            .bind(&mode)
            .bind(x)
            .bind(y)
            .bind(width)
            .bind(height)
            .bind(z_index)
            .bind(pinned as i64)
            .bind(&layout_id_val)
            .bind(&state_json_val)
            .bind(&project_id)
            .bind(&window_key)
            .execute(db)
            .await
            .map_err(AppError::Db)?;
    } else {
        // INSERT
        let id = nid();
        let insert_sql = "INSERT INTO native_workspace_windows \
            (id, created_at, updated_at, project_id, window_key, title, module, mode, \
             x, y, width, height, z_index, pinned, layout_id, state_json, actor) \
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'operator')";
        sqlx::query(insert_sql)
            .bind(&id)
            .bind(&now)
            .bind(&now)
            .bind(&project_id)
            .bind(&window_key)
            .bind(&title)
            .bind(&module)
            .bind(&mode)
            .bind(x)
            .bind(y)
            .bind(width)
            .bind(height)
            .bind(z_index)
            .bind(pinned as i64)
            .bind(&layout_id_val)
            .bind(&state_json_val)
            .execute(db)
            .await
            .map_err(AppError::Db)?;
    }

    // Return the full row
    let select_sql = "SELECT * FROM native_workspace_windows WHERE project_id=? AND window_key=?";
    let row = sqlx::query(select_sql)
        .bind(&project_id)
        .bind(&window_key)
        .fetch_one(db)
        .await
        .map_err(AppError::Db)?;

    Ok(row_to_json(&row))
}

// ---------- 5. list_native_workspace_windows ----------

#[tauri::command]
pub async fn list_native_workspace_windows(
    state: State<'_, AppState>,
    project_id: String,
    layout_id: Option<String>,
) -> AppResult<Vec<Value>> {
    let db = &state.db;

    let rows = if let Some(lid) = layout_id {
        let sql = "SELECT * FROM native_workspace_windows \
                   WHERE project_id=? AND layout_id=? \
                   ORDER BY z_index ASC";
        sqlx::query(sql)
            .bind(&project_id)
            .bind(&lid)
            .fetch_all(db)
            .await
            .map_err(AppError::Db)?
    } else {
        let sql = "SELECT * FROM native_workspace_windows \
                   WHERE project_id=? \
                   ORDER BY z_index ASC";
        sqlx::query(sql)
            .bind(&project_id)
            .fetch_all(db)
            .await
            .map_err(AppError::Db)?
    };

    Ok(rows.iter().map(row_to_json).collect())
}

// ---------- 6. create_native_workspace_recovery_point ----------

#[tauri::command]
pub async fn create_native_workspace_recovery_point(
    state: State<'_, AppState>,
    project_id: String,
    layout_id: Option<String>,
    reason: Option<String>,
) -> AppResult<Value> {
    let db = &state.db;
    let now = now_ts();

    // Snapshot all windows for this project
    let windows_sql =
        "SELECT * FROM native_workspace_windows WHERE project_id=? ORDER BY z_index ASC";
    let window_rows = sqlx::query(windows_sql)
        .bind(&project_id)
        .fetch_all(db)
        .await
        .map_err(AppError::Db)?;

    let snapshot: Vec<Value> = window_rows.iter().map(row_to_json).collect();
    let snapshot_json = serde_json::to_string(&snapshot).unwrap_or_else(|_| "[]".to_string());

    let rp_id = nid();
    let layout_id_val = layout_id.unwrap_or_default();
    let reason_val = reason.unwrap_or_else(|| "manual".to_string());

    let insert_rp_sql = "INSERT INTO native_workspace_recovery_points \
        (id, created_at, project_id, layout_id, reason, snapshot_json, actor) \
        VALUES (?, ?, ?, ?, ?, ?, 'operator')";
    sqlx::query(insert_rp_sql)
        .bind(&rp_id)
        .bind(&now)
        .bind(&project_id)
        .bind(&layout_id_val)
        .bind(&reason_val)
        .bind(&snapshot_json)
        .execute(db)
        .await
        .map_err(AppError::Db)?;

    // Insert an event
    let event_id = nid();
    let event_sql = "INSERT INTO native_workspace_events \
        (id, created_at, project_id, event_type, severity, message, metadata_json, actor) \
        VALUES (?, ?, ?, 'recovery_point_created', 'info', ?, ?, 'operator')";
    let message = format!("Recovery point created: {}", rp_id);
    let metadata = json!({ "recovery_point_id": rp_id, "reason": reason_val }).to_string();
    sqlx::query(event_sql)
        .bind(&event_id)
        .bind(&now)
        .bind(&project_id)
        .bind(&message)
        .bind(&metadata)
        .execute(db)
        .await
        .map_err(AppError::Db)?;

    // Return the recovery point row
    let select_sql = "SELECT * FROM native_workspace_recovery_points WHERE id=?";
    let row = sqlx::query(select_sql)
        .bind(&rp_id)
        .fetch_one(db)
        .await
        .map_err(AppError::Db)?;

    Ok(row_to_json(&row))
}

// ---------- 7. restore_native_workspace_recovery_point ----------

#[tauri::command]
pub async fn restore_native_workspace_recovery_point(
    state: State<'_, AppState>,
    confirm: bool,
    recovery_point_id: String,
) -> AppResult<Value> {
    if !confirm {
        return Err(AppError::ConfirmRequired {
            action: "restore_workspace".to_string(),
            credits: 0,
        });
    }

    let db = &state.db;
    let now = now_ts();

    // Fetch the recovery point
    let rp_sql = "SELECT * FROM native_workspace_recovery_points WHERE id=?";
    let rp_row = sqlx::query(rp_sql)
        .bind(&recovery_point_id)
        .fetch_optional(db)
        .await
        .map_err(AppError::Db)?;

    let rp_row = match rp_row {
        Some(r) => r,
        None => {
            return Err(AppError::Invalid(format!(
                "Recovery point not found: {}",
                recovery_point_id
            )));
        }
    };

    let rp_json = row_to_json(&rp_row);

    // Extract project_id and snapshot_json from the row
    let project_id = rp_json
        .get("project_id")
        .and_then(|v| v.as_str())
        .unwrap_or("")
        .to_string();

    let snapshot_str = rp_json
        .get("snapshot_json")
        .and_then(|v| v.as_str())
        .unwrap_or("[]")
        .to_string();

    let windows: Vec<Value> = serde_json::from_str(&snapshot_str).unwrap_or_else(|_| vec![]);

    // DELETE all windows for the project
    let delete_sql = "DELETE FROM native_workspace_windows WHERE project_id=?";
    sqlx::query(delete_sql)
        .bind(&project_id)
        .execute(db)
        .await
        .map_err(AppError::Db)?;

    // Re-INSERT each window from the snapshot
    for w in &windows {
        let id = nid(); // new id to avoid conflicts
        let created_at = w
            .get("created_at")
            .and_then(|v| v.as_str())
            .unwrap_or(&now)
            .to_string();
        let window_key = w
            .get("window_key")
            .and_then(|v| v.as_str())
            .unwrap_or("")
            .to_string();
        let title = w
            .get("title")
            .and_then(|v| v.as_str())
            .unwrap_or("")
            .to_string();
        let module = w
            .get("module")
            .and_then(|v| v.as_str())
            .unwrap_or("")
            .to_string();
        let mode = w
            .get("mode")
            .and_then(|v| v.as_str())
            .unwrap_or("")
            .to_string();
        let x = w.get("x").and_then(|v| v.as_i64()).unwrap_or(0);
        let y = w.get("y").and_then(|v| v.as_i64()).unwrap_or(0);
        let width = w.get("width").and_then(|v| v.as_i64()).unwrap_or(800);
        let height = w.get("height").and_then(|v| v.as_i64()).unwrap_or(600);
        let z_index = w.get("z_index").and_then(|v| v.as_i64()).unwrap_or(0);
        let pinned = w.get("pinned").and_then(|v| v.as_i64()).unwrap_or(0);
        let layout_id_val = w
            .get("layout_id")
            .and_then(|v| v.as_str())
            .unwrap_or("")
            .to_string();
        let state_json_val = w
            .get("state_json")
            .and_then(|v| v.as_str())
            .unwrap_or("")
            .to_string();

        let insert_sql = "INSERT INTO native_workspace_windows \
            (id, created_at, updated_at, project_id, window_key, title, module, mode, \
             x, y, width, height, z_index, pinned, layout_id, state_json, actor) \
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'operator')";
        sqlx::query(insert_sql)
            .bind(&id)
            .bind(&created_at)
            .bind(&now)
            .bind(&project_id)
            .bind(&window_key)
            .bind(&title)
            .bind(&module)
            .bind(&mode)
            .bind(x)
            .bind(y)
            .bind(width)
            .bind(height)
            .bind(z_index)
            .bind(pinned)
            .bind(&layout_id_val)
            .bind(&state_json_val)
            .execute(db)
            .await
            .map_err(AppError::Db)?;
    }

    // Insert a restore event
    let event_id = nid();
    let event_sql = "INSERT INTO native_workspace_events \
        (id, created_at, project_id, event_type, severity, message, metadata_json, actor) \
        VALUES (?, ?, ?, 'recovery_point_restored', 'info', ?, ?, 'operator')";
    let message = format!("Recovery point restored: {}", recovery_point_id);
    let metadata = json!({
        "recovery_point_id": recovery_point_id,
        "windows_restored": windows.len()
    })
    .to_string();
    sqlx::query(event_sql)
        .bind(&event_id)
        .bind(&now)
        .bind(&project_id)
        .bind(&message)
        .bind(&metadata)
        .execute(db)
        .await
        .map_err(AppError::Db)?;

    Ok(rp_json)
}

// ---------- 8. register_native_workspace_shortcut ----------

#[tauri::command]
pub async fn register_native_workspace_shortcut(
    state: State<'_, AppState>,
    project_id: String,
    shortcut_key: String,
    action: String,
    scope: Option<String>,
) -> AppResult<Value> {
    let db = &state.db;
    let now = now_ts();
    let scope_val = scope.unwrap_or_else(|| "global".to_string());

    // Upsert by project_id + shortcut_key
    let exists_sql =
        "SELECT COUNT(*) FROM native_workspace_shortcuts WHERE project_id=? AND shortcut_key=?";
    let exists: i64 = sqlx::query_scalar::<_, i64>(exists_sql)
        .bind(&project_id)
        .bind(&shortcut_key)
        .fetch_one(db)
        .await
        .unwrap_or(0);

    if exists > 0 {
        let update_sql = "UPDATE native_workspace_shortcuts SET \
            updated_at=?, action=?, scope=?, enabled=1, actor='operator' \
            WHERE project_id=? AND shortcut_key=?";
        sqlx::query(update_sql)
            .bind(&now)
            .bind(&action)
            .bind(&scope_val)
            .bind(&project_id)
            .bind(&shortcut_key)
            .execute(db)
            .await
            .map_err(AppError::Db)?;
    } else {
        let id = nid();
        let insert_sql = "INSERT INTO native_workspace_shortcuts \
            (id, created_at, updated_at, project_id, shortcut_key, action, scope, enabled, metadata_json, actor) \
            VALUES (?, ?, ?, ?, ?, ?, ?, 1, '{}', 'operator')";
        sqlx::query(insert_sql)
            .bind(&id)
            .bind(&now)
            .bind(&now)
            .bind(&project_id)
            .bind(&shortcut_key)
            .bind(&action)
            .bind(&scope_val)
            .execute(db)
            .await
            .map_err(AppError::Db)?;
    }

    // Return the full row
    let select_sql =
        "SELECT * FROM native_workspace_shortcuts WHERE project_id=? AND shortcut_key=?";
    let row = sqlx::query(select_sql)
        .bind(&project_id)
        .bind(&shortcut_key)
        .fetch_one(db)
        .await
        .map_err(AppError::Db)?;

    Ok(row_to_json(&row))
}

// ---------- 9. list_native_workspace_shortcuts ----------

#[tauri::command]
pub async fn list_native_workspace_shortcuts(
    state: State<'_, AppState>,
    project_id: String,
) -> AppResult<Vec<Value>> {
    let db = &state.db;
    let sql = "SELECT * FROM native_workspace_shortcuts \
               WHERE project_id=? AND enabled=1 \
               ORDER BY created_at ASC";
    let rows = sqlx::query(sql)
        .bind(&project_id)
        .fetch_all(db)
        .await
        .map_err(AppError::Db)?;

    Ok(rows.iter().map(row_to_json).collect())
}

// ---------- 10. export_native_workspace_report ----------

#[tauri::command]
pub async fn export_native_workspace_report(
    state: State<'_, AppState>,
    project_id: String,
) -> AppResult<Value> {
    let db = &state.db;

    // All layouts
    let layouts_sql = "SELECT * FROM native_workspace_layouts \
                       WHERE project_id=? ORDER BY is_default DESC, created_at ASC";
    let layout_rows = sqlx::query(layouts_sql)
        .bind(&project_id)
        .fetch_all(db)
        .await
        .map_err(AppError::Db)?;
    let layouts: Vec<Value> = layout_rows.iter().map(row_to_json).collect();

    // All windows
    let windows_sql = "SELECT * FROM native_workspace_windows \
                       WHERE project_id=? ORDER BY z_index ASC";
    let window_rows = sqlx::query(windows_sql)
        .bind(&project_id)
        .fetch_all(db)
        .await
        .map_err(AppError::Db)?;
    let windows: Vec<Value> = window_rows.iter().map(row_to_json).collect();

    // All shortcuts (enabled only)
    let shortcuts_sql = "SELECT * FROM native_workspace_shortcuts \
                         WHERE project_id=? AND enabled=1 ORDER BY created_at ASC";
    let shortcut_rows = sqlx::query(shortcuts_sql)
        .bind(&project_id)
        .fetch_all(db)
        .await
        .map_err(AppError::Db)?;
    let shortcuts: Vec<Value> = shortcut_rows.iter().map(row_to_json).collect();

    // Last 20 events
    let events_sql = "SELECT * FROM native_workspace_events \
                      WHERE project_id=? ORDER BY created_at DESC LIMIT 20";
    let event_rows = sqlx::query(events_sql)
        .bind(&project_id)
        .fetch_all(db)
        .await
        .map_err(AppError::Db)?;
    let events: Vec<Value> = event_rows.iter().map(row_to_json).collect();

    // Last 5 recovery points
    let rp_sql = "SELECT * FROM native_workspace_recovery_points \
                  WHERE project_id=? ORDER BY created_at DESC LIMIT 5";
    let rp_rows = sqlx::query(rp_sql)
        .bind(&project_id)
        .fetch_all(db)
        .await
        .map_err(AppError::Db)?;
    let recovery_points: Vec<Value> = rp_rows.iter().map(row_to_json).collect();

    let total_layouts = layouts.len() as i64;
    let total_windows = windows.len() as i64;
    let total_shortcuts = shortcuts.len() as i64;

    Ok(json!({
        "project_id": project_id,
        "exported_at": now_ts(),
        "layouts": layouts,
        "windows": windows,
        "shortcuts": shortcuts,
        "events": events,
        "recovery_points": recovery_points,
        "total_layouts": total_layouts,
        "total_windows": total_windows,
        "total_shortcuts": total_shortcuts,
    }))
}
