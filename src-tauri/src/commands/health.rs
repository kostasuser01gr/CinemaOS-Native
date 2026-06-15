// commands::health — Phase B: Self-Heal + Health Checks.
// Diagnoses project health, repairs fixable issues, scans asset files on disk.
//
// Safety invariants (NEVER break these):
//   - Never deletes user media files from disk
//   - Never overwrites final renders without a snapshot
//   - Never calls Gemini, Veo, or any image/video generation API
//   - Always creates a project snapshot BEFORE any repair mutation
//   - Logs every DB mutation via tracing::info!
//   - Returns a report with fixed/skipped/failed items

use crate::db::models::*;
use crate::db::queries as q;
use crate::error::AppResult;
use crate::render::health as sys_health;
use crate::state::AppState;
use serde::{Deserialize, Serialize};
use std::path::Path;
use tauri::State;

// ---------------------------------------------------------------------------
// Return types (command-layer, not DB rows)
// ---------------------------------------------------------------------------

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DiagnosticIssue {
    pub category: String,
    pub kind: String,
    pub severity: String,
    pub fixable: bool,
    pub target_id: Option<String>,
    pub detail: String,
}

#[derive(Debug, Serialize)]
pub struct DiagnosticResult {
    pub project_id: String,
    pub health_check_id: String,
    pub report_id: String,
    pub issues: Vec<DiagnosticIssue>,
    pub total: usize,
    pub fixable: usize,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct RepairResult {
    pub kind: String,
    pub target_id: Option<String>,
    pub detail: String,
    pub status: String, // "fixed" | "skipped" | "failed"
}

#[derive(Debug, Serialize)]
pub struct SelfHealSummary {
    pub project_id: String,
    pub snapshot_id: String,
    pub report_id: String,
    pub fixed: usize,
    pub skipped: usize,
    pub failed: usize,
    pub repairs: Vec<RepairResult>,
}

// ---------------------------------------------------------------------------
// diagnose_project_inner — shared check logic, no DB side effects
// ---------------------------------------------------------------------------

async fn diagnose_project_inner(
    db: &sqlx::SqlitePool,
    project_dir: &Path,
    project_id: &str,
) -> AppResult<Vec<DiagnosticIssue>> {
    let mut issues: Vec<DiagnosticIssue> = Vec::new();

    // 1. Required project folders
    for rel in &["logs", "renders/final", "media", "media/seed", "exports"] {
        if !project_dir.join(rel).exists() {
            issues.push(DiagnosticIssue {
                category: "folder".into(),
                kind: "missing_folder".into(),
                severity: "warning".into(),
                fixable: true,
                target_id: None,
                detail: format!("Required folder missing: {rel}"),
            });
        }
    }

    // 2. Asset files present on disk
    let assets: Vec<(String, String)> = sqlx::query_as::<_, (String, String)>(
        "SELECT id, rel_path FROM assets WHERE project_id = ?",
    )
    .bind(project_id)
    .fetch_all(db)
    .await?;

    for (asset_id, rel_path) in &assets {
        if !project_dir.join(rel_path).exists() {
            issues.push(DiagnosticIssue {
                category: "asset".into(),
                kind: "missing_asset_file".into(),
                severity: "warning".into(),
                fixable: false,
                target_id: Some(asset_id.clone()),
                detail: format!("Asset file not found on disk: {rel_path}"),
            });
        }
    }

    // 3. Timeline video duration
    let tl_dur: Option<f64> = sqlx::query_scalar(
        "SELECT SUM(ti.dur) FROM timeline_items ti
         JOIN timeline_tracks tt ON tt.id = ti.track_id
         WHERE ti.project_id = ? AND tt.kind = 'video'",
    )
    .bind(project_id)
    .fetch_optional(db)
    .await
    .unwrap_or(None)
    .flatten();

    // 4. Caption overflow
    if let Some(dur) = tl_dur {
        if dur > 0.0 {
            let overflow: Vec<(String, f64)> = sqlx::query_as::<_, (String, f64)>(
                "SELECT id, end FROM captions WHERE project_id = ? AND end > ?",
            )
            .bind(project_id)
            .bind(dur)
            .fetch_all(db)
            .await
            .unwrap_or_default();

            for (cap_id, end) in overflow {
                issues.push(DiagnosticIssue {
                    category: "caption".into(),
                    kind: "caption_overflow".into(),
                    severity: "warning".into(),
                    fixable: true,
                    target_id: Some(cap_id),
                    detail: format!("Caption ends at {end:.2}s but timeline duration is {dur:.2}s"),
                });
            }
        }
    }

    // 5. Stuck render jobs (running > 30 min)
    let stuck: Vec<(String,)> = sqlx::query_as::<_, (String,)>(
        "SELECT id FROM render_jobs
         WHERE project_id = ? AND status = 'running'
         AND started_at IS NOT NULL
         AND started_at < datetime('now', '-30 minutes')",
    )
    .bind(project_id)
    .fetch_all(db)
    .await
    .unwrap_or_default();

    for (job_id,) in &stuck {
        issues.push(DiagnosticIssue {
            category: "render".into(),
            kind: "stuck_render".into(),
            severity: "error".into(),
            fixable: true,
            target_id: Some(job_id.clone()),
            detail: format!("Render job {job_id} has been running for >30 minutes"),
        });
    }

    Ok(issues)
}

// ---------------------------------------------------------------------------
// diagnose_project
// ---------------------------------------------------------------------------

#[tauri::command]
pub async fn diagnose_project(
    state: State<'_, AppState>,
    project_id: String,
) -> AppResult<DiagnosticResult> {
    let db = &state.db;
    let project_dir = state.project_dir(&project_id);
    let now = chrono::Utc::now().to_rfc3339();

    let issues = diagnose_project_inner(db, &project_dir, &project_id).await?;
    let total = issues.len();
    let fixable = issues.iter().filter(|i| i.fixable).count();

    // Write health_checks row
    let hc_id = uuid::Uuid::new_v4().to_string();
    let db_ok = sqlx::query_scalar::<_, i64>("SELECT 1")
        .fetch_one(db)
        .await
        .is_ok();
    let ffmpeg = sys_health::check("ffmpeg");
    let ffprobe = sys_health::check("ffprobe");
    let db_size_kb: Option<i64> = std::fs::metadata(state.storage_root.join("cinemaos.db"))
        .ok()
        .map(|m| m.len() as i64 / 1024);

    sqlx::query(
        "INSERT INTO health_checks
         (id, db_connected, ffmpeg_found, ffprobe_found, storage_mb, db_size_kb, checked_at)
         VALUES (?,?,?,?,?,?,?)",
    )
    .bind(&hc_id)
    .bind(db_ok as i64)
    .bind(ffmpeg.found as i64)
    .bind(ffprobe.found as i64)
    .bind(None::<i64>)
    .bind(db_size_kb)
    .bind(&now)
    .execute(db)
    .await?;

    // Write self_heal_reports row (diagnose only, no repairs yet)
    let report_id = uuid::Uuid::new_v4().to_string();
    let report_json = serde_json::to_string(&issues).unwrap_or_else(|_| "[]".into());

    sqlx::query(
        "INSERT INTO self_heal_reports
         (id, project_id, trigger, issues_found, issues_fixed, issues_skipped,
          report_json, snapshot_id, created_at)
         VALUES (?,?,?,?,?,?,?,?,?)",
    )
    .bind(&report_id)
    .bind(&project_id)
    .bind("/diagnose")
    .bind(total as i64)
    .bind(0i64)
    .bind(0i64)
    .bind(&report_json)
    .bind(None::<String>)
    .bind(&now)
    .execute(db)
    .await?;

    tracing::info!(
        project_id = %project_id,
        issues = total,
        fixable = fixable,
        health_check_id = %hc_id,
        "diagnose_project complete"
    );

    Ok(DiagnosticResult {
        project_id,
        health_check_id: hc_id,
        report_id,
        issues,
        total,
        fixable,
    })
}

// ---------------------------------------------------------------------------
// self_heal_project
// ---------------------------------------------------------------------------

#[tauri::command]
pub async fn self_heal_project(
    state: State<'_, AppState>,
    project_id: String,
) -> AppResult<SelfHealSummary> {
    let db = &state.db;
    let project_dir = state.project_dir(&project_id);

    // SAFETY: create a snapshot BEFORE any mutation.
    let snapshot_id = {
        let project = q::get_project(db, &project_id).await?;
        let snap_json = serde_json::json!({
            "project_id": project.id,
            "title": project.title,
            "phase": project.phase,
            "snapped_at": chrono::Utc::now().to_rfc3339(),
        })
        .to_string();
        let sid = uuid::Uuid::new_v4().to_string();
        let snap = ProjectSnapshot {
            id: sid.clone(),
            project_id: project_id.clone(),
            label: "Pre self-heal snapshot".into(),
            snapshot_json: snap_json,
            trigger: Some("/self-heal".into()),
            created_at: chrono::Utc::now().to_rfc3339(),
        };
        q::insert_snapshot(db, &snap).await?;
        tracing::info!(snapshot_id = %sid, "created pre-heal snapshot");
        sid
    };

    // Diagnose (inner, no DB writes)
    let issues = diagnose_project_inner(db, &project_dir, &project_id).await?;
    let mut repairs: Vec<RepairResult> = Vec::new();

    for issue in &issues {
        if !issue.fixable {
            continue;
        }
        match issue.kind.as_str() {
            "missing_folder" => {
                let rel = issue
                    .detail
                    .strip_prefix("Required folder missing: ")
                    .unwrap_or("");
                if rel.is_empty() {
                    repairs.push(RepairResult {
                        kind: "create_folder".into(),
                        target_id: None,
                        detail: "Could not parse folder path from issue detail".into(),
                        status: "failed".into(),
                    });
                    continue;
                }
                let path = project_dir.join(rel);
                match std::fs::create_dir_all(&path) {
                    Ok(_) => {
                        tracing::info!(path = %path.display(), "created missing folder");
                        repairs.push(RepairResult {
                            kind: "create_folder".into(),
                            target_id: None,
                            detail: format!("Created folder: {rel}"),
                            status: "fixed".into(),
                        });
                    }
                    Err(e) => {
                        tracing::warn!(
                            path = %path.display(),
                            err = %e,
                            "could not create folder"
                        );
                        repairs.push(RepairResult {
                            kind: "create_folder".into(),
                            target_id: None,
                            detail: format!("Failed to create {rel}: {e}"),
                            status: "failed".into(),
                        });
                    }
                }
            }
            "stuck_render" => {
                if let Some(job_id) = &issue.target_id {
                    let result = sqlx::query(
                        "UPDATE render_jobs
                         SET status = 'failed',
                             error  = 'Reset by self-heal: job was running for >30 minutes'
                         WHERE id = ? AND status = 'running'",
                    )
                    .bind(job_id)
                    .execute(db)
                    .await;
                    match result {
                        Ok(r) if r.rows_affected() > 0 => {
                            tracing::info!(job_id = %job_id, "reset stuck render job");
                            repairs.push(RepairResult {
                                kind: "reset_stuck_render".into(),
                                target_id: Some(job_id.clone()),
                                detail: format!("Reset stuck render job {job_id} → failed"),
                                status: "fixed".into(),
                            });
                        }
                        _ => {
                            repairs.push(RepairResult {
                                kind: "reset_stuck_render".into(),
                                target_id: Some(job_id.clone()),
                                detail: format!("Render job {job_id} no longer running — skipped"),
                                status: "skipped".into(),
                            });
                        }
                    }
                }
            }
            "caption_overflow" => {
                if let Some(cap_id) = &issue.target_id {
                    let tl_dur: Option<f64> = sqlx::query_scalar(
                        "SELECT SUM(ti.dur) FROM timeline_items ti
                         JOIN timeline_tracks tt ON tt.id = ti.track_id
                         WHERE ti.project_id = ? AND tt.kind = 'video'",
                    )
                    .bind(&project_id)
                    .fetch_optional(db)
                    .await
                    .unwrap_or(None)
                    .flatten();

                    if let Some(dur) = tl_dur {
                        let result =
                            sqlx::query("UPDATE captions SET end = ? WHERE id = ? AND end > ?")
                                .bind(dur)
                                .bind(cap_id)
                                .bind(dur)
                                .execute(db)
                                .await;
                        match result {
                            Ok(r) if r.rows_affected() > 0 => {
                                tracing::info!(
                                    cap_id = %cap_id,
                                    new_end = dur,
                                    "clamped caption overflow"
                                );
                                repairs.push(RepairResult {
                                    kind: "clamp_caption".into(),
                                    target_id: Some(cap_id.clone()),
                                    detail: format!("Clamped caption {cap_id} end to {dur:.2}s"),
                                    status: "fixed".into(),
                                });
                            }
                            _ => {
                                repairs.push(RepairResult {
                                    kind: "clamp_caption".into(),
                                    target_id: Some(cap_id.clone()),
                                    detail: format!(
                                        "Caption {cap_id} no longer overflows — skipped"
                                    ),
                                    status: "skipped".into(),
                                });
                            }
                        }
                    } else {
                        repairs.push(RepairResult {
                            kind: "clamp_caption".into(),
                            target_id: Some(cap_id.clone()),
                            detail: "No timeline duration — skipped".into(),
                            status: "skipped".into(),
                        });
                    }
                }
            }
            other => {
                repairs.push(RepairResult {
                    kind: other.to_string(),
                    target_id: issue.target_id.clone(),
                    detail: format!("No repair handler for kind: {other}"),
                    status: "skipped".into(),
                });
            }
        }
    }

    let fixed = repairs.iter().filter(|r| r.status == "fixed").count();
    let skipped = repairs.iter().filter(|r| r.status == "skipped").count();
    let failed = repairs.iter().filter(|r| r.status == "failed").count();

    // Write self_heal_reports row
    let report_id = uuid::Uuid::new_v4().to_string();
    let now = chrono::Utc::now().to_rfc3339();
    let report_json = serde_json::to_string(&repairs).unwrap_or_else(|_| "[]".into());

    sqlx::query(
        "INSERT INTO self_heal_reports
         (id, project_id, trigger, issues_found, issues_fixed, issues_skipped,
          report_json, snapshot_id, created_at)
         VALUES (?,?,?,?,?,?,?,?,?)",
    )
    .bind(&report_id)
    .bind(&project_id)
    .bind("/self-heal")
    .bind(issues.len() as i64)
    .bind(fixed as i64)
    .bind(skipped as i64)
    .bind(&report_json)
    .bind(&snapshot_id)
    .bind(&now)
    .execute(db)
    .await?;

    tracing::info!(
        project_id = %project_id,
        fixed = fixed,
        skipped = skipped,
        failed = failed,
        snapshot_id = %snapshot_id,
        "self_heal_project complete"
    );

    Ok(SelfHealSummary {
        project_id,
        snapshot_id,
        report_id,
        fixed,
        skipped,
        failed,
        repairs,
    })
}

// ---------------------------------------------------------------------------
// scan_asset_health
// ---------------------------------------------------------------------------

#[tauri::command]
pub async fn scan_asset_health(
    state: State<'_, AppState>,
    project_id: String,
) -> AppResult<Vec<AssetHealth>> {
    let db = &state.db;
    let project_dir = state.project_dir(&project_id);
    let now = chrono::Utc::now().to_rfc3339();

    let assets: Vec<(String, String, Option<String>)> =
        sqlx::query_as::<_, (String, String, Option<String>)>(
            "SELECT id, rel_path, shot_id FROM assets WHERE project_id = ?",
        )
        .bind(&project_id)
        .fetch_all(db)
        .await?;

    let mut rows: Vec<AssetHealth> = Vec::new();

    for (asset_id, rel_path, _shot_id) in &assets {
        let path = project_dir.join(rel_path);
        let file_exists = path.exists();
        let size_bytes: Option<i64> = if file_exists {
            std::fs::metadata(&path).ok().map(|m| m.len() as i64)
        } else {
            None
        };

        // Orphaned = not referenced by any shot as clip_id
        let linked: i64 =
            sqlx::query_scalar("SELECT COUNT(*) FROM shots WHERE clip_id = ? AND project_id = ?")
                .bind(asset_id)
                .bind(&project_id)
                .fetch_one(db)
                .await
                .unwrap_or(0);
        let is_orphaned = linked == 0;

        let issue: Option<String> = if !file_exists {
            Some("file_missing".into())
        } else if is_orphaned {
            Some("orphaned".into())
        } else {
            None
        };

        let id = uuid::Uuid::new_v4().to_string();
        let row = AssetHealth {
            id: id.clone(),
            asset_id: asset_id.clone(),
            project_id: project_id.clone(),
            file_exists: file_exists as i64,
            size_bytes,
            is_orphaned: is_orphaned as i64,
            has_duplicate: 0,
            ffprobe_ok: None,
            issue: issue.clone(),
            checked_at: now.clone(),
        };

        // Upsert — unique index is on asset_id
        sqlx::query(
            "INSERT INTO asset_health
             (id, asset_id, project_id, file_exists, size_bytes, is_orphaned,
              has_duplicate, ffprobe_ok, issue, checked_at)
             VALUES (?,?,?,?,?,?,?,?,?,?)
             ON CONFLICT(asset_id) DO UPDATE SET
               project_id   = excluded.project_id,
               file_exists  = excluded.file_exists,
               size_bytes   = excluded.size_bytes,
               is_orphaned  = excluded.is_orphaned,
               has_duplicate= excluded.has_duplicate,
               ffprobe_ok   = excluded.ffprobe_ok,
               issue        = excluded.issue,
               checked_at   = excluded.checked_at",
        )
        .bind(&id)
        .bind(asset_id)
        .bind(&project_id)
        .bind(file_exists as i64)
        .bind(size_bytes)
        .bind(is_orphaned as i64)
        .bind(0i64)
        .bind(None::<i64>)
        .bind(&issue)
        .bind(&now)
        .execute(db)
        .await?;

        rows.push(row);
    }

    tracing::info!(
        project_id = %project_id,
        scanned = rows.len(),
        "scan_asset_health complete"
    );

    Ok(rows)
}

// ---------------------------------------------------------------------------
// list_self_heal_reports
// ---------------------------------------------------------------------------

#[tauri::command]
pub async fn list_self_heal_reports(
    state: State<'_, AppState>,
    project_id: String,
    limit: Option<i64>,
) -> AppResult<Vec<SelfHealReport>> {
    let limit = limit.unwrap_or(20);
    Ok(sqlx::query_as::<_, SelfHealReport>(
        "SELECT * FROM self_heal_reports
         WHERE project_id = ?
         ORDER BY created_at DESC
         LIMIT ?",
    )
    .bind(&project_id)
    .bind(limit)
    .fetch_all(&state.db)
    .await?)
}

// ---------------------------------------------------------------------------
// list_health_checks
// ---------------------------------------------------------------------------

#[tauri::command]
pub async fn list_health_checks(
    state: State<'_, AppState>,
    limit: Option<i64>,
) -> AppResult<Vec<HealthCheck>> {
    let limit = limit.unwrap_or(20);
    Ok(sqlx::query_as::<_, HealthCheck>(
        "SELECT * FROM health_checks ORDER BY checked_at DESC LIMIT ?",
    )
    .bind(limit)
    .fetch_all(&state.db)
    .await?)
}
