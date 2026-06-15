// commands::snapshots — project snapshots, health checks.
// Snapshots serialise the live project state (scenes, shots, assets, timeline,
// captions) to JSON before destructive operations like self-heal or render.
// health_checks record periodic system probes so the UI can show trends.

use crate::db::{models::*, queries as q};
use crate::error::AppResult;
use crate::render::health;
use crate::state::AppState;
use tauri::State;

// ---------------------------------------------------------------------------
// create_project_snapshot
// ---------------------------------------------------------------------------

/// Serialise the full project state to JSON and persist it.
/// Returns the snapshot id for linking (e.g. from self_heal_reports).
#[tauri::command]
pub async fn create_project_snapshot(
    state: State<'_, AppState>,
    project_id: String,
    label: String,
    trigger: Option<String>,
) -> AppResult<String> {
    let db = &state.db;

    // Gather all project data.
    let project = q::get_project(db, &project_id).await?;

    let scenes: Vec<serde_json::Value> = sqlx::query_as::<_, (String, i64, Option<String>, String)>(
        "SELECT id, n, title, status FROM scenes WHERE project_id = ? ORDER BY ord",
    )
    .bind(&project_id)
    .fetch_all(db)
    .await?
    .into_iter()
    .map(|(id, n, title, status)| {
        serde_json::json!({"id": id, "n": n, "title": title, "status": status})
    })
    .collect();

    let shots_raw = q::shots_for_project(db, &project_id).await?;
    let shots: Vec<serde_json::Value> = shots_raw
        .iter()
        .map(|s| {
            serde_json::json!({
                "id": s.id, "code": s.code, "status": s.status,
                "clip_id": s.clip_id, "route": s.route,
            })
        })
        .collect();

    let asset_count: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM assets WHERE project_id = ?")
        .bind(&project_id)
        .fetch_one(db)
        .await
        .unwrap_or(0);

    let timeline_count: i64 =
        sqlx::query_scalar("SELECT COUNT(*) FROM timeline_items WHERE project_id = ?")
            .bind(&project_id)
            .fetch_one(db)
            .await
            .unwrap_or(0);

    let caption_count: i64 =
        sqlx::query_scalar("SELECT COUNT(*) FROM captions WHERE project_id = ?")
            .bind(&project_id)
            .fetch_one(db)
            .await
            .unwrap_or(0);

    let snapshot_json = serde_json::json!({
        "project": {
            "id": project.id,
            "title": project.title,
            "phase": project.phase,
            "logline": project.logline,
            "style": project.style,
        },
        "scenes": scenes,
        "shots": shots,
        "asset_count": asset_count,
        "timeline_item_count": timeline_count,
        "caption_count": caption_count,
        "snapped_at": chrono::Utc::now().to_rfc3339(),
    })
    .to_string();

    let id = uuid::Uuid::new_v4().to_string();
    let snap = ProjectSnapshot {
        id: id.clone(),
        project_id,
        label,
        snapshot_json,
        trigger,
        created_at: chrono::Utc::now().to_rfc3339(),
    };
    q::insert_snapshot(db, &snap).await?;

    Ok(id)
}

// ---------------------------------------------------------------------------
// list_project_snapshots
// ---------------------------------------------------------------------------

#[tauri::command]
pub async fn list_project_snapshots(
    state: State<'_, AppState>,
    project_id: String,
) -> AppResult<Vec<ProjectSnapshot>> {
    q::list_snapshots(&state.db, &project_id).await
}

// ---------------------------------------------------------------------------
// record_health_check
// ---------------------------------------------------------------------------

/// Probe system health (DB connectivity, FFmpeg, disk) and persist a row.
#[tauri::command]
pub async fn record_health_check(state: State<'_, AppState>) -> AppResult<String> {
    let db = &state.db;

    let db_connected = sqlx::query_scalar::<_, i64>("SELECT 1")
        .fetch_one(db)
        .await
        .is_ok();

    let ffmpeg = health::check("ffmpeg");
    let ffprobe = health::check("ffprobe");

    // Approximate disk usage of CinemaOS storage root (in MB).
    let storage_mb: Option<i64> = {
        let root = &state.storage_root;
        std::fs::metadata(root)
            .ok()
            .map(|m| m.len() as i64 / (1024 * 1024))
    };

    // SQLite file size in KB.
    let db_size_kb: Option<i64> = {
        let db_path = state.storage_root.join("cinemaos.db");
        std::fs::metadata(&db_path)
            .ok()
            .map(|m| m.len() as i64 / 1024)
    };

    let id = uuid::Uuid::new_v4().to_string();
    let now = chrono::Utc::now().to_rfc3339();

    sqlx::query(
        "INSERT INTO health_checks
         (id, db_connected, ffmpeg_found, ffprobe_found, storage_mb, db_size_kb, checked_at)
         VALUES (?,?,?,?,?,?,?)",
    )
    .bind(&id)
    .bind(db_connected as i64)
    .bind(ffmpeg.found as i64)
    .bind(ffprobe.found as i64)
    .bind(storage_mb)
    .bind(db_size_kb)
    .bind(&now)
    .execute(db)
    .await?;

    tracing::info!(
        id = %id,
        db_connected = db_connected,
        ffmpeg = ffmpeg.found,
        ffprobe = ffprobe.found,
        "health check recorded"
    );

    Ok(id)
}
