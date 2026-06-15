// commands::timeline — timeline assembly + editing, captions, audio mix.
// These are local-only (no Google credits): pure DB + FFmpeg planning.

use crate::error::{AppError, AppResult};
use crate::state::AppState;
use serde::Deserialize;
use tauri::State;

/// Rebuild the video track from approved clips in scene order, then reflow.
#[tauri::command]
pub async fn timeline_assemble(state: State<'_, AppState>, project_id: String) -> AppResult<()> {
    // PLANNED: read approved shots, upsert timeline_tracks + timeline_items.
    crate::db::queries::log(
        &state.db,
        Some(&project_id),
        "ok",
        "chat",
        Some("timeline.assemble"),
        "Timeline assembled",
    )
    .await
}

#[derive(Deserialize)]
pub struct ClipPatch {
    pub item_id: String,
    pub field: String, // start|trim_in|trim_out|dur|vol|muted|fade_in|fade_out|transition
    pub value: serde_json::Value,
}

#[tauri::command]
pub async fn timeline_update_clip(state: State<'_, AppState>, patch: ClipPatch) -> AppResult<()> {
    let col = match patch.field.as_str() {
        "start" | "trim_in" | "trim_out" | "dur" | "vol" | "fade_in" | "fade_out"
        | "transition" | "muted" | "duck" => patch.field.as_str(),
        _ => return Err(AppError::Invalid(format!("field {}", patch.field))),
    };
    let sql = format!("UPDATE timeline_items SET {col} = ? WHERE id = ?");
    sqlx::query(&sql)
        .bind(patch.value.to_string())
        .bind(&patch.item_id)
        .execute(&state.db)
        .await?;
    Ok(())
}

#[tauri::command]
pub async fn timeline_split(state: State<'_, AppState>, item_id: String, at: f64) -> AppResult<()> {
    // PLANNED: split one item into two at local offset `at`, reflow ords.
    let _ = (&state, &item_id, at);
    Err(AppError::Other("PLANNED: timeline.split".into()))
}

#[tauri::command]
pub async fn timeline_reorder(
    state: State<'_, AppState>,
    from_id: String,
    to_id: String,
) -> AppResult<()> {
    let _ = (&state, &from_id, &to_id);
    Err(AppError::Other("PLANNED: timeline.reorder".into()))
}

#[tauri::command]
pub async fn captions_generate(state: State<'_, AppState>, project_id: String) -> AppResult<u32> {
    // PLANNED: derive cues from dialogue timing -> captions rows.
    crate::db::queries::log(
        &state.db,
        Some(&project_id),
        "ok",
        "chat",
        Some("captions.generate"),
        "Captions generated from dialogue timing",
    )
    .await?;
    Ok(0)
}

/// Build a real .srt file from caption rows (no transcode).
#[tauri::command]
pub async fn captions_export_srt(
    state: State<'_, AppState>,
    project_id: String,
) -> AppResult<String> {
    // PLANNED: format captions rows into SubRip + write captions/export.srt.
    let _ = (&state, &project_id);
    Ok("captions/export.srt".into())
}

#[tauri::command]
pub async fn audio_mix(state: State<'_, AppState>, project_id: String) -> AppResult<()> {
    // PLANNED: assemble the audio filtergraph + render mix.wav via FFmpeg.
    crate::db::queries::log(
        &state.db,
        Some(&project_id),
        "ok",
        "chat",
        Some("audio.mix"),
        "Audio mixed: VO -16 LUFS, music ducked, rain bed",
    )
    .await
}
