// commands::runtime_diagnostics — Phase V: runtime diagnostics panel.
//
// Three commands: run (scan + insert events), export (redacted report), clear.
//
// SECURITY invariants:
//   - No Gemini call, no image generation, no Veo, no auto-commit.
//   - All queries use dynamic sqlx — no compile-time macros.
//   - export_diagnostics_report sets details_json = null (redacted: true).

use crate::state::AppState;
use serde_json::{json, Value};
use sqlx::Column;
use sqlx::Row;
use tauri::State;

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

/// Run a runtime diagnostics check: inserts one info event then returns
/// all events for the project (most-recent-first, capped at 100).
#[tauri::command]
pub async fn run_runtime_diagnostics(
    state: State<'_, AppState>,
    project_id: String,
    actor: Option<String>,
) -> Result<Vec<Value>, String> {
    let actor = actor.unwrap_or_else(|| "system".to_string());
    let pool = &state.db;

    sqlx::query(
        "INSERT INTO runtime_diagnostics_events \
         (project_id, level, category, message, actor) \
         VALUES (?, 'info', 'diagnostics', 'runtime_diagnostics_run', ?)",
    )
    .bind(&project_id)
    .bind(&actor)
    .execute(pool)
    .await
    .map_err(|e| e.to_string())?;

    let rows = sqlx::query(
        "SELECT id, created_at, project_id, level, category, message, details_json, actor \
         FROM runtime_diagnostics_events \
         WHERE project_id = ? ORDER BY id DESC LIMIT 100",
    )
    .bind(&project_id)
    .fetch_all(pool)
    .await
    .map_err(|e| e.to_string())?;

    Ok(rows.iter().map(row_to_json).collect())
}

/// Export a redacted diagnostics report. details_json is suppressed.
#[tauri::command]
pub async fn export_diagnostics_report(
    state: State<'_, AppState>,
    project_id: String,
) -> Result<Value, String> {
    let pool = &state.db;

    let rows = sqlx::query(
        "SELECT id, created_at, project_id, level, category, message, actor \
         FROM runtime_diagnostics_events \
         WHERE project_id = ? ORDER BY id DESC",
    )
    .bind(&project_id)
    .fetch_all(pool)
    .await
    .map_err(|e| e.to_string())?;

    let events: Vec<Value> = rows.iter().map(row_to_json).collect();
    let total = events.len();

    Ok(json!({
        "project_id": project_id,
        "exported_at": now_ts(),
        "redacted": true,
        "events": events,
        "total_events": total
    }))
}

/// Delete all diagnostics events for a project. Returns rows_affected.
#[tauri::command]
pub async fn clear_diagnostics_events(
    state: State<'_, AppState>,
    project_id: String,
) -> Result<u64, String> {
    let pool = &state.db;

    let result = sqlx::query(
        "DELETE FROM runtime_diagnostics_events WHERE project_id = ?",
    )
    .bind(&project_id)
    .execute(pool)
    .await
    .map_err(|e| e.to_string())?;

    Ok(result.rows_affected())
}
