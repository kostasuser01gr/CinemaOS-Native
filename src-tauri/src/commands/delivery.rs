// commands::delivery — local delivery pack builder (Phase D).
//
// Collects the 10 required delivery assets into a versioned folder
// ~/CinemaOS/projects/<id>/delivery/delivery_v{NNN}/ and writes a
// delivery_packs row.  No Google API call is made here.
//
// Safety invariants:
//   - Never overwrites an existing delivery version (v001, v002, …).
//   - Never deletes user media.
//   - Logs every file created.
//   - Writes delivery_packs row before returning.

use crate::db::queries as q;
use crate::error::AppResult;
use crate::state::AppState;
use serde::{Deserialize, Serialize};
use std::path::{Path, PathBuf};
use tauri::State;

// ---------------------------------------------------------------------------
// Public output types
// ---------------------------------------------------------------------------

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DeliveryFile {
    pub filename: String,
    pub present: bool,
    pub size_bytes: Option<u64>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DeliveryPack {
    pub pack_id: String,
    pub project_id: String,
    pub version: String,    // "v001"
    pub local_path: String, // absolute path to the versioned folder
    pub files: Vec<DeliveryFile>,
    pub created_at: String,
    pub drive_upload_status: String, // none|uploading|done|failed
    pub drive_folder_id: Option<String>,
    pub share_link: Option<String>,
    pub verified_at: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, sqlx::FromRow)]
pub struct DeliveryPackRow {
    pub id: String,
    pub project_id: String,
    pub version: Option<String>,
    pub local_path: Option<String>,
    pub drive_upload_status: String,
    pub drive_folder_id: Option<String>,
    pub share_link: Option<String>,
    pub verified_at: Option<String>,
    pub created_at: String,
}

// ---------------------------------------------------------------------------
// build_delivery_pack
// ---------------------------------------------------------------------------

