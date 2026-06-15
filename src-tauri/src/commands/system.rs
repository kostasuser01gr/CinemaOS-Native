// commands::system — boot/health + read queries (the load* hydration surface).
// These power "DB connected", "FFmpeg detected/missing", and the store's
// loadProject/loadShots/loadTimeline/loadAssets/loadCaptions/loadRenderJobs/loadQA.

use crate::db::{models::*, queries as q};
use crate::error::AppResult;
use crate::render::health;
use crate::state::AppState;
use serde::Serialize;
use tauri::State;

#[derive(Serialize)]
pub struct HealthReport {
    pub db_connected: bool,
    pub db_path: String,
    pub seeded: bool,
    pub ffmpeg: health::BinStatus,
    pub ffprobe: health::BinStatus,
    pub storage_root: String,
}

/// One-shot health probe shown in the UI status strip + first-run checklist.
#[tauri::command]
pub async fn system_health(state: State<'_, AppState>) -> AppResult<HealthReport> {
    let db_ok = sqlx::query_scalar::<_, i64>("SELECT 1")
        .fetch_one(&state.db)
        .await
        .is_ok();
    let projects: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM projects")
        .fetch_one(&state.db)
        .await
        .unwrap_or(0);
    let ffmpeg = health::check("ffmpeg");
    let ffprobe = health::check("ffprobe");
    tracing::info!(
        db_connected = db_ok,
        seeded = projects > 0,
        ffmpeg_found = ffmpeg.found,
        ffprobe_found = ffprobe.found,
        "system healthcheck"
    );
    Ok(HealthReport {
        db_connected: db_ok,
        db_path: state
            .storage_root
            .join("cinemaos.db")
            .to_string_lossy()
            .into(),
        seeded: projects > 0,
        ffmpeg,
        ffprobe,
        storage_root: state.storage_root.to_string_lossy().into(),
    })
}

#[tauri::command]
pub async fn db_init(state: State<'_, AppState>) -> AppResult<HealthReport> {
    system_health(state).await
}

#[tauri::command]
pub async fn db_health(state: State<'_, AppState>) -> AppResult<HealthReport> {
    system_health(state).await
}

/// Seed Last Fare if the DB is empty. Safe to call repeatedly.
#[tauri::command]
pub async fn db_seed(state: State<'_, AppState>) -> AppResult<bool> {
    let ran = crate::db::seed_if_empty(&state.db).await?;
    if ran {
        crate::files::scaffold_project(&state.project_dir("last_fare_ep1"))?;
        q::log(
            &state.db,
            Some("last_fare_ep1"),
            "ok",
            "system",
            Some("db.seed"),
            "Last Fare demo seeded into SQLite",
        )
        .await?;
    }
    Ok(ran)
}

#[tauri::command]
pub async fn seed_if_empty(state: State<'_, AppState>) -> AppResult<bool> {
    db_seed(state).await
}

// ---------- load* read queries ----------

#[tauri::command]
pub async fn load_project(state: State<'_, AppState>, id: String) -> AppResult<Project> {
    q::get_project(&state.db, &id).await
}

#[tauri::command]
pub async fn load_shots(state: State<'_, AppState>, project_id: String) -> AppResult<Vec<Shot>> {
    q::shots_for_project(&state.db, &project_id).await
}

#[tauri::command]
pub async fn load_scenes(state: State<'_, AppState>, project_id: String) -> AppResult<Vec<Scene>> {
    Ok(
        sqlx::query_as::<_, Scene>("SELECT * FROM scenes WHERE project_id=? ORDER BY ord")
            .bind(&project_id)
            .fetch_all(&state.db)
            .await?,
    )
}

#[tauri::command]
pub async fn load_assets(state: State<'_, AppState>, project_id: String) -> AppResult<Vec<Asset>> {
    Ok(
        sqlx::query_as::<_, Asset>("SELECT * FROM assets WHERE project_id=? ORDER BY created_at")
            .bind(&project_id)
            .fetch_all(&state.db)
            .await?,
    )
}

