// commands::ai_commit_orchestrator — Phase L: Safe Commit Orchestrator.
//
// Turns AI draft commits into a transactional apply system:
//   plan → conflict-detect → pre-apply snapshot → transaction → undo record → audit export.
//
// SECURITY invariants:
//   - apply/revert require confirm=true.
//   - No Gemini API calls. No image generation. No Veo generation.
//   - No secrets stored. Token-shaped values redacted in audit export.
//   - Apply is fully transactional: failed apply rolls back completely.
//   - Revert never deletes draft/version/review history.
//   - Commit history is append-only: revert marks plan 'reverted', does not delete it.

use crate::error::{AppError, AppResult};
use crate::state::AppState;
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use tauri::State;
use uuid::Uuid;

// ---------- result types ----------

#[derive(Debug, Clone, Serialize, Deserialize, sqlx::FromRow)]
pub struct AICommitPlan {
    pub id: String,
    pub created_at: String,
    pub draft_id: String,
    pub project_id: String,
    pub artifact_type: String,
    pub status: String,
    pub dry_run_json: String,
    pub blockers_json: String,
    pub warnings_json: String,
    pub rows_planned: i64,
    pub rows_applied: i64,
    pub target_tables_json: String,
    pub snapshot_id: Option<String>,
    pub applied_at: Option<String>,
    pub reverted_at: Option<String>,
    pub actor: String,
    pub notes: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, sqlx::FromRow)]
pub struct AICommitOperation {
    pub id: String,
    pub commit_plan_id: String,
    pub op_index: i64,
    pub operation_type: String,
    pub target_table: String,
    pub target_id: Option<String>,
    pub before_json: String,
    pub after_json: String,
    pub status: String,
    pub message: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, sqlx::FromRow)]
pub struct AICommitSnapshot {
    pub id: String,
    pub created_at: String,
    pub commit_plan_id: String,
    pub project_id: String,
    pub snapshot_json: String,
    pub row_count: i64,
    pub target_tables_json: String,
    pub actor: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, sqlx::FromRow)]