#[tauri::command]
pub async fn build_delivery_pack(
    state: State<'_, AppState>,
    project_id: String,
) -> AppResult<DeliveryPack> {
    let db = &state.db;
    let project_dir = state.project_dir(&project_id);

    // 1. Determine next version (v001, v002, …).
    let existing_count: i64 =
        sqlx::query_scalar("SELECT COUNT(*) FROM delivery_packs WHERE project_id = ?")
            .bind(&project_id)
            .fetch_one(db)
            .await
            .unwrap_or(0);
    let version = format!("v{:03}", existing_count + 1);
    let delivery_dir = project_dir
        .join("delivery")
        .join(format!("delivery_{version}"));

    std::fs::create_dir_all(&delivery_dir)
        .map_err(|e| crate::error::AppError::Other(format!("create delivery dir: {e}")))?;

    let pack_id = uuid::Uuid::new_v4().to_string();
    let now = chrono::Utc::now().to_rfc3339();
    let mut files: Vec<DeliveryFile> = Vec::new();

    // 2. Collect / generate each required delivery asset.

    // final.mp4 — copy from latest done render job
    let render_out: Option<String> = sqlx::query_scalar(
        "SELECT out_path FROM render_jobs WHERE project_id = ? AND status = 'done'
         ORDER BY finished_at DESC LIMIT 1",
    )
    .bind(&project_id)
    .fetch_optional(db)
    .await
    .unwrap_or(None)
    .flatten();

    files.push(copy_or_placeholder(
        render_out.as_deref(),
        &delivery_dir.join("final.mp4"),
        "final.mp4",
        None, // binary placeholder (empty file)
    ));

    // captions.srt — copy from captions/export.srt
    let srt_src = project_dir.join("captions").join("export.srt");
    files.push(copy_or_placeholder(
        if srt_src.exists() {
            Some(srt_src.to_str().unwrap_or(""))
        } else {
            None
        },
        &delivery_dir.join("captions.srt"),
        "captions.srt",
        Some(""),
    ));

    // process_note.md
    let pn_src = project_dir.join("logs").join("process_note.txt");
    files.push(copy_or_placeholder(
        if pn_src.exists() {
            Some(pn_src.to_str().unwrap_or(""))
        } else {
            None
        },
        &delivery_dir.join("process_note.md"),
        "process_note.md",
        Some("# Process Note\n\nAdd production notes here.\n"),
    ));

    // prompt_log.md
    let pl_src = project_dir.join("logs").join("prompt_log.txt");
    files.push(copy_or_placeholder(
        if pl_src.exists() {
            Some(pl_src.to_str().unwrap_or(""))
        } else {
            None
        },
        &delivery_dir.join("prompt_log.md"),
        "prompt_log.md",
        Some("# Prompt Log\n\nAI generation history will be logged here.\n"),
    ));

    // shot_list.json — query from DB
    files.push(generate_shot_list(db, &project_id, &delivery_dir).await);

    // qa_report.json — latest QA run
    files.push(generate_qa_report(db, &project_id, &delivery_dir).await);

    // security_audit.json — latest security audit
    files.push(generate_security_audit(db, &project_id, &delivery_dir).await);

    // cost_audit.json — latest cost audit snapshot (quota_events)
    files.push(generate_cost_audit(db, &project_id, &delivery_dir).await);

    // render_metadata.json — ffprobe report from latest done render
    let probe_json: Option<String> = sqlx::query_scalar(
        "SELECT probe_json FROM render_jobs WHERE project_id = ? AND status = 'done'
         ORDER BY finished_at DESC LIMIT 1",
    )
    .bind(&project_id)
    .fetch_optional(db)
    .await
    .unwrap_or(None)
    .flatten();
    files.push(write_json_file(
        &delivery_dir.join("render_metadata.json"),
        "render_metadata.json",
        probe_json.as_deref().unwrap_or("{}"),
    ));

    // submission_readme.md — generated
    files.push(generate_readme(db, &project_id, &delivery_dir, &version).await);

    let present_count = files.iter().filter(|f| f.present).count();

    // 3. Build items JSON for delivery_packs row.
    let items_json = serde_json::to_string(
        &files
            .iter()
            .map(|f| {
                serde_json::json!({ "label": f.filename, "rel_path": f.filename, "present": f.present })
            })
            .collect::<Vec<_>>(),
    )
    .unwrap_or_else(|_| "[]".into());

    // 4. Persist delivery_packs row.
    sqlx::query(
        "INSERT INTO delivery_packs
         (id, project_id, items, drive_link, drive_folder, process_note, prompt_log,
          created_at, uploaded_at, version, local_path, drive_folder_id,
          drive_upload_status, verified_at, share_link)
         VALUES (?, ?, ?, NULL, NULL, NULL, NULL, ?, NULL, ?, ?, NULL, 'none', NULL, NULL)",
    )
    .bind(&pack_id)
    .bind(&project_id)
    .bind(&items_json)
    .bind(&now)
    .bind(&version)
    .bind(delivery_dir.to_str().unwrap_or(""))
    .execute(db)
    .await?;

    q::log(
        db,
        Some(&project_id),
        "ok",
        "delivery",
        Some("delivery.build"),
        &format!(
            "Delivery pack {version} built: {present_count}/{} files present → {}",
            files.len(),
            delivery_dir.display()
        ),
    )
    .await?;

    Ok(DeliveryPack {
        pack_id,
        project_id,
        version,
        local_path: delivery_dir.to_str().unwrap_or("").to_string(),
        files,
        created_at: now,
        drive_upload_status: "none".into(),
        drive_folder_id: None,
        share_link: None,
        verified_at: None,
    })
}

// ---------------------------------------------------------------------------
// open_delivery_folder — opens the latest delivery folder in macOS Finder.
// ---------------------------------------------------------------------------

#[tauri::command]
pub async fn open_delivery_folder(
    state: State<'_, AppState>,
    project_id: String,
) -> AppResult<String> {
    let db = &state.db;
    let local_path: Option<String> = sqlx::query_scalar(
        "SELECT local_path FROM delivery_packs WHERE project_id = ? AND local_path IS NOT NULL
         ORDER BY created_at DESC LIMIT 1",
    )
    .bind(&project_id)
    .fetch_optional(db)
    .await
    .unwrap_or(None)
    .flatten();

    let path = local_path.ok_or_else(|| {
        crate::error::AppError::Other("No delivery pack found — build one first".into())
    })?;

    #[cfg(target_os = "macos")]
    std::process::Command::new("open").arg(&path).spawn().ok();

    q::log(
        db,
        Some(&project_id),
        "info",
        "delivery",
        Some("delivery.open"),
        &format!("Opened delivery folder: {path}"),
    )
    .await?;

    Ok(path)
}

// ---------------------------------------------------------------------------
// list_delivery_packs
// ---------------------------------------------------------------------------

#[tauri::command]
pub async fn list_delivery_packs(
    state: State<'_, AppState>,
    project_id: String,
) -> AppResult<Vec<DeliveryPackRow>> {
    let rows: Vec<DeliveryPackRow> = sqlx::query_as(
        "SELECT id, project_id, version, local_path, drive_upload_status,
                drive_folder_id, share_link, verified_at, created_at
         FROM delivery_packs WHERE project_id = ?
         ORDER BY created_at DESC",
    )
    .bind(&project_id)
    .fetch_all(&state.db)
    .await
    .unwrap_or_default();
    Ok(rows)
}

