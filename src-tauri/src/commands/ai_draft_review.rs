// commands::ai_draft_review — AI draft versioning, diff engine, review events (Phase K).
//
// SECURITY invariants:
//   - All write commands require confirm=true.
//   - No Gemini API calls. No image generation. No Veo generation.
//   - No secrets stored in any table. Token-shaped values redacted in diff output.
//   - Version history is append-only: rollback creates a new version, never deletes.
//   - preview_ai_draft_commit is strictly read-only — no DB writes.
//   - Review events are append-only.

use crate::commands::ai_drafts::{schema_for_artifact_type, AIDraftArtifact};
use crate::commands::gen_gated::validate_schema;
use crate::error::{AppError, AppResult};
use crate::state::AppState;
use serde::{Deserialize, Serialize};
use serde_json::Value;
use sha2::{Digest, Sha256};
use std::collections::BTreeSet;
use tauri::State;
use uuid::Uuid;

// ---------- result types ----------

#[derive(Debug, Clone, Serialize, Deserialize, sqlx::FromRow)]
pub struct AIDraftVersion {
    pub id: String,
    pub created_at: String,
    pub draft_id: String,
    pub version_number: i64,
    pub source: String,
    pub content_json: String,
    pub validation_errors_json: String,
    pub content_hash: String,
    pub notes: Option<String>,
    pub created_by: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, sqlx::FromRow)]