pub struct AICommitUndoRecord {
    pub id: String,
    pub created_at: String,
    pub commit_plan_id: String,
    pub project_id: String,
    pub undo_json: String,
    pub reverted_at: Option<String>,
    pub reverted_by: Option<String>,
    pub status: String,
    pub notes: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CommitConflict {
    pub severity: String, // blocker | warning | info
    pub area: String,
    pub message: String,
    pub path: String,
    pub suggested_fix: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CommitConflictResult {
    pub draft_id: String,
    pub artifact_type: String,
    pub conflicts: Vec<CommitConflict>,
    pub has_blockers: bool,
    pub has_warnings: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AICommitPlanResult {
    pub plan: AICommitPlan,
    pub operations: Vec<AICommitOperation>,
    pub conflicts: Vec<CommitConflict>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AICommitApplyResult {
    pub plan_id: String,
    pub status: String,
    pub rows_applied: i64,
    pub snapshot_id: String,
    pub message: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AICommitRevertResult {
    pub plan_id: String,
    pub status: String,
    pub rows_reverted: i64,
    pub message: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AICommitAuditPack {
    pub plan_id: String,
    pub exported_at: String,
    pub plan: AICommitPlan,
    pub operations: Vec<AICommitOperation>,
    pub snapshot: Option<AICommitSnapshot>,
    pub undo_record: Option<AICommitUndoRecord>,
    pub redacted: bool,
}

// ---------- internal helpers ----------

fn new_id() -> String {
    Uuid::new_v4().simple().to_string()[..16].to_string()
}

fn redact_str(s: &str) -> String {
    if s.contains("AIza")
        || s.contains("ya29.")
        || s.contains("access_token")
        || s.contains("refresh_token")
    {
        "[REDACTED]".to_string()
    } else {
        s.to_string()
    }
}

fn redact_value(v: Value) -> Value {
    match v {
        Value::String(s) => Value::String(redact_str(&s)),
        Value::Object(map) => Value::Object(
            map.into_iter()
                .map(|(k, val)| (k, redact_value(val)))
                .collect(),
        ),
        Value::Array(arr) => Value::Array(arr.into_iter().map(redact_value).collect()),
        other => other,
    }
}

fn redact_json_string(s: &str) -> String {
    match serde_json::from_str::<Value>(s) {
        Ok(v) => serde_json::to_string(&redact_value(v)).unwrap_or_else(|_| s.to_string()),
        Err(_) => redact_str(s),
    }
}

/// Detect conflicts for a draft artifact. Returns a list of conflicts (blockers + warnings).
async fn detect_conflicts(
    db: &sqlx::SqlitePool,
    project_id: &str,
    artifact_type: &str,
    content: &Value,
) -> AppResult<Vec<CommitConflict>> {
    let mut conflicts: Vec<CommitConflict> = Vec::new();

    match artifact_type {
        "scene_plan" => {
            let scenes_opt = content.pointer("/scenes").and_then(Value::as_array);
            if scenes_opt.is_none() {
                conflicts.push(CommitConflict {
                    severity: "blocker".into(),
                    area: "scene_plan".into(),
                    message: "scenes array is missing from content".into(),
                    path: "/scenes".into(),
                    suggested_fix: "Regenerate the draft to include a scenes array".into(),
                });
                return Ok(conflicts);
            }
            match scenes_opt {
                Some(s) if s.is_empty() => {
                    conflicts.push(CommitConflict {
                        severity: "blocker".into(),
                        area: "scene_plan".into(),
                        message: "scenes array is empty".into(),
                        path: "/scenes".into(),
                        suggested_fix: "Add at least one scene to the draft".into(),
                    });
                    return Ok(conflicts);
                }
                Some(scenes) => {
                    if scenes.len() > 12 {
                        conflicts.push(CommitConflict {
                            severity: "warning".into(),
                            area: "scene_plan".into(),
                            message: format!(
                                "{} scenes is high for one draft; consider splitting",
                                scenes.len()
                            ),
                            path: "/scenes".into(),
                            suggested_fix: "Split into multiple scene plan drafts".into(),
                        });
                    }
                    // Check for duplicate titles in project
                    let existing_titles: Vec<String> =
                        sqlx::query_scalar("SELECT LOWER(title) FROM scenes WHERE project_id = ? AND title IS NOT NULL")
                            .bind(project_id)
                            .fetch_all(db)
                            .await
                            .unwrap_or_default();
                    for (i, scene) in scenes.iter().enumerate() {
                        let title = scene
                            .pointer("/title")
                            .and_then(Value::as_str)
                            .unwrap_or("");
                        if existing_titles.contains(&title.to_lowercase()) {
                            conflicts.push(CommitConflict {
                                severity: "blocker".into(),
                                area: "scene_plan".into(),
                                message: format!(
                                    "Scene title '{title}' already exists in this project"
                                ),
                                path: format!("/scenes/{i}/title"),
                                suggested_fix: "Rename the scene or remove the duplicate".into(),
                            });
                        }
                    }
                }
                _ => {}
            }
        }

        "prompt_pack" => {
            let prompts = content.pointer("/prompts").and_then(Value::as_array);
            match prompts {
                None => {
                    conflicts.push(CommitConflict {
                        severity: "blocker".into(),
                        area: "prompt_pack".into(),
                        message: "prompts array is missing".into(),
                        path: "/prompts".into(),
                        suggested_fix: "Regenerate the draft to include a prompts array".into(),
                    });
                }
                Some(p) if p.is_empty() => {
                    conflicts.push(CommitConflict {
                        severity: "blocker".into(),
                        area: "prompt_pack".into(),
                        message: "prompts array is empty".into(),
                        path: "/prompts".into(),
                        suggested_fix: "Add at least one prompt to the draft".into(),
                    });
                }
                Some(prompts) => {
                    for (i, p) in prompts.iter().enumerate() {
                        let body = p.pointer("/prompt").and_then(Value::as_str).unwrap_or("");
                        if body.is_empty() {
                            conflicts.push(CommitConflict {
                                severity: "blocker".into(),
                                area: "prompt_pack".into(),
                                message: format!("Prompt at index {i} has empty body"),
                                path: format!("/prompts/{i}/prompt"),
                                suggested_fix: "Fill in the prompt body or remove the entry".into(),
                            });
                        }
                        let route = p.pointer("/route").and_then(Value::as_str).unwrap_or("");
                        if route == "image_future" || route == "video_future" {
                            conflicts.push(CommitConflict {
                                severity: "warning".into(),
                                area: "prompt_pack".into(),
                                message: format!("Prompt {i} uses route '{route}' which is not yet implemented"),
                                path: format!("/prompts/{i}/route"),
                                suggested_fix: "Change route to 'veo' or 'manual'; image/Veo generation is not available yet".into(),
                            });
                        }
                    }
                }
            }
        }

        "character_bible" => {
            let chars = content.pointer("/characters").and_then(Value::as_array);
            match chars {
                None => {
                    conflicts.push(CommitConflict {
                        severity: "blocker".into(),
                        area: "character_bible".into(),
                        message: "characters array is missing".into(),
                        path: "/characters".into(),
                        suggested_fix: "Regenerate the draft to include a characters array".into(),
                    });
                }
                Some(c) if c.is_empty() => {
                    conflicts.push(CommitConflict {
                        severity: "blocker".into(),
                        area: "character_bible".into(),
                        message: "characters array is empty".into(),
                        path: "/characters".into(),
                        suggested_fix: "Add at least one character".into(),
                    });
                }
                Some(chars) => {
                    let existing_names: Vec<String> = sqlx::query_scalar(
                        "SELECT LOWER(name) FROM characters WHERE project_id = ?",
                    )
                    .bind(project_id)
                    .fetch_all(db)
                    .await
                    .unwrap_or_default();
                    for (i, ch) in chars.iter().enumerate() {
                        let name = ch.pointer("/name").and_then(Value::as_str).unwrap_or("");
                        if existing_names.contains(&name.to_lowercase()) {
                            conflicts.push(CommitConflict {
                                severity: "warning".into(),
                                area: "character_bible".into(),
                                message: format!(
                                    "Character '{name}' already exists; will update safe fields"
                                ),
                                path: format!("/characters/{i}/name"),
                                suggested_fix: "Review the update operation in the commit plan"
                                    .into(),
                            });
                        }
                        let visual = ch
                            .pointer("/visual_notes")
                            .and_then(Value::as_str)
                            .unwrap_or("");
                        if visual.is_empty() {
                            conflicts.push(CommitConflict {
                                severity: "warning".into(),
                                area: "character_bible".into(),
                                message: format!("Character '{name}' has no visual_notes"),
                                path: format!("/characters/{i}/visual_notes"),
                                suggested_fix: "Add visual notes for consistent shot generation"
                                    .into(),
                            });
                        }
                    }
                }
            }
        }

        "location_bible" => {
            let locs = content.pointer("/locations").and_then(Value::as_array);
            match locs {
                None => {
                    conflicts.push(CommitConflict {
                        severity: "blocker".into(),
                        area: "location_bible".into(),
                        message: "locations array is missing".into(),
                        path: "/locations".into(),
                        suggested_fix: "Regenerate the draft to include a locations array".into(),
                    });
                }
                Some(l) if l.is_empty() => {
                    conflicts.push(CommitConflict {
                        severity: "blocker".into(),
                        area: "location_bible".into(),
                        message: "locations array is empty".into(),
                        path: "/locations".into(),
                        suggested_fix: "Add at least one location".into(),
                    });
                }
                Some(locs) => {
                    let existing_names: Vec<String> = sqlx::query_scalar(
                        "SELECT LOWER(name) FROM locations WHERE project_id = ?",
                    )
                    .bind(project_id)
                    .fetch_all(db)
                    .await
                    .unwrap_or_default();
                    for (i, loc) in locs.iter().enumerate() {
                        let name = loc.pointer("/name").and_then(Value::as_str).unwrap_or("");
                        if existing_names.contains(&name.to_lowercase()) {
                            conflicts.push(CommitConflict {
                                severity: "warning".into(),
                                area: "location_bible".into(),
                                message: format!(
                                    "Location '{name}' already exists; will update safe fields"
                                ),
                                path: format!("/locations/{i}/name"),
                                suggested_fix: "Review the update operation in the commit plan"
                                    .into(),
                            });
                        }
                        let lighting = loc
                            .pointer("/lighting")
                            .and_then(Value::as_str)
                            .unwrap_or("");
                        if lighting.is_empty() {
                            conflicts.push(CommitConflict {
                                severity: "warning".into(),
                                area: "location_bible".into(),
                                message: format!("Location '{name}' has no lighting notes"),
                                path: format!("/locations/{i}/lighting"),
                                suggested_fix: "Add lighting information for consistent shot generation".into(),
                            });
                        }
                    }
                }
            }
        }

        "qa_suggestions" => {
            conflicts.push(CommitConflict {
                severity: "blocker".into(),
                area: "qa_suggestions".into(),
                message: "qa_suggestions requires manual review; commit not implemented".into(),
                path: "/".into(),
                suggested_fix: "Apply QA suggestions manually or use QA Autofix".into(),
            });
        }

        other => {
            conflicts.push(CommitConflict {
                severity: "blocker".into(),
                area: "artifact_type".into(),
                message: format!("Unsupported artifact_type '{other}'"),
                path: "/artifact_type".into(),
                suggested_fix: "Use a supported artifact type".into(),
            });
        }
    }

    Ok(conflicts)
}

/// Build planned operations for a draft artifact. Returns (op_type, table, target_id, before_json, after_json, message).
async fn build_operations(
    db: &sqlx::SqlitePool,
    project_id: &str,
    artifact_type: &str,
    content: &Value,
) -> AppResult<Vec<(String, String, Option<String>, String, String, String)>> {
    let mut ops: Vec<(String, String, Option<String>, String, String, String)> = Vec::new();

    match artifact_type {
        "scene_plan" => {
            let scenes = content
                .pointer("/scenes")
                .and_then(Value::as_array)
                .ok_or_else(|| AppError::Invalid("scenes array missing".into()))?;
            let base_n: i64 =
                sqlx::query_scalar("SELECT COALESCE(MAX(n),0) FROM scenes WHERE project_id=?")
                    .bind(project_id)
                    .fetch_one(db)
                    .await
                    .unwrap_or(0);
            let existing_titles: Vec<String> =
                sqlx::query_scalar("SELECT LOWER(title) FROM scenes WHERE project_id = ?")
                    .bind(project_id)
                    .fetch_all(db)
                    .await
                    .unwrap_or_default();
            for (i, scene) in scenes.iter().enumerate() {
                let title = scene
                    .pointer("/title")
                    .and_then(Value::as_str)
                    .unwrap_or("Untitled Scene");
                let is_dup = existing_titles.contains(&title.to_lowercase());
                let scene_id = new_id();
                let n = base_n + i as i64 + 1;
                let after = json!({
                    "id": scene_id, "project_id": project_id, "n": n, "title": title,
                    "dur": 0.0, "purpose": scene.pointer("/purpose").and_then(Value::as_str).unwrap_or(""),
                    "beat": scene.pointer("/beat").and_then(Value::as_str).unwrap_or(""),
                    "status": "draft",
                    "notes": scene.pointer("/visual_style").and_then(Value::as_str).unwrap_or(""),
                    "ord": n
                });
                if is_dup {
                    ops.push((
                        "conflict".into(),
                        "scenes".into(),
                        Some(scene_id),
                        "{}".into(),
                        after.to_string(),
                        format!("Skipped: scene title '{title}' already exists"),
                    ));
                } else {
                    ops.push((
                        "insert".into(),
                        "scenes".into(),
                        Some(scene_id),
                        "{}".into(),
                        after.to_string(),
                        format!("Insert scene '{title}'"),
                    ));
                }
            }
        }

        "character_bible" => {
            let chars = content
                .pointer("/characters")
                .and_then(Value::as_array)
                .ok_or_else(|| AppError::Invalid("characters array missing".into()))?;
            for (i, ch) in chars.iter().enumerate() {
                let name = ch
                    .pointer("/name")
                    .and_then(Value::as_str)
                    .unwrap_or("Unknown");
                let existing: Option<(String, String, Option<String>, Option<String>)> =
                    sqlx::query_as("SELECT id, name, role, arc FROM characters WHERE project_id=? AND LOWER(name)=LOWER(?)")
                        .bind(project_id)
                        .bind(name)
                        .fetch_optional(db)
                        .await?;
                let role = ch.pointer("/role").and_then(Value::as_str);
                let arc = ch.pointer("/traits").and_then(Value::as_array).map(|a| {
                    a.iter()
                        .filter_map(Value::as_str)
                        .collect::<Vec<_>>()
                        .join(", ")
                });
                let ref_prompt = ch
                    .pointer("/visual_notes")
                    .and_then(Value::as_str)
                    .map(|v| {
                        let voice = ch
                            .pointer("/voice_notes")
                            .and_then(Value::as_str)
                            .unwrap_or("");
                        if voice.is_empty() {
                            v.to_string()
                        } else {
                            format!("{v} | {voice}")
                        }
                    });
                if let Some((existing_id, existing_name, existing_role, existing_arc)) = existing {
                    let before = json!({
                        "id": existing_id, "name": existing_name, "role": existing_role, "arc": existing_arc
                    });
                    let after = json!({
                        "id": existing_id, "project_id": project_id, "name": name,
                        "role": role, "arc": arc, "ref_prompt": ref_prompt
                    });
                    ops.push((
                        "update".into(),
                        "characters".into(),
                        Some(existing_id),
                        before.to_string(),
                        after.to_string(),
                        format!("Update character '{name}' (safe fields)"),
                    ));
                    let _ = i;
                } else {
                    let char_id = new_id();
                    let after = json!({
                        "id": char_id, "project_id": project_id, "name": name,
                        "role": role, "arc": arc, "ref_prompt": ref_prompt
                    });
                    ops.push((
                        "insert".into(),
                        "characters".into(),
                        Some(char_id),
                        "{}".into(),
                        after.to_string(),
                        format!("Insert character '{name}'"),
                    ));
                }
            }
        }

        "location_bible" => {
            let locs = content
                .pointer("/locations")
                .and_then(Value::as_array)
                .ok_or_else(|| AppError::Invalid("locations array missing".into()))?;
            for loc in locs.iter() {
                let name = loc
                    .pointer("/name")
                    .and_then(Value::as_str)
                    .unwrap_or("Unknown Location");
                let existing: Option<(String, String, Option<String>)> =
                    sqlx::query_as("SELECT id, name, lighting FROM locations WHERE project_id=? AND LOWER(name)=LOWER(?)")
                        .bind(project_id)
                        .bind(name)
                        .fetch_optional(db)
                        .await?;
                let lighting = loc.pointer("/lighting").and_then(Value::as_str);
                let ambience = loc.pointer("/mood").and_then(Value::as_str);
                let rules = loc.pointer("/visual_notes").and_then(Value::as_str);
                if let Some((existing_id, existing_name, existing_lighting)) = existing {
                    let before = json!({"id": existing_id, "name": existing_name, "lighting": existing_lighting});
                    let after = json!({
                        "id": existing_id, "project_id": project_id, "name": name,
                        "lighting": lighting, "ambience": ambience, "rules": rules
                    });
                    ops.push((
                        "update".into(),
                        "locations".into(),
                        Some(existing_id),
                        before.to_string(),
                        after.to_string(),
                        format!("Update location '{name}' (safe fields)"),
                    ));
                } else {
                    let loc_id = new_id();
                    let after = json!({
                        "id": loc_id, "project_id": project_id, "name": name,
                        "lighting": lighting, "ambience": ambience, "rules": rules
                    });
                    ops.push((
                        "insert".into(),
                        "locations".into(),
                        Some(loc_id),
                        "{}".into(),
                        after.to_string(),
                        format!("Insert location '{name}'"),
                    ));
                }
            }
        }

        "prompt_pack" => {
            let prompts = content
                .pointer("/prompts")
                .and_then(Value::as_array)
                .ok_or_else(|| AppError::Invalid("prompts array missing".into()))?;
            for (i, p) in prompts.iter().enumerate() {
                let body = p.pointer("/prompt").and_then(Value::as_str).unwrap_or("");
                if body.is_empty() {
                    let after = json!({"index": i, "body": ""});
                    ops.push((
                        "skip".into(),
                        "prompts".into(),
                        None,
                        "{}".into(),
                        after.to_string(),
                        format!("Skipped prompt at index {i}: empty body"),
                    ));
                    continue;
                }
                let negative = p.pointer("/negative_prompt").and_then(Value::as_str);
                let prompt_id = new_id();
                let after = json!({
                    "id": prompt_id, "project_id": project_id, "shot_id": null,
                    "kind": "planner", "body": body, "negative": negative
                });
                ops.push((
                    "insert".into(),
                    "prompts".into(),
                    Some(prompt_id),
                    "{}".into(),
                    after.to_string(),
                    format!("Insert prompt {i}"),
                ));
            }
        }

        _ => {
            ops.push((
                "conflict".into(),
                "".into(),
                None,
                "{}".into(),
                "{}".into(),
                "Unsupported artifact type".into(),
            ));
        }
    }

    Ok(ops)
}

// ---------- commands ----------

#[tauri::command]
pub async fn plan_ai_draft_commit(
    state: State<'_, AppState>,
    draft_id: String,
) -> AppResult<AICommitPlanResult> {
    let db = &state.db;

    // Load draft
    let draft = sqlx::query_as::<_, (String, String, String, String, String)>(
        "SELECT id, project_id, artifact_type, status, content_json FROM ai_draft_artifacts WHERE id = ?",
    )
    .bind(&draft_id)
    .fetch_optional(db)
    .await?
    .ok_or_else(|| AppError::NotFound(format!("draft {draft_id} not found")))?;

    let (id, project_id, artifact_type, status, content_json) = draft;
    let content: Value =
        serde_json::from_str(&content_json).unwrap_or(Value::Object(Default::default()));

    // Detect conflicts
    let mut conflicts = detect_conflicts(db, &project_id, &artifact_type, &content).await?;

    // Extra blockers based on draft state
    if status != "approved" {
        conflicts.push(CommitConflict {
            severity: "blocker".into(),
            area: "draft_status".into(),
            message: format!("Draft status is '{status}'; must be 'approved' before commit"),
            path: "/status".into(),
            suggested_fix: "Approve the draft first".into(),
        });
    }

    let validation_errors: String = sqlx::query_scalar::<_, String>(
        "SELECT validation_errors_json FROM ai_draft_artifacts WHERE id = ?",
    )
    .bind(&id)
    .fetch_optional(db)
    .await?
    .unwrap_or_else(|| "[]".to_string());
    let v_errors: Vec<Value> = serde_json::from_str(&validation_errors).unwrap_or_default();
    if !v_errors.is_empty() {
        conflicts.push(CommitConflict {
            severity: "blocker".into(),
            area: "validation".into(),
            message: format!("{} validation error(s) present", v_errors.len()),
            path: "/validation_errors_json".into(),
            suggested_fix: "Fix schema validation errors before committing".into(),
        });
    }

    let has_blockers = conflicts.iter().any(|c| c.severity == "blocker");
    let _has_warnings = conflicts.iter().any(|c| c.severity == "warning");

    // Build operations (even with blockers, for display purposes)
    let raw_ops = if artifact_type != "qa_suggestions" && artifact_type != "unknown" {
        build_operations(db, &project_id, &artifact_type, &content)
            .await
            .unwrap_or_default()
    } else {
        vec![]
    };

    let blockers_json = serde_json::to_string(
        &conflicts
            .iter()
            .filter(|c| c.severity == "blocker")
            .collect::<Vec<_>>(),
    )
    .unwrap_or_else(|_| "[]".to_string());
    let warnings_json = serde_json::to_string(
        &conflicts
            .iter()
            .filter(|c| c.severity == "warning")
            .collect::<Vec<_>>(),
    )
    .unwrap_or_else(|_| "[]".to_string());

    let target_tables: Vec<String> = {
        let mut t: Vec<String> = raw_ops
            .iter()
            .filter(|(op, _, _, _, _, _)| op != "skip")
            .map(|(_, table, _, _, _, _)| table.clone())
            .collect::<std::collections::HashSet<_>>()
            .into_iter()
            .collect();
        t.sort();
        t
    };
    let target_tables_json =
        serde_json::to_string(&target_tables).unwrap_or_else(|_| "[]".to_string());
    let rows_planned = raw_ops
        .iter()
        .filter(|(op, _, _, _, _, _)| op == "insert" || op == "update")
        .count() as i64;

    let dry_run: Vec<Value> = raw_ops
        .iter()
        .map(|(op, table, tid, _, after, msg)| {
            json!({
                "op": op, "table": table, "target_id": tid, "after": after, "message": msg
            })
        })
        .collect();
    let dry_run_json = serde_json::to_string(&dry_run).unwrap_or_else(|_| "[]".to_string());

    // Store plan
    let plan_id = new_id();
    sqlx::query(
        "INSERT INTO ai_commit_plans
         (id, draft_id, project_id, artifact_type, status, dry_run_json, blockers_json,
          warnings_json, rows_planned, rows_applied, target_tables_json, actor)
         VALUES (?, ?, ?, ?, 'planned', ?, ?, ?, ?, 0, ?, 'user')",
    )
    .bind(&plan_id)
    .bind(&id)
    .bind(&project_id)
    .bind(&artifact_type)
    .bind(&dry_run_json)
    .bind(&blockers_json)
    .bind(&warnings_json)
    .bind(rows_planned)
    .bind(&target_tables_json)
    .execute(db)
    .await?;

    // Store operations
    let mut stored_ops: Vec<AICommitOperation> = Vec::new();
    for (idx, (op_type, table, target_id, before_json, after_json, message)) in
        raw_ops.iter().enumerate()
    {
        let op_id = new_id();
        let op_status = if op_type == "conflict" || op_type == "skip" {
            "skipped"
        } else {
            "pending"
        };
        sqlx::query(
            "INSERT INTO ai_commit_operations
             (id, commit_plan_id, op_index, operation_type, target_table, target_id,
              before_json, after_json, status, message)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
        )
        .bind(&op_id)
        .bind(&plan_id)
        .bind(idx as i64)
        .bind(op_type)
        .bind(table)
        .bind(target_id.as_deref())
        .bind(before_json)
        .bind(after_json)
        .bind(op_status)
        .bind(message)
        .execute(db)
        .await?;

        stored_ops.push(AICommitOperation {
            id: op_id,
            commit_plan_id: plan_id.clone(),
            op_index: idx as i64,
            operation_type: op_type.clone(),
            target_table: table.clone(),
            target_id: target_id.clone(),
            before_json: before_json.clone(),
            after_json: after_json.clone(),
            status: op_status.to_string(),
            message: Some(message.clone()),
        });
    }

    let plan = sqlx::query_as::<_, AICommitPlan>("SELECT * FROM ai_commit_plans WHERE id = ?")
        .bind(&plan_id)
        .fetch_one(db)
        .await?;

    // Append review event
    sqlx::query(
        "INSERT INTO ai_draft_review_events
         (id, draft_id, event_type, from_status, to_status, message, actor, metadata_json)
         VALUES (lower(hex(randomblob(8))), ?, 'status_changed', ?, ?, ?, 'system', ?)",
    )
    .bind(&id)
    .bind(&status)
    .bind(&status)
    .bind(format!(
        "Commit plan {plan_id} created ({} rows planned, {} blockers)",
        rows_planned,
        if has_blockers { "has" } else { "no" }
    ))
    .bind(json!({"plan_id": plan_id, "has_blockers": has_blockers}).to_string())
    .execute(db)
    .await?;

    Ok(AICommitPlanResult {
        plan,
        operations: stored_ops,
        conflicts,
    })
}

#[tauri::command]
pub async fn get_ai_commit_plan(
    state: State<'_, AppState>,
    id: String,
) -> AppResult<AICommitPlanResult> {
    let db = &state.db;
    let plan = sqlx::query_as::<_, AICommitPlan>("SELECT * FROM ai_commit_plans WHERE id = ?")
        .bind(&id)
        .fetch_optional(db)
        .await?
        .ok_or_else(|| AppError::NotFound(format!("commit plan {id} not found")))?;
    let operations = sqlx::query_as::<_, AICommitOperation>(
        "SELECT * FROM ai_commit_operations WHERE commit_plan_id = ? ORDER BY op_index",
    )
    .bind(&id)
    .fetch_all(db)
    .await?;
    let conflicts: Vec<CommitConflict> =
        serde_json::from_str(&plan.blockers_json).unwrap_or_default();
    Ok(AICommitPlanResult {
        plan,
        operations,
        conflicts,
    })
}

#[tauri::command]
pub async fn list_ai_commit_plans(
    state: State<'_, AppState>,
    project_id: String,
) -> AppResult<Vec<AICommitPlan>> {
    let plans = sqlx::query_as::<_, AICommitPlan>(
        "SELECT * FROM ai_commit_plans WHERE project_id = ? ORDER BY created_at DESC",
    )
    .bind(&project_id)
    .fetch_all(&state.db)
    .await?;
    Ok(plans)
}

#[tauri::command]
pub async fn apply_ai_commit_plan(
    state: State<'_, AppState>,
    confirm: bool,
    plan_id: String,
) -> AppResult<AICommitApplyResult> {
    if !confirm {
        return Err(AppError::ConfirmRequired {
            action: "apply_ai_commit_plan".into(),
            credits: 0,
        });
    }
    let db = &state.db;

    // Load plan
    let plan = sqlx::query_as::<_, AICommitPlan>("SELECT * FROM ai_commit_plans WHERE id = ?")
        .bind(&plan_id)
        .fetch_optional(db)
        .await?
        .ok_or_else(|| AppError::NotFound(format!("plan {plan_id} not found")))?;

    if plan.status != "planned" {
        return Err(AppError::Invalid(format!(
            "Plan status is '{}'; only 'planned' plans can be applied",
            plan.status
        )));
    }

    // Check draft status
    let draft = sqlx::query_as::<_, (String, String, String, String)>(
        "SELECT id, project_id, status, validation_errors_json FROM ai_draft_artifacts WHERE id = ?",
    )
    .bind(&plan.draft_id)
    .fetch_optional(db)
    .await?
    .ok_or_else(|| AppError::NotFound(format!("draft {} not found", plan.draft_id)))?;
    let (draft_id, project_id, draft_status, validation_errors_json) = draft;

    if draft_status != "approved" {
        return Err(AppError::Invalid(format!(
            "Draft status is '{draft_status}'; must be 'approved'"
        )));
    }
    let v_errors: Vec<Value> = serde_json::from_str(&validation_errors_json).unwrap_or_default();
    if !v_errors.is_empty() {
        return Err(AppError::Invalid(format!(
            "{} validation error(s) present; fix before apply",
            v_errors.len()
        )));
    }

    // Check no hard blockers
    let blockers: Vec<Value> = serde_json::from_str(&plan.blockers_json).unwrap_or_default();
    if !blockers.is_empty() {
        return Err(AppError::Invalid(format!(
            "Plan has {} blocker(s); resolve before apply",
            blockers.len()
        )));
    }

    // Load operations
    let ops = sqlx::query_as::<_, AICommitOperation>(
        "SELECT * FROM ai_commit_operations WHERE commit_plan_id = ? ORDER BY op_index",
    )
    .bind(&plan_id)
    .fetch_all(db)
    .await?;

    // Take pre-apply snapshot
    let snapshot_id = new_id();
    let target_tables: Vec<String> =
        serde_json::from_str(&plan.target_tables_json).unwrap_or_default();
    let mut snapshot_data = serde_json::Map::new();
    let mut total_snapshot_rows: i64 = 0;
    for table in &target_tables {
        let allowed = matches!(
            table.as_str(),
            "scenes" | "characters" | "locations" | "prompts"
        );
        if allowed {
            let count: i64 = sqlx::query_scalar(&format!(
                "SELECT COUNT(*) FROM {table} WHERE project_id = ?"
            ))
            .bind(&project_id)
            .fetch_one(db)
            .await
            .unwrap_or(0);
            snapshot_data.insert(table.clone(), json!({"count": count}));
            total_snapshot_rows += count;
        }
    }

    // Build undo manifest from insert operations (collect IDs to delete)
    let mut undo_inserts: Vec<Value> = Vec::new();
    let mut undo_updates: Vec<Value> = Vec::new();
    for op in &ops {
        if op.operation_type == "insert" && op.target_id.is_some() {
            undo_inserts.push(json!({
                "table": op.target_table,
                "id": op.target_id
            }));
        } else if op.operation_type == "update" && op.target_id.is_some() {
            let before: Value = serde_json::from_str(&op.before_json).unwrap_or(json!({}));
            undo_updates.push(json!({
                "table": op.target_table,
                "id": op.target_id,
                "before": before
            }));
        }
    }
    let undo_json = json!({"inserts": undo_inserts, "updates": undo_updates}).to_string();
    let now = chrono::Utc::now()
        .format("%Y-%m-%dT%H:%M:%S%.3fZ")
        .to_string();

    // Begin transaction
    let mut tx = db.begin().await?;

    // Store snapshot inside transaction
    sqlx::query(
        "INSERT INTO ai_commit_snapshots
         (id, commit_plan_id, project_id, snapshot_json, row_count, target_tables_json, actor)
         VALUES (?, ?, ?, ?, ?, ?, 'system')",
    )
    .bind(&snapshot_id)
    .bind(&plan_id)
    .bind(&project_id)
    .bind(serde_json::to_string(&snapshot_data).unwrap_or_else(|_| "{}".to_string()))
    .bind(total_snapshot_rows)
    .bind(&plan.target_tables_json)
    .execute(&mut *tx)
    .await?;

    // Store undo record inside transaction
    let undo_id = new_id();
    sqlx::query(
        "INSERT INTO ai_commit_undo_records
         (id, commit_plan_id, project_id, undo_json, status)
         VALUES (?, ?, ?, ?, 'available')",
    )
    .bind(&undo_id)
    .bind(&plan_id)
    .bind(&project_id)
    .bind(&undo_json)
    .execute(&mut *tx)
    .await?;

    // Apply operations
    let mut rows_applied: i64 = 0;
    for op in &ops {
        match op.operation_type.as_str() {
            "insert" => {
                let after: Value = serde_json::from_str(&op.after_json).unwrap_or(json!({}));
                apply_insert(&mut tx, &op.target_table, &after, &project_id).await?;
                sqlx::query("UPDATE ai_commit_operations SET status='applied' WHERE id=?")
                    .bind(&op.id)
                    .execute(&mut *tx)
                    .await?;
                rows_applied += 1;
            }
            "update" => {
                let after: Value = serde_json::from_str(&op.after_json).unwrap_or(json!({}));
                if let Some(tid) = &op.target_id {
                    apply_update(&mut tx, &op.target_table, tid, &after).await?;
                    sqlx::query("UPDATE ai_commit_operations SET status='applied' WHERE id=?")
                        .bind(&op.id)
                        .execute(&mut *tx)
                        .await?;
                    rows_applied += 1;
                }
            }
            _ => {
                // skip / conflict — already marked skipped at plan time
                sqlx::query("UPDATE ai_commit_operations SET status='skipped' WHERE id=?")
                    .bind(&op.id)
                    .execute(&mut *tx)
                    .await?;
            }
        }
    }

    // Update draft status → committed
    sqlx::query(
        "UPDATE ai_draft_artifacts SET status='committed', committed_at=?, committed_by='user', updated_at=? WHERE id=?",
    )
    .bind(&now)
    .bind(&now)
    .bind(&draft_id)
    .execute(&mut *tx)
    .await?;

    // Append review event
    sqlx::query(
        "INSERT INTO ai_draft_review_events
         (id, draft_id, event_type, from_status, to_status, message, actor, metadata_json)
         VALUES (lower(hex(randomblob(8))), ?, 'committed', 'approved', 'committed', ?, 'user', ?)",
    )
    .bind(&draft_id)
    .bind(format!(
        "{rows_applied} row(s) committed via plan {plan_id}"
    ))
    .bind(json!({"plan_id": plan_id, "rows_applied": rows_applied}).to_string())
    .execute(&mut *tx)
    .await?;

    // Update plan
    sqlx::query(
        "UPDATE ai_commit_plans SET status='applied', applied_at=?, rows_applied=?, snapshot_id=? WHERE id=?",
    )
    .bind(&now)
    .bind(rows_applied)
    .bind(&snapshot_id)
    .bind(&plan_id)
    .execute(&mut *tx)
    .await?;

    tx.commit().await?;

    Ok(AICommitApplyResult {
        plan_id,
        status: "applied".into(),
        rows_applied,
        snapshot_id,
        message: format!("{rows_applied} row(s) applied successfully"),
    })
}

pub(crate) async fn apply_insert(
    tx: &mut sqlx::Transaction<'_, sqlx::Sqlite>,
    table: &str,
    after: &Value,
    project_id: &str,
) -> AppResult<()> {
    let id = after.pointer("/id").and_then(Value::as_str).unwrap_or("");
    match table {
        "scenes" => {
            sqlx::query(
                "INSERT OR IGNORE INTO scenes (id,project_id,n,title,dur,purpose,beat,status,notes,ord) VALUES (?,?,?,?,?,?,?,?,?,?)",
            )
            .bind(id).bind(project_id)
            .bind(after.pointer("/n").and_then(Value::as_i64).unwrap_or(0))
            .bind(after.pointer("/title").and_then(Value::as_str).unwrap_or(""))
            .bind(after.pointer("/dur").and_then(Value::as_f64).unwrap_or(0.0))
            .bind(after.pointer("/purpose").and_then(Value::as_str))
            .bind(after.pointer("/beat").and_then(Value::as_str))
            .bind(after.pointer("/status").and_then(Value::as_str).unwrap_or("draft"))
            .bind(after.pointer("/notes").and_then(Value::as_str))
            .bind(after.pointer("/ord").and_then(Value::as_i64).unwrap_or(0))
            .execute(&mut **tx).await?;
        }
        "characters" => {
            sqlx::query(
                "INSERT OR IGNORE INTO characters (id,project_id,name,role,arc,ref_prompt,approved) VALUES (?,?,?,?,?,?,0)",
            )
            .bind(id).bind(project_id)
            .bind(after.pointer("/name").and_then(Value::as_str).unwrap_or(""))
            .bind(after.pointer("/role").and_then(Value::as_str))
            .bind(after.pointer("/arc").and_then(Value::as_str))
            .bind(after.pointer("/ref_prompt").and_then(Value::as_str))
            .execute(&mut **tx).await?;
        }
        "locations" => {
            sqlx::query(
                "INSERT OR IGNORE INTO locations (id,project_id,name,lighting,ambience,rules) VALUES (?,?,?,?,?,?)",
            )
            .bind(id).bind(project_id)
            .bind(after.pointer("/name").and_then(Value::as_str).unwrap_or(""))
            .bind(after.pointer("/lighting").and_then(Value::as_str))
            .bind(after.pointer("/ambience").and_then(Value::as_str))
            .bind(after.pointer("/rules").and_then(Value::as_str))
            .execute(&mut **tx).await?;
        }
        "prompts" => {
            sqlx::query(
                "INSERT OR IGNORE INTO prompts (id,project_id,shot_id,kind,body,negative) VALUES (?,?,?,?,?,?)",
            )
            .bind(id).bind(project_id)
            .bind(after.pointer("/shot_id").and_then(Value::as_str))
            .bind(after.pointer("/kind").and_then(Value::as_str).unwrap_or("planner"))
            .bind(after.pointer("/body").and_then(Value::as_str).unwrap_or(""))
            .bind(after.pointer("/negative").and_then(Value::as_str))
            .execute(&mut **tx).await?;
        }
        _ => {}
    }
    Ok(())
}

pub(crate) async fn apply_update(
    tx: &mut sqlx::Transaction<'_, sqlx::Sqlite>,
    table: &str,
    target_id: &str,
    after: &Value,
) -> AppResult<()> {
    match table {
        "characters" => {
            sqlx::query("UPDATE characters SET role=?, arc=?, ref_prompt=? WHERE id=?")
                .bind(after.pointer("/role").and_then(Value::as_str))
                .bind(after.pointer("/arc").and_then(Value::as_str))
                .bind(after.pointer("/ref_prompt").and_then(Value::as_str))
                .bind(target_id)
                .execute(&mut **tx)
                .await?;
        }
        "locations" => {
            sqlx::query("UPDATE locations SET lighting=?, ambience=?, rules=? WHERE id=?")
                .bind(after.pointer("/lighting").and_then(Value::as_str))
                .bind(after.pointer("/ambience").and_then(Value::as_str))
                .bind(after.pointer("/rules").and_then(Value::as_str))
                .bind(target_id)
                .execute(&mut **tx)
                .await?;
        }
        _ => {}
    }
    Ok(())
}

#[tauri::command]
pub async fn revert_ai_commit_plan(
    state: State<'_, AppState>,
    confirm: bool,
    plan_id: String,
) -> AppResult<AICommitRevertResult> {
    if !confirm {
        return Err(AppError::ConfirmRequired {
            action: "revert_ai_commit_plan".into(),
            credits: 0,
        });
    }
    let db = &state.db;

    let plan = sqlx::query_as::<_, AICommitPlan>("SELECT * FROM ai_commit_plans WHERE id = ?")
        .bind(&plan_id)
        .fetch_optional(db)
        .await?
        .ok_or_else(|| AppError::NotFound(format!("plan {plan_id} not found")))?;

    if plan.status != "applied" {
        return Err(AppError::Invalid(format!(
            "Plan status is '{}'; only 'applied' plans can be reverted",
            plan.status
        )));
    }

    let undo = sqlx::query_as::<_, AICommitUndoRecord>(
        "SELECT * FROM ai_commit_undo_records WHERE commit_plan_id = ? AND status = 'available' LIMIT 1",
    )
    .bind(&plan_id)
    .fetch_optional(db)
    .await?
    .ok_or_else(|| AppError::NotFound(format!("no available undo record for plan {plan_id}")))?;

    let undo_data: Value = serde_json::from_str(&undo.undo_json).unwrap_or(json!({}));
    let now = chrono::Utc::now()
        .format("%Y-%m-%dT%H:%M:%S%.3fZ")
        .to_string();

    let mut tx = db.begin().await?;
    let mut rows_reverted: i64 = 0;

    // Revert inserts: DELETE by id
    if let Some(inserts) = undo_data.pointer("/inserts").and_then(Value::as_array) {
        for entry in inserts {
            let table = entry
                .pointer("/table")
                .and_then(Value::as_str)
                .unwrap_or("");
            let row_id = entry.pointer("/id").and_then(Value::as_str).unwrap_or("");
            let allowed = matches!(table, "scenes" | "characters" | "locations" | "prompts");
            if !allowed || row_id.is_empty() {
                continue;
            }
            sqlx::query(&format!("DELETE FROM {table} WHERE id = ?"))
                .bind(row_id)
                .execute(&mut *tx)
                .await?;
            rows_reverted += 1;
        }
    }

    // Revert updates: restore before values
    if let Some(updates) = undo_data.pointer("/updates").and_then(Value::as_array) {
        for entry in updates {
            let table = entry
                .pointer("/table")
                .and_then(Value::as_str)
                .unwrap_or("");
            let row_id = entry.pointer("/id").and_then(Value::as_str).unwrap_or("");
            let before = entry.pointer("/before").cloned().unwrap_or(json!({}));
            match table {
                "characters" => {
                    sqlx::query("UPDATE characters SET role=?, arc=? WHERE id=?")
                        .bind(before.pointer("/role").and_then(Value::as_str))
                        .bind(before.pointer("/arc").and_then(Value::as_str))
                        .bind(row_id)
                        .execute(&mut *tx)
                        .await?;
                    rows_reverted += 1;
                }
                "locations" => {
                    sqlx::query("UPDATE locations SET lighting=? WHERE id=?")
                        .bind(before.pointer("/lighting").and_then(Value::as_str))
                        .bind(row_id)
                        .execute(&mut *tx)
                        .await?;
                    rows_reverted += 1;
                }
                _ => {}
            }
        }
    }

    // Mark plan reverted
    sqlx::query("UPDATE ai_commit_plans SET status='reverted', reverted_at=? WHERE id=?")
        .bind(&now)
        .bind(&plan_id)
        .execute(&mut *tx)
        .await?;

    // Mark undo record reverted
    sqlx::query(
        "UPDATE ai_commit_undo_records SET status='reverted', reverted_at=?, reverted_by='user' WHERE id=?",
    )
    .bind(&now)
    .bind(&undo.id)
    .execute(&mut *tx)
    .await?;

    // Mark operations reverted (reuse 'skipped' status to indicate not currently applied)
    sqlx::query(
        "UPDATE ai_commit_operations SET status='skipped' WHERE commit_plan_id=? AND status='applied'",
    )
    .bind(&plan_id)
    .execute(&mut *tx)
    .await?;

    // Append review event — does NOT touch draft status (not re-setting to draft)
    sqlx::query(
        "INSERT INTO ai_draft_review_events
         (id, draft_id, event_type, from_status, to_status, message, actor, metadata_json)
         VALUES (lower(hex(randomblob(8))), ?, 'rollback', 'committed', 'committed', ?, 'user', ?)",
    )
    .bind(&plan.draft_id)
    .bind(format!(
        "Commit plan {plan_id} reverted; {rows_reverted} row(s) removed"
    ))
    .bind(json!({"plan_id": plan_id, "rows_reverted": rows_reverted}).to_string())
    .execute(&mut *tx)
    .await?;

    tx.commit().await?;

    Ok(AICommitRevertResult {
        plan_id,
        status: "reverted".into(),
        rows_reverted,
        message: format!("{rows_reverted} row(s) reverted successfully"),
    })
}

#[tauri::command]
pub async fn get_ai_commit_snapshot(
    state: State<'_, AppState>,
    id: String,
) -> AppResult<AICommitSnapshot> {
    sqlx::query_as::<_, AICommitSnapshot>("SELECT * FROM ai_commit_snapshots WHERE id = ?")
        .bind(&id)
        .fetch_optional(&state.db)
        .await?
        .ok_or_else(|| AppError::NotFound(format!("snapshot {id} not found")))
}

#[tauri::command]
pub async fn get_ai_commit_undo_record(
    state: State<'_, AppState>,
    plan_id: String,
) -> AppResult<AICommitUndoRecord> {
    sqlx::query_as::<_, AICommitUndoRecord>(
        "SELECT * FROM ai_commit_undo_records WHERE commit_plan_id = ? ORDER BY created_at DESC LIMIT 1",
    )
    .bind(&plan_id)
    .fetch_optional(&state.db)
    .await?
    .ok_or_else(|| AppError::NotFound(format!("undo record for plan {plan_id} not found")))
}

#[tauri::command]
pub async fn validate_ai_commit_plan(
    state: State<'_, AppState>,
    plan_id: String,
) -> AppResult<AICommitPlanResult> {
    // Re-run conflict detection against current DB state
    let plan = sqlx::query_as::<_, AICommitPlan>("SELECT * FROM ai_commit_plans WHERE id = ?")
        .bind(&plan_id)
        .fetch_optional(&state.db)
        .await?
        .ok_or_else(|| AppError::NotFound(format!("plan {plan_id} not found")))?;

    let draft_row = sqlx::query_as::<_, (String, String, String)>(
        "SELECT artifact_type, status, content_json FROM ai_draft_artifacts WHERE id = ?",
    )
    .bind(&plan.draft_id)
    .fetch_optional(&state.db)
    .await?
    .ok_or_else(|| AppError::NotFound(format!("draft {} not found", plan.draft_id)))?;
    let (artifact_type, _status, content_json) = draft_row;
    let content: Value = serde_json::from_str(&content_json).unwrap_or(json!({}));
    let conflicts = detect_conflicts(&state.db, &plan.project_id, &artifact_type, &content).await?;

    let operations = sqlx::query_as::<_, AICommitOperation>(
        "SELECT * FROM ai_commit_operations WHERE commit_plan_id = ? ORDER BY op_index",
    )
    .bind(&plan_id)
    .fetch_all(&state.db)
    .await?;

    Ok(AICommitPlanResult {
        plan,
        operations,
        conflicts,
    })
}

#[tauri::command]
pub async fn inspect_ai_commit_conflicts(
    state: State<'_, AppState>,
    draft_id: String,
) -> AppResult<CommitConflictResult> {
    let db = &state.db;
    let draft = sqlx::query_as::<_, (String, String, String, String)>(
        "SELECT project_id, artifact_type, status, content_json FROM ai_draft_artifacts WHERE id = ?",
    )
    .bind(&draft_id)
    .fetch_optional(db)
    .await?
    .ok_or_else(|| AppError::NotFound(format!("draft {draft_id} not found")))?;
    let (project_id, artifact_type, status, content_json) = draft;
    let content: Value = serde_json::from_str(&content_json).unwrap_or(json!({}));
    let mut conflicts = detect_conflicts(db, &project_id, &artifact_type, &content).await?;
    if status != "approved" {
        conflicts.push(CommitConflict {
            severity: "blocker".into(),
            area: "draft_status".into(),
            message: format!("Draft status is '{status}'; must be 'approved'"),
            path: "/status".into(),
            suggested_fix: "Approve the draft first".into(),
        });
    }
    let has_blockers = conflicts.iter().any(|c| c.severity == "blocker");
    let has_warnings = conflicts.iter().any(|c| c.severity == "warning");
    Ok(CommitConflictResult {
        draft_id,
        artifact_type,
        conflicts,
        has_blockers,
        has_warnings,
    })
}

#[tauri::command]
pub async fn export_ai_commit_audit_pack(
    state: State<'_, AppState>,
    plan_id: String,
) -> AppResult<AICommitAuditPack> {
    let db = &state.db;
    let plan = sqlx::query_as::<_, AICommitPlan>("SELECT * FROM ai_commit_plans WHERE id = ?")
        .bind(&plan_id)
        .fetch_optional(db)
        .await?
        .ok_or_else(|| AppError::NotFound(format!("plan {plan_id} not found")))?;

    let operations = sqlx::query_as::<_, AICommitOperation>(
        "SELECT * FROM ai_commit_operations WHERE commit_plan_id = ? ORDER BY op_index",
    )
    .bind(&plan_id)
    .fetch_all(db)
    .await?;

    let snapshot = if let Some(sid) = &plan.snapshot_id {
        sqlx::query_as::<_, AICommitSnapshot>("SELECT * FROM ai_commit_snapshots WHERE id = ?")
            .bind(sid)
            .fetch_optional(db)
            .await?
    } else {
        None
    };

    let undo_record = sqlx::query_as::<_, AICommitUndoRecord>(
        "SELECT * FROM ai_commit_undo_records WHERE commit_plan_id = ? ORDER BY created_at DESC LIMIT 1",
    )
    .bind(&plan_id)
    .fetch_optional(db)
    .await?;

    // Redact all JSON fields
    let mut redacted_plan = plan.clone();
    redacted_plan.dry_run_json = redact_json_string(&redacted_plan.dry_run_json);
    redacted_plan.blockers_json = redact_json_string(&redacted_plan.blockers_json);

    let redacted_ops: Vec<AICommitOperation> = operations
        .into_iter()
        .map(|mut op| {
            op.before_json = redact_json_string(&op.before_json);
            op.after_json = redact_json_string(&op.after_json);
            op
        })
        .collect();

    let redacted_undo = undo_record.map(|mut u| {
        u.undo_json = redact_json_string(&u.undo_json);
        u
    });

    let exported_at = chrono::Utc::now()
        .format("%Y-%m-%dT%H:%M:%S%.3fZ")
        .to_string();

    Ok(AICommitAuditPack {
        plan_id,
        exported_at,
        plan: redacted_plan,
        operations: redacted_ops,
        snapshot,
        undo_record: redacted_undo,
        redacted: true,
    })
}
