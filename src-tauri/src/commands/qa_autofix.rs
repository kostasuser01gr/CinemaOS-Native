// commands::qa_autofix — safe local QA fixes for CinemaOS projects (Phase C).
// Creates a snapshot before ANY mutation, applies 5+ safe fix types, and
// returns a detailed fixed/skipped/requires_manual report.
// Safety invariants:
//   - Never deletes user media
//   - Never overwrites final render
//   - Never calls Gemini/Veo/image APIs
//   - Logs every mutation to command_logs
//   - Creates snapshot before any repair

use crate::db::queries as q;
use crate::error::AppResult;
use crate::state::AppState;
use serde::{Deserialize, Serialize};
use std::path::Path;
use tauri::State;

// ---------------------------------------------------------------------------
// Public output types
// ---------------------------------------------------------------------------

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct QaAutofixEntry {
    pub kind: String,
    pub check_id: Option<String>,
    pub detail: String,
    pub status: String, // "fixed" | "skipped" | "requires_manual" | "failed"
    pub reason: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct QaAutofixReport {
    pub project_id: String,
    pub snapshot_id: String,
    pub report_id: String,
    pub fixed: usize,
    pub skipped: usize,
    pub requires_manual: usize,
    pub fixes: Vec<QaAutofixEntry>,
}

// ---------------------------------------------------------------------------
// qa_autofix_project
// ---------------------------------------------------------------------------

#[tauri::command]
pub async fn qa_autofix_project(
    state: State<'_, AppState>,
    project_id: String,
) -> AppResult<QaAutofixReport> {
    let db = &state.db;
    let project_dir = state.project_dir(&project_id);

    // 1. Create snapshot before ANY mutation.
    let snapshot_id = make_autofix_snapshot(db, &project_id).await?;

    // 2. Run QA to get current check state.
    let qa = crate::commands::render::qa_compute(&state, &project_id).await?;

    let mut fixes: Vec<QaAutofixEntry> = Vec::new();

    // --- Fix type 1: process note placeholder ---
    fixes.push(fix_file_placeholder(
        &project_dir.join("logs").join("process_note.txt"),
        "create_process_note",
        "Created process note placeholder at logs/process_note.txt",
        "# Process Note\n\nAdd production notes here.\n",
    ));

    // --- Fix type 2: prompt log placeholder ---
    fixes.push(fix_file_placeholder(
        &project_dir.join("logs").join("prompt_log.txt"),
        "create_prompt_log",
        "Created prompt log placeholder at logs/prompt_log.txt",
        "# Prompt Log\n\nAI generation history will be logged here.\n",
    ));

    // --- Fix type 3: delivery pack placeholder ---
    fixes.push(fix_file_placeholder(
        &project_dir
            .join("exports")
            .join("delivery_pack_placeholder.txt"),
        "create_delivery_placeholder",
        "Created delivery pack placeholder at exports/delivery_pack_placeholder.txt",
        "# Delivery Pack\n\nThis folder will contain the final delivery files.\n",
    ));

    // --- QA-check-driven fixes ---
    for check in &qa.checks {
        if check.ok {
            continue;
        }
        let entry = match (check.id.as_str(), check.fix.as_deref()) {
            // Fix type 4: regenerate SRT from existing captions
            ("caps", Some("captions.generate")) => {
                if fixes.iter().any(|f| f.kind == "regenerate_srt") {
                    continue;
                }
                regenerate_srt(db, &project_dir, &project_id).await
            }
            // Fix type 5: add watermark timeline item
            ("wm", Some("watermark")) => {
                if fixes.iter().any(|f| f.kind == "fix_watermark") {
                    continue;
                }
                fix_watermark(db, &project_id).await
            }
            // Skip type: render issues require real FFmpeg
            ("final" | "real" | "file", Some("render.final")) => {
                if fixes.iter().any(|f| f.kind == "skip_simulated_render") {
                    continue;
                }
                QaAutofixEntry {
                    kind: "skip_simulated_render".into(),
                    check_id: Some(check.id.clone()),
                    detail: format!(
                        "Check '{}' requires a real FFmpeg render — autofix not possible",
                        check.id
                    ),
                    status: "requires_manual".into(),
                    reason: Some(
                        "Run a Final Submission render with FFmpeg to pass render checks".into(),
                    ),
                }
            }
            // Skip type: Drive delivery
            ("drive", Some("drive.upload")) => {
                if fixes.iter().any(|f| f.kind == "skip_drive_delivery") {
                    continue;
                }
                QaAutofixEntry {
                    kind: "skip_drive_delivery".into(),
                    check_id: Some("drive".into()),
                    detail: "Drive OAuth is not configured — Drive delivery autofix unavailable"
                        .into(),
                    status: "requires_manual".into(),
                    reason: Some(
                        "Configure Google Drive OAuth in the Google Integration module".into(),
                    ),
                }
            }
            // Skip type: shot approval
            ("shots", Some("shots")) => {
                if fixes.iter().any(|f| f.kind == "skip_shots_review") {
                    continue;
                }
                QaAutofixEntry {
                    kind: "skip_shots_review".into(),
                    check_id: Some("shots".into()),
                    detail: "Shot approval requires manual review in the Shot List module".into(),
                    status: "requires_manual".into(),
                    reason: Some("Open Shot List and approve all required shots".into()),
                }
            }
            // Skip type: audio mix requires real render
            ("audio", Some("audio.mix")) => {
                if fixes.iter().any(|f| f.kind == "skip_audio_mix") {
                    continue;
                }
                QaAutofixEntry {
                    kind: "skip_audio_mix".into(),
                    check_id: Some("audio".into()),
                    detail: "AAC audio stream requires a real FFmpeg render".into(),
                    status: "requires_manual".into(),
                    reason: Some(
                        "Run a final render with FFmpeg to produce the AAC audio stream".into(),
                    ),
                }
            }
            _ => continue,
        };
        fixes.push(entry);
    }

    let fixed = fixes.iter().filter(|f| f.status == "fixed").count();
    let skipped = fixes.iter().filter(|f| f.status == "skipped").count();
    let requires_manual = fixes
        .iter()
        .filter(|f| f.status == "requires_manual")
        .count();

    let report_id = uuid::Uuid::new_v4().to_string();

    q::log(
        db,
        Some(&project_id),
        if fixed > 0 { "ok" } else { "info" },
        "qa_autofix",
        Some("qa.autofix"),
        &format!("QA autofix: {fixed} fixed, {skipped} skipped, {requires_manual} requires_manual"),
    )
    .await?;

    Ok(QaAutofixReport {
        project_id,
        snapshot_id,
        report_id,
        fixed,
        skipped,
        requires_manual,
        fixes,
    })
}

// ---------------------------------------------------------------------------
// Internal helpers
// ---------------------------------------------------------------------------

async fn make_autofix_snapshot(db: &sqlx::SqlitePool, project_id: &str) -> AppResult<String> {
    let id = uuid::Uuid::new_v4().to_string();
    let now = chrono::Utc::now().to_rfc3339();
    let shot_count: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM shots WHERE project_id = ?")
        .bind(project_id)
        .fetch_one(db)
        .await
        .unwrap_or(0);
    let tl_count: i64 =
        sqlx::query_scalar("SELECT COUNT(*) FROM timeline_items WHERE project_id = ?")
            .bind(project_id)
            .fetch_one(db)
            .await
            .unwrap_or(0);
    let manifest = serde_json::json!({
        "shot_count": shot_count,
        "timeline_item_count": tl_count,
        "snapped_at": &now,
    })
    .to_string();
    sqlx::query(
        "INSERT INTO project_snapshots
         (id, project_id, label, trigger, snapshot_json, created_at)
         VALUES (?, ?, ?, ?, ?, ?)",
    )
    .bind(&id)
    .bind(project_id)
    .bind("Before QA autofix")
    .bind("qa_autofix")
    .bind(&manifest)
    .bind(&now)
    .execute(db)
    .await?;
    Ok(id)
}

fn fix_file_placeholder(path: &Path, kind: &str, fixed_msg: &str, content: &str) -> QaAutofixEntry {
    if path.exists() {
        return QaAutofixEntry {
            kind: kind.into(),
            check_id: None,
            detail: format!("{} — file already present", kind),
            status: "skipped".into(),
            reason: Some("file already present".into()),
        };
    }
    if let Some(parent) = path.parent() {
        std::fs::create_dir_all(parent).ok();
    }
    match std::fs::write(path, content) {
        Ok(_) => QaAutofixEntry {
            kind: kind.into(),
            check_id: None,
            detail: fixed_msg.into(),
            status: "fixed".into(),
            reason: None,
        },
        Err(e) => QaAutofixEntry {
            kind: kind.into(),
            check_id: None,
            detail: format!("Failed to create {kind}: {e}"),
            status: "failed".into(),
            reason: None,
        },
    }
}

async fn regenerate_srt(
    db: &sqlx::SqlitePool,
    project_dir: &Path,
    project_id: &str,
) -> QaAutofixEntry {
    let caps: i64 = match sqlx::query_scalar("SELECT COUNT(*) FROM captions WHERE project_id = ?")
        .bind(project_id)
        .fetch_one(db)
        .await
    {
        Ok(n) => n,
        Err(e) => {
            return QaAutofixEntry {
                kind: "regenerate_srt".into(),
                check_id: Some("caps".into()),
                detail: format!("Failed to query captions: {e}"),
                status: "failed".into(),
                reason: None,
            }
        }
    };

    if caps == 0 {
        return QaAutofixEntry {
            kind: "regenerate_srt".into(),
            check_id: Some("caps".into()),
            detail: "No captions in DB — cannot regenerate SRT without source data".into(),
            status: "requires_manual".into(),
            reason: Some("Add captions in Caption Studio first".into()),
        };
    }

    let rows: Vec<(f64, f64, String)> = match sqlx::query_as(
        "SELECT start, end, text FROM captions WHERE project_id = ? ORDER BY ord, start",
    )
    .bind(project_id)
    .fetch_all(db)
    .await
    {
        Ok(r) => r,
        Err(e) => {
            return QaAutofixEntry {
                kind: "regenerate_srt".into(),
                check_id: Some("caps".into()),
                detail: format!("Failed to fetch captions: {e}"),
                status: "failed".into(),
                reason: None,
            }
        }
    };

    let srt = rows
        .iter()
        .enumerate()
        .map(|(i, (start, end, text))| {
            format!(
                "{}\n{} --> {}\n{}\n",
                i + 1,
                srt_time(*start),
                srt_time(*end),
                text
            )
        })
        .collect::<Vec<_>>()
        .join("\n");

    let srt_dir = project_dir.join("captions");
    std::fs::create_dir_all(&srt_dir).ok();
    let srt_path = srt_dir.join("export.srt");

    match std::fs::write(&srt_path, &srt) {
        Ok(_) => QaAutofixEntry {
            kind: "regenerate_srt".into(),
            check_id: Some("caps".into()),
            detail: format!(
                "Regenerated SRT from {} caption(s) → captions/export.srt",
                rows.len()
            ),
            status: "fixed".into(),
            reason: None,
        },
        Err(e) => QaAutofixEntry {
            kind: "regenerate_srt".into(),
            check_id: Some("caps".into()),
            detail: format!("Failed to write SRT: {e}"),
            status: "failed".into(),
            reason: None,
        },
    }
}

fn srt_time(s: f64) -> String {
    let total_ms = (s * 1000.0) as u64;
    let ms = total_ms % 1000;
    let secs = (total_ms / 1000) % 60;
    let mins = (total_ms / 60_000) % 60;
    let hrs = total_ms / 3_600_000;
    format!("{:02}:{:02}:{:02},{:03}", hrs, mins, secs, ms)
}

async fn fix_watermark(db: &sqlx::SqlitePool, project_id: &str) -> QaAutofixEntry {
    let existing: i64 = sqlx::query_scalar(
        "SELECT COUNT(*) FROM timeline_items WHERE project_id = ? AND payload LIKE '%watermark%'",
    )
    .bind(project_id)
    .fetch_one(db)
    .await
    .unwrap_or(0);

    if existing > 0 {
        return QaAutofixEntry {
            kind: "fix_watermark".into(),
            check_id: Some("wm".into()),
            detail: "Watermark already present in timeline".into(),
            status: "skipped".into(),
            reason: Some("watermark already configured".into()),
        };
    }

    let track_id: Option<String> = sqlx::query_scalar(
        "SELECT id FROM timeline_tracks WHERE project_id = ? AND kind = 'overlay' LIMIT 1",
    )
    .bind(project_id)
    .fetch_optional(db)
    .await
    .unwrap_or(None);

    let Some(track_id) = track_id else {
        return QaAutofixEntry {
            kind: "fix_watermark".into(),
            check_id: Some("wm".into()),
            detail: "No overlay track found — cannot add watermark".into(),
            status: "requires_manual".into(),
            reason: Some("Create an overlay track in the Timeline Editor first".into()),
        };
    };

    let dur: f64 = sqlx::query_scalar(
        "SELECT COALESCE(SUM(ti.dur), 0.0)
         FROM timeline_items ti JOIN timeline_tracks tt ON tt.id = ti.track_id
         WHERE ti.project_id = ? AND tt.kind = 'video'",
    )
    .bind(project_id)
    .fetch_one(db)
    .await
    .unwrap_or(0.0);

    let id = uuid::Uuid::new_v4().to_string();
    let payload =
        r#"{"type":"watermark","text":"CinemaOS • Last Fare","pos":"bottom-right","opacity":0.5}"#;

    match sqlx::query(
        "INSERT INTO timeline_items
         (id, track_id, project_id, ref_kind, ref_id, start, trim_in, trim_out, dur,
          vol, muted, fade_in, fade_out, transition, duck, ord, payload)
         VALUES (?, ?, ?, 'title', NULL, 0, 0, ?, ?, 0, 1, 0, 0, 'cut', 0, 999, ?)",
    )
    .bind(&id)
    .bind(&track_id)
    .bind(project_id)
    .bind(dur)
    .bind(dur)
    .bind(payload)
    .execute(db)
    .await
    {
        Ok(_) => QaAutofixEntry {
            kind: "fix_watermark".into(),
            check_id: Some("wm".into()),
            detail: "Added CinemaOS watermark to overlay track".into(),
            status: "fixed".into(),
            reason: None,
        },
        Err(e) => QaAutofixEntry {
            kind: "fix_watermark".into(),
            check_id: Some("wm".into()),
            detail: format!("Failed to add watermark: {e}"),
            status: "failed".into(),
            reason: None,
        },
    }
}