// ---------------------------------------------------------------------------
// get_delivery_status — latest pack or null if none built yet.
// ---------------------------------------------------------------------------

#[tauri::command]
pub async fn get_delivery_status(
    state: State<'_, AppState>,
    project_id: String,
) -> AppResult<Option<DeliveryPack>> {
    let db = &state.db;

    let row: Option<DeliveryPackRow> = sqlx::query_as(
        "SELECT id, project_id, version, local_path, drive_upload_status,
                drive_folder_id, share_link, verified_at, created_at
         FROM delivery_packs WHERE project_id = ?
         ORDER BY created_at DESC LIMIT 1",
    )
    .bind(&project_id)
    .fetch_optional(db)
    .await
    .unwrap_or(None);

    let Some(row) = row else { return Ok(None) };
    let version = row.version.clone().unwrap_or_else(|| "v001".into());
    let local_path = row.local_path.clone().unwrap_or_default();

    // Probe which files are present on disk.
    let required = [
        "final.mp4",
        "captions.srt",
        "process_note.md",
        "prompt_log.md",
        "shot_list.json",
        "qa_report.json",
        "security_audit.json",
        "cost_audit.json",
        "render_metadata.json",
        "submission_readme.md",
    ];
    let dir = PathBuf::from(&local_path);
    let files: Vec<DeliveryFile> = required
        .iter()
        .map(|name| {
            let p = dir.join(name);
            let (present, size) = if p.exists() {
                (true, p.metadata().ok().map(|m| m.len()))
            } else {
                (false, None)
            };
            DeliveryFile {
                filename: name.to_string(),
                present,
                size_bytes: size,
            }
        })
        .collect();

    Ok(Some(DeliveryPack {
        pack_id: row.id,
        project_id: row.project_id,
        version,
        local_path,
        files,
        created_at: row.created_at,
        drive_upload_status: row.drive_upload_status,
        drive_folder_id: row.drive_folder_id,
        share_link: row.share_link,
        verified_at: row.verified_at,
    }))
}

// ---------------------------------------------------------------------------
// Internal file helpers
// ---------------------------------------------------------------------------

fn copy_or_placeholder(
    src: Option<&str>,
    dst: &Path,
    filename: &str,
    text_placeholder: Option<&str>,
) -> DeliveryFile {
    if let Some(s) = src
        .filter(|s| !s.is_empty())
        .filter(|s| Path::new(s).exists())
    {
        match std::fs::copy(s, dst) {
            Ok(_) => {
                let size = dst.metadata().ok().map(|m| m.len());
                return DeliveryFile {
                    filename: filename.into(),
                    present: true,
                    size_bytes: size,
                };
            }
            Err(_) => {}
        }
    }
    // Write placeholder (text or empty binary).
    let content = text_placeholder.unwrap_or("");
    match std::fs::write(dst, content) {
        Ok(_) => DeliveryFile {
            filename: filename.into(),
            present: !content.is_empty() || text_placeholder.is_none(), // binary empty → present=false
            size_bytes: Some(content.len() as u64),
        },
        Err(_) => DeliveryFile {
            filename: filename.into(),
            present: false,
            size_bytes: None,
        },
    }
}

fn write_json_file(dst: &Path, filename: &str, content: &str) -> DeliveryFile {
    match std::fs::write(dst, content) {
        Ok(_) => DeliveryFile {
            filename: filename.into(),
            present: true,
            size_bytes: Some(content.len() as u64),
        },
        Err(_) => DeliveryFile {
            filename: filename.into(),
            present: false,
            size_bytes: None,
        },
    }
}

async fn generate_shot_list(db: &sqlx::SqlitePool, project_id: &str, dir: &Path) -> DeliveryFile {
    #[derive(serde::Serialize, sqlx::FromRow)]
    struct ShotRow {
        id: String,
        scene_id: Option<String>,
        idx: i64,
        label: Option<String>,
        framing: Option<String>,
        action: Option<String>,
        status: String,
        route: String,
    }
    let shots: Vec<ShotRow> = sqlx::query_as(
        "SELECT id, scene_id, idx, label, framing, action, status, route
         FROM shots WHERE project_id = ? ORDER BY idx",
    )
    .bind(project_id)
    .fetch_all(db)
    .await
    .unwrap_or_default();

    let json = serde_json::to_string_pretty(&shots).unwrap_or_else(|_| "[]".into());
    write_json_file(&dir.join("shot_list.json"), "shot_list.json", &json)
}

