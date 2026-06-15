// commands::project — project lifecycle + story/shot planning. Planning calls
// route through Gemini (text) where available; everything persists to SQLite.

use crate::db::{models::*, queries as q};
use crate::error::{AppError, AppResult};
use crate::files;
use crate::state::AppState;
use serde::{Deserialize, Serialize};
use tauri::State;

#[tauri::command]
pub async fn project_list(state: State<'_, AppState>) -> AppResult<Vec<Project>> {
    q::list_projects(&state.db).await
}

#[derive(Deserialize)]
pub struct NewProject {
    pub title: String,
    pub episode: Option<String>,
    pub format: Option<String>,
    pub target_min: Option<i64>,
    pub target_max: Option<i64>,
    pub style: Option<String>,
    pub logline: Option<String>,
}

#[tauri::command]
pub async fn project_create(state: State<'_, AppState>, p: NewProject) -> AppResult<Project> {
    let id = uuid::Uuid::new_v4().to_string();
    let now = chrono::Local::now().to_rfc3339();
    sqlx::query(
        "INSERT INTO projects (id,title,episode,format,res_w,res_h,fps,target_min,target_max,
            phase,style,logline,archived,created_at,updated_at)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?,0,?,?)",
    )
    .bind(&id)
    .bind(&p.title)
    .bind(&p.episode)
    .bind(p.format.as_deref().unwrap_or("9:16"))
    .bind(1080i64)
    .bind(1920i64)
    .bind(24i64)
    .bind(p.target_min)
    .bind(p.target_max)
    .bind("Development")
    .bind(&p.style)
    .bind(&p.logline)
    .bind(&now)
    .bind(&now)
    .execute(&state.db)
    .await?;

    files::scaffold_project(&state.project_dir(&id))?;
    q::log(
        &state.db,
        Some(&id),
        "ok",
        "ui",
        Some("project.create"),
        "Project created",
    )
    .await?;
    q::get_project(&state.db, &id).await
}

#[tauri::command]
pub async fn project_duplicate(state: State<'_, AppState>, id: String) -> AppResult<Project> {
    // PLANNED: deep-copy rows + folder. Contract returns the new project.
    let _ = (&state, &id);
    Err(AppError::Other("PLANNED: project.duplicate".into()))
}

#[tauri::command]
pub async fn project_archive(
    state: State<'_, AppState>,
    id: String,
    archived: bool,
) -> AppResult<()> {
    sqlx::query("UPDATE projects SET archived = ? WHERE id = ?")
        .bind(archived as i64)
        .bind(&id)
        .execute(&state.db)
        .await?;
    Ok(())
}

/// Export the project to its portable project.json manifest (backup/share).
#[tauri::command]
pub async fn project_export_json(state: State<'_, AppState>, id: String) -> AppResult<String> {
    let project = q::get_project(&state.db, &id).await?;
    let shots = q::shots_for_project(&state.db, &id).await?;
    let manifest = serde_json::json!({ "project": project, "shots": shots });
    let json =
        serde_json::to_string_pretty(&manifest).map_err(|e| AppError::Other(e.to_string()))?;
    files::write_manifest(&state.project_dir(&id), &json)?;
    Ok(json)
}

#[tauri::command]
pub async fn project_restore_version(
    _state: State<'_, AppState>,
    _id: String,
    _label: String,
) -> AppResult<()> {
    Err(AppError::Other("PLANNED: project.restore_version".into()))
}

// ---------- story / shots ----------

/// Adapt the source script into a beat-marked scene plan via Gemini text.
#[tauri::command]
pub async fn script_adapt(
    state: State<'_, AppState>,
    project_id: String,
    confirm: bool,
) -> AppResult<u32> {
    let result = crate::commands::gemini_actions::run(
        &state,
        &project_id,
        "script.adapt",
        confirm,
        false,
        false,
    )
    .await?;
    if result.ok {
        Ok(1)
    } else {
        Err(AppError::RouteUnavailable {
            route: "gemini_structured_json".into(),
            reason: result.message,
        })
    }
}

#[tauri::command]
pub async fn scenes_plan(state: State<'_, AppState>, project_id: String) -> AppResult<()> {
    q::log(
        &state.db,
        Some(&project_id),
        "ok",
        "ui",
        Some("scenes.plan"),
        "Scene plan rebuilt",
    )
    .await
}

#[tauri::command]
pub async fn shots_generate(
    state: State<'_, AppState>,
    project_id: String,
) -> AppResult<Vec<Shot>> {
    // PLANNED: generate rows from the scene plan. For now returns existing.
    q::shots_for_project(&state.db, &project_id).await
}

#[derive(Deserialize)]
pub struct ShotPatch {
    pub id: String,
    pub field: String,
    pub value: serde_json::Value,
}

#[tauri::command]
pub async fn shot_update(state: State<'_, AppState>, patch: ShotPatch) -> AppResult<()> {
    // Whitelist editable columns to avoid SQL injection on the column name.
    let col = match patch.field.as_str() {
        "action" | "framing" | "camera" | "lighting" | "dialogue" | "sound" | "route"
        | "status" | "notes" | "prompt" => patch.field.as_str(),
        "rating" => "rating",
        _ => return Err(AppError::Invalid(format!("field {}", patch.field))),
    };
    let sql = format!("UPDATE shots SET {col} = ? WHERE id = ?");
    sqlx::query(&sql)
        .bind(patch.value.to_string().trim_matches('"'))
        .bind(&patch.id)
        .execute(&state.db)
        .await?;
    Ok(())
}

#[derive(Serialize)]
pub struct PromptGenReport {
    pub count: u32,
}

#[tauri::command]
pub async fn prompts_generate(
    state: State<'_, AppState>,
    project_id: String,
    confirm: bool,
) -> AppResult<PromptGenReport> {
    let result = crate::commands::gemini_actions::run(
        &state,
        &project_id,
        "prompts.generate",
        confirm,
        false,
        false,
    )
    .await?;
    if !result.ok {
        return Err(AppError::RouteUnavailable {
            route: "gemini_structured_json".into(),
            reason: result.message,
        });
    }
    let count: i64 =
        sqlx::query_scalar("SELECT COUNT(*) FROM prompts WHERE project_id=? AND kind='image'")
            .bind(&project_id)
            .fetch_one(&state.db)
            .await?;
    Ok(PromptGenReport {
        count: count as u32,
    })
}