#[tauri::command]
pub async fn load_captions(
    state: State<'_, AppState>,
    project_id: String,
) -> AppResult<Vec<Caption>> {
    Ok(
        sqlx::query_as::<_, Caption>("SELECT * FROM captions WHERE project_id=? ORDER BY ord")
            .bind(&project_id)
            .fetch_all(&state.db)
            .await?,
    )
}

#[derive(Serialize)]
pub struct TimelinePayload {
    pub tracks: Vec<TimelineTrack>,
    pub items: Vec<TimelineItem>,
}

#[tauri::command]
pub async fn load_timeline(
    state: State<'_, AppState>,
    project_id: String,
) -> AppResult<TimelinePayload> {
    let tracks = sqlx::query_as::<_, TimelineTrack>(
        "SELECT * FROM timeline_tracks WHERE project_id=? ORDER BY ord",
    )
    .bind(&project_id)
    .fetch_all(&state.db)
    .await?;
    let items = sqlx::query_as::<_, TimelineItem>(
        "SELECT * FROM timeline_items WHERE project_id=? ORDER BY ord",
    )
    .bind(&project_id)
    .fetch_all(&state.db)
    .await?;
    Ok(TimelinePayload { tracks, items })
}

#[tauri::command]
pub async fn load_render_jobs(
    state: State<'_, AppState>,
    project_id: String,
) -> AppResult<Vec<RenderJobRow>> {
    Ok(sqlx::query_as::<_, RenderJobRow>(
        "SELECT id,project_id,preset,render_mode,status,progress,stage,out_path,probe_json,error,started_at,finished_at
         FROM render_jobs WHERE project_id=? ORDER BY started_at DESC")
        .bind(&project_id).fetch_all(&state.db).await?)
}

#[tauri::command]
pub async fn load_logs(state: State<'_, AppState>, project_id: String) -> AppResult<Vec<LogRow>> {
    Ok(sqlx::query_as::<_, LogRow>(
        "SELECT ts,level,source,command,msg FROM command_logs
         WHERE project_id=? OR project_id IS NULL ORDER BY id DESC LIMIT 100",
    )
    .bind(&project_id)
    .fetch_all(&state.db)
    .await?)
}

#[tauri::command]
pub async fn load_routes(state: State<'_, AppState>) -> AppResult<Vec<RouteStatusRow>> {
    Ok(
        sqlx::query_as::<_, RouteStatusRow>("SELECT * FROM api_route_status")
            .fetch_all(&state.db)
            .await?,
    )
}

#[tauri::command]
pub async fn load_credits(
    state: State<'_, AppState>,
    project_id: String,
) -> AppResult<CreditSummary> {
    q::credit_summary(&state.db, &project_id).await
}

#[derive(Serialize, sqlx::FromRow)]
pub struct QaCheckRow {
    pub id: String,
    pub label: String,
    pub ok: bool,
    pub detail: Option<String>,
    pub fix: Option<String>,
}

#[derive(Serialize)]
pub struct QaPayload {
    pub checks: Vec<QaCheckRow>,
    pub passed: u32,
    pub total: u32,
    pub score: u32,
}

#[tauri::command]
pub async fn load_qa(state: State<'_, AppState>, project_id: String) -> AppResult<QaPayload> {
    let run_id: Option<String> = sqlx::query_scalar(
        "SELECT run_id FROM qa_checks WHERE project_id=? ORDER BY at DESC LIMIT 1",
    )
    .bind(&project_id)
    .fetch_optional(&state.db)
    .await?;

    let Some(run_id) = run_id else {
        return Ok(QaPayload {
            checks: Vec::new(),
            passed: 0,
            total: 0,
            score: 0,
        });
    };

    let checks = sqlx::query_as::<_, QaCheckRow>(
        "SELECT check_id AS id,label,ok,detail,fix_action AS fix FROM qa_checks
         WHERE project_id=? AND run_id=? ORDER BY rowid",
    )
    .bind(&project_id)
    .bind(run_id)
    .fetch_all(&state.db)
    .await?;
    let passed = checks.iter().filter(|check| check.ok).count() as u32;
    let total = checks.len() as u32;
    let score = if total == 0 {
        0
    } else {
        ((passed as f64 / total as f64) * 100.0).round() as u32
    };
    Ok(QaPayload {
        checks,
        passed,
        total,
        score,
    })
}