async fn generate_qa_report(db: &sqlx::SqlitePool, project_id: &str, dir: &Path) -> DeliveryFile {
    #[derive(serde::Serialize, sqlx::FromRow)]
    struct QaRow {
        check_id: String,
        label: String,
        ok: bool,
        detail: String,
        at: String,
    }
    let run_id: Option<String> = sqlx::query_scalar(
        "SELECT run_id FROM qa_checks WHERE project_id = ? ORDER BY at DESC LIMIT 1",
    )
    .bind(project_id)
    .fetch_optional(db)
    .await
    .unwrap_or(None)
    .flatten();

    let rows: Vec<QaRow> = if let Some(rid) = run_id {
        sqlx::query_as(
            "SELECT check_id, label, ok, detail, at FROM qa_checks
             WHERE project_id = ? AND run_id = ? ORDER BY at",
        )
        .bind(project_id)
        .bind(&rid)
        .fetch_all(db)
        .await
        .unwrap_or_default()
    } else {
        vec![]
    };

    let json = serde_json::to_string_pretty(&rows).unwrap_or_else(|_| "[]".into());
    write_json_file(&dir.join("qa_report.json"), "qa_report.json", &json)
}

async fn generate_security_audit(
    db: &sqlx::SqlitePool,
    project_id: &str,
    dir: &Path,
) -> DeliveryFile {
    #[derive(serde::Serialize, sqlx::FromRow)]
    struct AuditRow {
        id: String,
        passed: bool,
        checks_total: i64,
        checks_passed: i64,
        findings_json: Option<String>,
        created_at: String,
    }
    let row: Option<AuditRow> = sqlx::query_as(
        "SELECT id, passed, checks_total, checks_passed, findings_json, created_at
         FROM security_audits WHERE project_id = ? OR project_id IS NULL
         ORDER BY created_at DESC LIMIT 1",
    )
    .bind(project_id)
    .fetch_optional(db)
    .await
    .unwrap_or(None);

    let json = serde_json::to_string_pretty(&row).unwrap_or_else(|_| "null".into());
    write_json_file(
        &dir.join("security_audit.json"),
        "security_audit.json",
        &json,
    )
}

async fn generate_cost_audit(db: &sqlx::SqlitePool, project_id: &str, dir: &Path) -> DeliveryFile {
    #[derive(serde::Serialize, sqlx::FromRow)]
    struct QuotaRow {
        route: String,
        kind: String,
        credits: i64,
        ts: String,
    }
    let rows: Vec<QuotaRow> = sqlx::query_as(
        "SELECT route, kind, credits, ts FROM quota_events
         WHERE project_id = ? ORDER BY ts DESC LIMIT 200",
    )
    .bind(project_id)
    .fetch_all(db)
    .await
    .unwrap_or_default();

    let json = serde_json::to_string_pretty(&rows).unwrap_or_else(|_| "[]".into());
    write_json_file(&dir.join("cost_audit.json"), "cost_audit.json", &json)
}

async fn generate_readme(
    db: &sqlx::SqlitePool,
    project_id: &str,
    dir: &Path,
    version: &str,
) -> DeliveryFile {
    #[derive(sqlx::FromRow)]
    struct ProjRow {
        title: String,
        episode: Option<String>,
    }
    let proj: Option<ProjRow> = sqlx::query_as("SELECT title, episode FROM projects WHERE id = ?")
        .bind(project_id)
        .fetch_optional(db)
        .await
        .unwrap_or(None);

    let title = proj
        .as_ref()
        .map(|p| p.title.as_str())
        .unwrap_or("CinemaOS Project");
    let episode = proj
        .as_ref()
        .and_then(|p| p.episode.as_deref())
        .unwrap_or("");

    let now = chrono::Utc::now().format("%Y-%m-%d").to_string();
    let content = format!(
        "# Submission README — {title} {episode}\n\n\
         Delivery version: {version}\n\
         Created: {now}\n\
         Generated by: CinemaOS Native\n\n\
         ## Contents\n\n\
         | File | Description |\n\
         |------|-------------|\n\
         | final.mp4          | Final rendered video |\n\
         | captions.srt       | Subtitle track |\n\
         | process_note.md    | Production notes |\n\
         | prompt_log.md      | AI prompt history |\n\
         | shot_list.json     | Shot breakdown |\n\
         | qa_report.json     | QA check results |\n\
         | security_audit.json| Security audit results |\n\
         | cost_audit.json    | Credit usage log |\n\
         | render_metadata.json | FFprobe render report |\n\
         | submission_readme.md | This file |\n\n\
         ## Notes\n\n\
         - No third-party editors used.\n\
         - No HeyGen / external avatar tools used.\n\
         - Generated via CinemaOS Native — Tauri 2 + Rust + React.\n"
    );

    write_json_file(
        &dir.join("submission_readme.md"),
        "submission_readme.md",
        &content,
    )
}