pub struct AIDraftReviewEvent {
    pub id: String,
    pub created_at: String,
    pub draft_id: String,
    pub event_type: String,
    pub from_status: Option<String>,
    pub to_status: Option<String>,
    pub message: Option<String>,
    pub actor: String,
    pub metadata_json: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DiffRow {
    pub path: String,
    pub change_type: String, // added | removed | changed
    pub left_value: Option<Value>,
    pub right_value: Option<Value>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DiffResult {
    pub left_version_id: String,
    pub right_version_id: String,
    pub total_rows: usize,
    pub truncated: bool,
    pub rows: Vec<DiffRow>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CommitPreview {
    pub artifact_type: String,
    pub status: String,
    pub can_commit: bool,
    pub blockers: Vec<String>,
    pub rows_that_would_be_created: i64,
    pub target_tables: Vec<String>,
    pub summary: String,
}

// ---------- internal helpers ----------

fn new_id() -> String {
    Uuid::new_v4().simple().to_string()[..16].to_string()
}

fn compute_hash(content: &str) -> String {
    let mut h = Sha256::new();
    h.update(content.as_bytes());
    h.finalize()
        .iter()
        .take(8)
        .map(|b| format!("{:02x}", b))
        .collect()
}

async fn next_version_num(db: &sqlx::SqlitePool, draft_id: &str) -> AppResult<i64> {
    Ok(sqlx::query_scalar::<_, i64>(
        "SELECT COALESCE(MAX(version_number), 0) + 1 FROM ai_draft_versions WHERE draft_id = ?",
    )
    .bind(draft_id)
    .fetch_one(db)
    .await?)
}

async fn append_event(
    db: &sqlx::SqlitePool,
    draft_id: &str,
    event_type: &str,
    from_status: Option<&str>,
    to_status: Option<&str>,
    message: Option<&str>,
    metadata: &str,
) -> AppResult<()> {
    sqlx::query(
        "INSERT INTO ai_draft_review_events
         (id, draft_id, event_type, from_status, to_status, message, actor, metadata_json)
         VALUES (lower(hex(randomblob(8))), ?, ?, ?, ?, ?, 'user', ?)",
    )
    .bind(draft_id)
    .bind(event_type)
    .bind(from_status)
    .bind(to_status)
    .bind(message)
    .bind(metadata)
    .execute(db)
    .await?;
    Ok(())
}

/// Ensure version 1 exists for a draft — created lazily on first version list or get.
/// Copies the current content_json from ai_draft_artifacts.
async fn ensure_initial_version(db: &sqlx::SqlitePool, draft_id: &str) -> AppResult<()> {
    let exists =
        sqlx::query_scalar::<_, i64>("SELECT COUNT(*) FROM ai_draft_versions WHERE draft_id = ?")
            .bind(draft_id)
            .fetch_one(db)
            .await?;

    if exists > 0 {
        return Ok(());
    }

    let row = sqlx::query_as::<_, (String, String)>(
        "SELECT content_json, artifact_type FROM ai_draft_artifacts WHERE id = ?",
    )
    .bind(draft_id)
    .fetch_optional(db)
    .await?;

    if let Some((content_json, artifact_type)) = row {
        let hash = compute_hash(&content_json);
        let errors = match schema_for_artifact_type(&artifact_type) {
            Some(schema) => {
                let parsed = serde_json::from_str::<Value>(&content_json)
                    .unwrap_or(Value::Object(Default::default()));
                validate_schema(&parsed, &schema)
            }
            None => vec![],
        };
        let errors_json = serde_json::to_string(&errors).unwrap_or_else(|_| "[]".to_string());

        sqlx::query(
            "INSERT OR IGNORE INTO ai_draft_versions
             (id, draft_id, version_number, source, content_json, validation_errors_json,
              content_hash, notes, created_by)
             VALUES (lower(hex(randomblob(8))), ?, 1, 'generated', ?, ?, ?, NULL, 'system')",
        )
        .bind(draft_id)
        .bind(&content_json)
        .bind(&errors_json)
        .bind(&hash)
        .execute(db)
        .await?;
    }
    Ok(())
}

// ---------- JSON diff engine ----------

/// Redact token-shaped string values.
fn redact_json_value(v: &Value) -> Value {
    match v {
        Value::String(s) => {
            if s.contains("AIza")
                || s.contains("ya29.")
                || s.contains("access_token")
                || s.contains("refresh_token")
            {
                Value::String("[REDACTED]".to_string())
            } else {
                Value::String(s.clone())
            }
        }
        Value::Object(map) => {
            let redacted = map
                .iter()
                .map(|(k, val)| (k.clone(), redact_json_value(val)))
                .collect();
            Value::Object(redacted)
        }
        Value::Array(arr) => Value::Array(arr.iter().map(redact_json_value).collect()),
        _ => v.clone(),
    }
}

/// Recursive JSON diff — records changed/added/removed paths.
/// Unchanged leaf values are not emitted to keep output concise.
/// Capped at 500 rows.
fn diff_values(path: &str, left: &Value, right: &Value, rows: &mut Vec<DiffRow>) {
    const MAX: usize = 500;
    if rows.len() >= MAX {
        return;
    }

    match (left, right) {
        (Value::Object(l), Value::Object(r)) => {
            let mut keys: BTreeSet<String> = BTreeSet::new();
            l.keys().for_each(|k| {
                keys.insert(k.clone());
            });
            r.keys().for_each(|k| {
                keys.insert(k.clone());
            });
            for key in &keys {
                if rows.len() >= MAX {
                    return;
                }
                let child = if path.is_empty() {
                    key.clone()
                } else {
                    format!("{}.{}", path, key)
                };
                match (l.get(key), r.get(key)) {
                    (Some(lv), Some(rv)) => diff_values(&child, lv, rv, rows),
                    (Some(lv), None) => rows.push(DiffRow {
                        path: child,
                        change_type: "removed".to_string(),
                        left_value: Some(redact_json_value(lv)),
                        right_value: None,
                    }),
                    (None, Some(rv)) => rows.push(DiffRow {
                        path: child,
                        change_type: "added".to_string(),
                        left_value: None,
                        right_value: Some(redact_json_value(rv)),
                    }),
                    (None, None) => {}
                }
            }
        }
        (Value::Array(l), Value::Array(r)) => {
            let max_i = l.len().max(r.len());
            for i in 0..max_i {
                if rows.len() >= MAX {
                    return;
                }
                let child = format!("{}[{}]", path, i);
                match (l.get(i), r.get(i)) {
                    (Some(lv), Some(rv)) => diff_values(&child, lv, rv, rows),
                    (Some(lv), None) => rows.push(DiffRow {
                        path: child,
                        change_type: "removed".to_string(),
                        left_value: Some(redact_json_value(lv)),
                        right_value: None,
                    }),
                    (None, Some(rv)) => rows.push(DiffRow {
                        path: child,
                        change_type: "added".to_string(),
                        left_value: None,
                        right_value: Some(redact_json_value(rv)),
                    }),
                    (None, None) => {}
                }
            }
        }
        _ => {
            if left != right {
                rows.push(DiffRow {
                    path: path.to_string(),
                    change_type: "changed".to_string(),
                    left_value: Some(redact_json_value(left)),
                    right_value: Some(redact_json_value(right)),
                });
            }
        }
    }
}

// ---------- commands ----------

#[tauri::command]
pub async fn list_ai_draft_versions(
    draft_id: String,
    state: State<'_, AppState>,
) -> AppResult<Vec<AIDraftVersion>> {
    let db = &state.db;
    ensure_initial_version(db, &draft_id).await?;
    Ok(sqlx::query_as::<_, AIDraftVersion>(
        "SELECT * FROM ai_draft_versions WHERE draft_id = ? ORDER BY version_number ASC",
    )
    .bind(&draft_id)
    .fetch_all(db)
    .await?)
}

#[tauri::command]
pub async fn get_ai_draft_version(
    id: String,
    state: State<'_, AppState>,
) -> AppResult<AIDraftVersion> {
    sqlx::query_as::<_, AIDraftVersion>("SELECT * FROM ai_draft_versions WHERE id = ?")
        .bind(&id)
        .fetch_optional(&state.db)
        .await?
        .ok_or_else(|| AppError::NotFound(format!("version {}", id)))
}

#[tauri::command]
pub async fn create_ai_draft_version(
    confirm: bool,
    draft_id: String,
    content_json: String,
    notes: Option<String>,
    state: State<'_, AppState>,
) -> AppResult<AIDraftVersion> {
    if !confirm {
        return Err(AppError::ConfirmRequired {
            action: "create_ai_draft_version".to_string(),
            credits: 0,
        });
    }
    let db = &state.db;

    let artifact_type: String =
        sqlx::query_scalar("SELECT artifact_type FROM ai_draft_artifacts WHERE id = ?")
            .bind(&draft_id)
            .fetch_optional(db)
            .await?
            .ok_or_else(|| AppError::NotFound(format!("draft {}", draft_id)))?;

    let parsed = serde_json::from_str::<Value>(&content_json)
        .map_err(|e| AppError::Invalid(format!("invalid JSON: {}", e)))?;

    let errors = match schema_for_artifact_type(&artifact_type) {
        Some(schema) => validate_schema(&parsed, &schema),
        None => vec![],
    };
    let errors_json = serde_json::to_string(&errors).unwrap_or_else(|_| "[]".to_string());
    let hash = compute_hash(&content_json);
    let version_num = next_version_num(db, &draft_id).await?;

    sqlx::query(
        "INSERT INTO ai_draft_versions
         (id, draft_id, version_number, source, content_json, validation_errors_json,
          content_hash, notes, created_by)
         VALUES (lower(hex(randomblob(8))), ?, ?, 'edited', ?, ?, ?, ?, 'user')",
    )
    .bind(&draft_id)
    .bind(version_num)
    .bind(&content_json)
    .bind(&errors_json)
    .bind(&hash)
    .bind(&notes)
    .execute(db)
    .await?;

    sqlx::query(
        "UPDATE ai_draft_artifacts
         SET content_json = ?, validation_errors_json = ?, updated_at = datetime('now')
         WHERE id = ?",
    )
    .bind(&content_json)
    .bind(&errors_json)
    .bind(&draft_id)
    .execute(db)
    .await?;

    let msg = notes.as_deref().unwrap_or("version created");
    append_event(db, &draft_id, "edited", None, None, Some(msg), "{}").await?;

    Ok(sqlx::query_as::<_, AIDraftVersion>(
        "SELECT * FROM ai_draft_versions WHERE draft_id = ? AND version_number = ?",
    )
    .bind(&draft_id)
    .bind(version_num)
    .fetch_one(db)
    .await?)
}

#[tauri::command]
pub async fn rollback_ai_draft_to_version(
    confirm: bool,
    draft_id: String,
    version_id: String,
    state: State<'_, AppState>,
) -> AppResult<AIDraftVersion> {
    if !confirm {
        return Err(AppError::ConfirmRequired {
            action: "rollback_ai_draft_to_version".to_string(),
            credits: 0,
        });
    }
    let db = &state.db;

    let source = sqlx::query_as::<_, AIDraftVersion>(
        "SELECT * FROM ai_draft_versions WHERE id = ? AND draft_id = ?",
    )
    .bind(&version_id)
    .bind(&draft_id)
    .fetch_optional(db)
    .await?
    .ok_or_else(|| AppError::NotFound(format!("version {}", version_id)))?;

    let version_num = next_version_num(db, &draft_id).await?;
    let hash = compute_hash(&source.content_json);
    let rollback_note = format!("Rolled back to version {}", source.version_number);

    sqlx::query(
        "INSERT INTO ai_draft_versions
         (id, draft_id, version_number, source, content_json, validation_errors_json,
          content_hash, notes, created_by)
         VALUES (lower(hex(randomblob(8))), ?, ?, 'rollback', ?, ?, ?, ?, 'user')",
    )
    .bind(&draft_id)
    .bind(version_num)
    .bind(&source.content_json)
    .bind(&source.validation_errors_json)
    .bind(&hash)
    .bind(&rollback_note)
    .execute(db)
    .await?;

    sqlx::query(
        "UPDATE ai_draft_artifacts
         SET content_json = ?, validation_errors_json = ?, updated_at = datetime('now')
         WHERE id = ?",
    )
    .bind(&source.content_json)
    .bind(&source.validation_errors_json)
    .bind(&draft_id)
    .execute(db)
    .await?;

    let meta = format!(
        "{{\"source_version_id\":\"{}\",\"source_version_number\":{}}}",
        version_id, source.version_number
    );
    append_event(
        db,
        &draft_id,
        "rollback",
        None,
        None,
        Some(&rollback_note),
        &meta,
    )
    .await?;

    Ok(sqlx::query_as::<_, AIDraftVersion>(
        "SELECT * FROM ai_draft_versions WHERE draft_id = ? AND version_number = ?",
    )
    .bind(&draft_id)
    .bind(version_num)
    .fetch_one(db)
    .await?)
}

#[tauri::command]
pub async fn fork_ai_draft_artifact(
    confirm: bool,
    draft_id: String,
    title: Option<String>,
    state: State<'_, AppState>,
) -> AppResult<AIDraftArtifact> {
    if !confirm {
        return Err(AppError::ConfirmRequired {
            action: "fork_ai_draft_artifact".to_string(),
            credits: 0,
        });
    }
    let db = &state.db;

    let source =
        sqlx::query_as::<_, AIDraftArtifact>("SELECT * FROM ai_draft_artifacts WHERE id = ?")
            .bind(&draft_id)
            .fetch_optional(db)
            .await?
            .ok_or_else(|| AppError::NotFound(format!("draft {}", draft_id)))?;

    let new_title = title.unwrap_or_else(|| format!("Fork of {}", source.title));
    let new_id = new_id();
    let fork_note = format!("Forked from {}", draft_id);

    sqlx::query(
        "INSERT INTO ai_draft_artifacts
         (id, project_id, artifact_type, source_route, model, title, status,
          schema_version, content_json, validation_errors_json, notes)
         VALUES (?, ?, ?, ?, ?, ?, 'draft', ?, ?, ?, ?)",
    )
    .bind(&new_id)
    .bind(&source.project_id)
    .bind(&source.artifact_type)
    .bind(&source.source_route)
    .bind(&source.model)
    .bind(&new_title)
    .bind(&source.schema_version)
    .bind(&source.content_json)
    .bind(&source.validation_errors_json)
    .bind(&fork_note)
    .execute(db)
    .await?;

    let hash = compute_hash(&source.content_json);
    sqlx::query(
        "INSERT INTO ai_draft_versions
         (id, draft_id, version_number, source, content_json, validation_errors_json,
          content_hash, notes, created_by)
         VALUES (lower(hex(randomblob(8))), ?, 1, 'forked', ?, ?, ?, ?, 'user')",
    )
    .bind(&new_id)
    .bind(&source.content_json)
    .bind(&source.validation_errors_json)
    .bind(&hash)
    .bind(&fork_note)
    .execute(db)
    .await?;

    let forked_meta = format!("{{\"new_draft_id\":\"{}\"}}", new_id);
    let created_meta = format!("{{\"source_draft_id\":\"{}\"}}", draft_id);
    append_event(
        db,
        &draft_id,
        "forked",
        None,
        None,
        Some(&format!("Forked to {}", new_id)),
        &forked_meta,
    )
    .await?;
    append_event(
        db,
        &new_id,
        "created",
        None,
        Some("draft"),
        Some(&fork_note),
        &created_meta,
    )
    .await?;

    Ok(
        sqlx::query_as::<_, AIDraftArtifact>("SELECT * FROM ai_draft_artifacts WHERE id = ?")
            .bind(&new_id)
            .fetch_one(db)
            .await?,
    )
}

#[tauri::command]
pub async fn duplicate_ai_draft_artifact(
    confirm: bool,
    draft_id: String,
    state: State<'_, AppState>,
) -> AppResult<AIDraftArtifact> {
    if !confirm {
        return Err(AppError::ConfirmRequired {
            action: "duplicate_ai_draft_artifact".to_string(),
            credits: 0,
        });
    }
    let db = &state.db;

    let source =
        sqlx::query_as::<_, AIDraftArtifact>("SELECT * FROM ai_draft_artifacts WHERE id = ?")
            .bind(&draft_id)
            .fetch_optional(db)
            .await?
            .ok_or_else(|| AppError::NotFound(format!("draft {}", draft_id)))?;

    let new_title = format!("Copy of {}", source.title);
    let new_id = new_id();
    let dup_note = format!("Duplicated from {}", draft_id);

    sqlx::query(
        "INSERT INTO ai_draft_artifacts
         (id, project_id, artifact_type, source_route, model, title, status,
          schema_version, content_json, validation_errors_json, notes)
         VALUES (?, ?, ?, ?, ?, ?, 'draft', ?, ?, ?, ?)",
    )
    .bind(&new_id)
    .bind(&source.project_id)
    .bind(&source.artifact_type)
    .bind(&source.source_route)
    .bind(&source.model)
    .bind(&new_title)
    .bind(&source.schema_version)
    .bind(&source.content_json)
    .bind(&source.validation_errors_json)
    .bind(&dup_note)
    .execute(db)
    .await?;

    let hash = compute_hash(&source.content_json);
    sqlx::query(
        "INSERT INTO ai_draft_versions
         (id, draft_id, version_number, source, content_json, validation_errors_json,
          content_hash, notes, created_by)
         VALUES (lower(hex(randomblob(8))), ?, 1, 'forked', ?, ?, ?, ?, 'user')",
    )
    .bind(&new_id)
    .bind(&source.content_json)
    .bind(&source.validation_errors_json)
    .bind(&hash)
    .bind(&dup_note)
    .execute(db)
    .await?;

    let dup_meta = format!("{{\"new_draft_id\":\"{}\"}}", new_id);
    let created_meta = format!("{{\"source_draft_id\":\"{}\"}}", draft_id);
    append_event(
        db,
        &draft_id,
        "forked",
        None,
        None,
        Some(&format!("Duplicated to {}", new_id)),
        &dup_meta,
    )
    .await?;
    append_event(
        db,
        &new_id,
        "created",
        None,
        Some("draft"),
        Some(&dup_note),
        &created_meta,
    )
    .await?;

    Ok(
        sqlx::query_as::<_, AIDraftArtifact>("SELECT * FROM ai_draft_artifacts WHERE id = ?")
            .bind(&new_id)
            .fetch_one(db)
            .await?,
    )
}

#[tauri::command]
pub async fn add_ai_draft_review_note(
    confirm: bool,
    draft_id: String,
    note: String,
    state: State<'_, AppState>,
) -> AppResult<AIDraftReviewEvent> {
    if !confirm {
        return Err(AppError::ConfirmRequired {
            action: "add_ai_draft_review_note".to_string(),
            credits: 0,
        });
    }
    let db = &state.db;

    let exists =
        sqlx::query_scalar::<_, i64>("SELECT COUNT(*) FROM ai_draft_artifacts WHERE id = ?")
            .bind(&draft_id)
            .fetch_one(db)
            .await?;
    if exists == 0 {
        return Err(AppError::NotFound(format!("draft {}", draft_id)));
    }

    sqlx::query(
        "INSERT INTO ai_draft_review_events
         (id, draft_id, event_type, from_status, to_status, message, actor, metadata_json)
         VALUES (lower(hex(randomblob(8))), ?, 'note_added', NULL, NULL, ?, 'user', '{}')",
    )
    .bind(&draft_id)
    .bind(&note)
    .execute(db)
    .await?;

    Ok(sqlx::query_as::<_, AIDraftReviewEvent>(
        "SELECT * FROM ai_draft_review_events
         WHERE draft_id = ? AND event_type = 'note_added'
         ORDER BY created_at DESC LIMIT 1",
    )
    .bind(&draft_id)
    .fetch_one(db)
    .await?)
}

#[tauri::command]
pub async fn list_ai_draft_review_events(
    draft_id: String,
    state: State<'_, AppState>,
) -> AppResult<Vec<AIDraftReviewEvent>> {
    Ok(sqlx::query_as::<_, AIDraftReviewEvent>(
        "SELECT * FROM ai_draft_review_events WHERE draft_id = ? ORDER BY created_at ASC",
    )
    .bind(&draft_id)
    .fetch_all(&state.db)
    .await?)
}

#[tauri::command]
pub async fn diff_ai_draft_versions(
    draft_id: String,
    left_version_id: String,
    right_version_id: String,
    state: State<'_, AppState>,
) -> AppResult<DiffResult> {
    let db = &state.db;

    let left = sqlx::query_as::<_, AIDraftVersion>(
        "SELECT * FROM ai_draft_versions WHERE id = ? AND draft_id = ?",
    )
    .bind(&left_version_id)
    .bind(&draft_id)
    .fetch_optional(db)
    .await?
    .ok_or_else(|| AppError::NotFound(format!("left version {}", left_version_id)))?;

    let right = sqlx::query_as::<_, AIDraftVersion>(
        "SELECT * FROM ai_draft_versions WHERE id = ? AND draft_id = ?",
    )
    .bind(&right_version_id)
    .bind(&draft_id)
    .fetch_optional(db)
    .await?
    .ok_or_else(|| AppError::NotFound(format!("right version {}", right_version_id)))?;

    let lv = serde_json::from_str::<Value>(&left.content_json)
        .unwrap_or(Value::Object(Default::default()));
    let rv = serde_json::from_str::<Value>(&right.content_json)
        .unwrap_or(Value::Object(Default::default()));

    let mut rows: Vec<DiffRow> = Vec::new();
    diff_values("", &lv, &rv, &mut rows);

    let total = rows.len();
    let truncated = total >= 500;
    Ok(DiffResult {
        left_version_id,
        right_version_id,
        total_rows: total,
        truncated,
        rows,
    })
}

/// Read-only commit preview. Writes nothing to the database.
#[tauri::command]
pub async fn preview_ai_draft_commit(
    draft_id: String,
    state: State<'_, AppState>,
) -> AppResult<CommitPreview> {
    let db = &state.db;

    let draft =
        sqlx::query_as::<_, AIDraftArtifact>("SELECT * FROM ai_draft_artifacts WHERE id = ?")
            .bind(&draft_id)
            .fetch_optional(db)
            .await?
            .ok_or_else(|| AppError::NotFound(format!("draft {}", draft_id)))?;

    let mut blockers: Vec<String> = Vec::new();
    let mut can_commit = true;

    if draft.status != "approved" {
        can_commit = false;
        blockers.push(format!(
            "status must be 'approved' (current: '{}')",
            draft.status
        ));
    }

    let errors: Vec<String> =
        serde_json::from_str(&draft.validation_errors_json).unwrap_or_default();
    if !errors.is_empty() {
        can_commit = false;
        blockers.push(format!(
            "{} validation error(s) must be resolved",
            errors.len()
        ));
    }

    let content: Value =
        serde_json::from_str(&draft.content_json).unwrap_or(Value::Object(Default::default()));

    let (rows_that_would_be_created, target_tables) = match draft.artifact_type.as_str() {
        "scene_plan" => {
            let n = content["scenes"]
                .as_array()
                .map(|a| a.len() as i64)
                .unwrap_or(0);
            (n, vec!["scenes".to_string()])
        }
        "prompt_pack" => {
            let n = content["prompts"]
                .as_array()
                .map(|a| a.len() as i64)
                .unwrap_or(0);
            (n, vec!["prompt_events".to_string()])
        }
        "character_bible" => {
            let n = content["characters"]
                .as_array()
                .map(|a| a.len() as i64)
                .unwrap_or(0);
            (n, vec!["characters".to_string()])
        }
        "location_bible" => {
            let n = content["locations"]
                .as_array()
                .map(|a| a.len() as i64)
                .unwrap_or(0);
            (n, vec!["locations".to_string()])
        }
        "qa_suggestions" => {
            can_commit = false;
            blockers.push("qa_suggestions commit not yet implemented".to_string());
            (0, vec![])
        }
        other => {
            can_commit = false;
            blockers.push(format!("unknown artifact type: {}", other));
            (0, vec![])
        }
    };

    let summary = if can_commit {
        format!(
            "Ready to commit: {} row(s) → {:?}",
            rows_that_would_be_created, target_tables
        )
    } else {
        format!("Cannot commit: {} blocker(s)", blockers.len())
    };

    Ok(CommitPreview {
        artifact_type: draft.artifact_type,
        status: draft.status,
        can_commit,
        blockers,
        rows_that_would_be_created,
        target_tables,
        summary,
    })
}
