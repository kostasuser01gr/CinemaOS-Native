// commands::gen — generation queue + asset operations. Every credit-spending
// entry point estimates first, gates on confirm, records a quota event, and
// degrades to manual import when a route is unavailable.

use crate::db::queries as q;
use crate::error::{AppError, AppResult};
use crate::files;
use crate::state::AppState;
use serde::Serialize;
use tauri::State;

#[derive(Serialize)]
pub struct Estimate {
    pub count: u32,
    pub per_unit: u32,
    pub total: u32,
    pub route: String,
    /// True when the route is currently usable; false => UI shows manual fallback.
    pub route_available: bool,
}

/// Preview cost before spending anything (drives the confirm sheet + tracker).
#[tauri::command]
pub async fn gen_estimate(
    state: State<'_, AppState>,
    project_id: String,
    route: String,
) -> AppResult<Estimate> {
    let shots = q::shots_planned_for_route(&state.db, &project_id, &route).await?;
    let per = match route.as_str() {
        "veo" => 18,
        "image" => 2,
        _ => 4,
    };
    let routes = state.routes.read().await;
    let available = routes
        .0
        .get(&route)
        .map(|r| {
            matches!(
                r.status,
                crate::google::router::RouteStatus::Available
                    | crate::google::router::RouteStatus::Limited
            )
        })
        .unwrap_or(false);
    Ok(Estimate {
        count: shots.len() as u32,
        per_unit: per,
        total: shots.len() as u32 * per,
        route,
        route_available: available,
    })
}

#[tauri::command]
pub async fn gen_queue_images(
    state: State<'_, AppState>,
    project_id: String,
    confirm: bool,
) -> AppResult<u32> {
    enqueue(&state, &project_id, "image", confirm).await
}

#[tauri::command]
pub async fn gen_queue_veo(
    state: State<'_, AppState>,
    project_id: String,
    confirm: bool,
) -> AppResult<u32> {
    enqueue(&state, &project_id, "veo", confirm).await
}

async fn enqueue(state: &AppState, project_id: &str, route: &str, confirm: bool) -> AppResult<u32> {
    let shots = q::shots_planned_for_route(&state.db, project_id, route).await?;
    let per = if route == "veo" { 18 } else { 2 };
    let total = shots.len() as u32 * per;
    if !confirm {
        return Err(AppError::ConfirmRequired {
            action: format!("{route}.generate"),
            credits: total,
        });
    }
    let now = chrono::Local::now().format("%H:%M").to_string();
    for s in &shots {
        let id = uuid::Uuid::new_v4().to_string();
        sqlx::query(
            "INSERT INTO render_jobs (id,project_id,preset,status,progress) VALUES (?,?,?,?,0)",
        )
        .bind(&id)
        .bind(project_id)
        .bind(format!("gen:{route}"))
        .bind("queued")
        .execute(&state.db)
        .await?; // queue reuses a jobs table in native; prototype uses a queue table
        q::set_shot_status(&state.db, &s.id, "queued").await?;
        let _ = now;
    }
    q::record_quota(
        &state.db,
        project_id,
        route,
        "estimate",
        None,
        total as i64,
        "queue",
    )
    .await?;
    q::log(
        &state.db,
        Some(project_id),
        "ok",
        "chat",
        Some("gen.queue"),
        &format!("Queued {} {} jobs (~{} credits)", shots.len(), route, total),
    )
    .await?;
    Ok(shots.len() as u32)
}

/// Run one queued generation. PLANNED: calls gemini.generate_image/video, then
/// downloads the media into the asset library and links it to the shot.
#[tauri::command]
pub async fn gen_run_item(state: State<'_, AppState>, item_id: String) -> AppResult<()> {
    // On RouteUnavailable, surface fallback=true so the UI prompts manual import.
    let _ = (&state, &item_id);
    Err(AppError::RouteUnavailable {
        route: "veo".into(),
        reason: "PLANNED: native generation not implemented".into(),
    })
}

#[tauri::command]
pub async fn gen_retry(state: State<'_, AppState>, item_id: String) -> AppResult<()> {
    sqlx::query("UPDATE render_jobs SET status='queued', progress=0 WHERE id=?")
        .bind(&item_id)
        .execute(&state.db)
        .await?;
    Ok(())
}

/// Manual fallback: import a user-provided file and attach it to a shot.
#[tauri::command]
pub async fn gen_import_asset(
    state: State<'_, AppState>,
    project_id: String,
    shot_id: Option<String>,
    src_path: String,
    kind: String,
) -> AppResult<String> {
    let root = state.project_dir(&project_id);
    let rel = files::import_asset(&root, std::path::Path::new(&src_path), &kind)?;
    let asset_id = uuid::Uuid::new_v4().to_string();
    let asset = crate::db::models::Asset {
        id: asset_id.clone(),
        project_id: project_id.clone(),
        shot_id: shot_id.clone(),
        filename: rel.rsplit('/').next().unwrap_or(&rel).to_string(),
        r#type: if kind == "image" {
            "image".into()
        } else {
            "video".into()
        },
        source: Some("Manual import".into()),
        rel_path: rel,
        duration: None,
        resolution: Some("1080x1920".into()),
        fps: Some(24),
        status: "imported".into(),
        rating: 0,
        version: 1,
        seed: None,
        bytes: None,
        notes: Some("Manual fallback".into()),
        created_at: chrono::Local::now().to_rfc3339(),
    };
    q::insert_asset(&state.db, &asset).await?;
    if let Some(sid) = shot_id {
        q::set_shot_status(&state.db, &sid, "generated").await?;
    }
    q::record_quota(
        &state.db,
        &project_id,
        "manual",
        "refund",
        None,
        0,
        "manual import",
    )
    .await?;
    q::log(
        &state.db,
        Some(&project_id),
        "ok",
        "ui",
        Some("assets.import"),
        "Clip imported (manual fallback)",
    )
    .await?;
    Ok(asset_id)
}

#[tauri::command]
pub async fn asset_rate(
    state: State<'_, AppState>,
    asset_id: String,
    rating: i64,
) -> AppResult<()> {
    sqlx::query("UPDATE assets SET rating=? WHERE id=?")
        .bind(rating)
        .bind(&asset_id)
        .execute(&state.db)
        .await?;
    Ok(())
}

#[tauri::command]
pub async fn asset_assign(
    state: State<'_, AppState>,
    shot_id: String,
    asset_id: String,
) -> AppResult<()> {
    q::assign_clip(&state.db, &shot_id, &asset_id).await?;
    q::log(
        &state.db,
        None,
        "ok",
        "ui",
        Some("assets.assign"),
        "Clip assigned to timeline",
    )
    .await
}
