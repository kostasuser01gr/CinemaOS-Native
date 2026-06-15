// commands::ai_drafts — AI workflow authoring layer (Phase J).
//
// SECURITY invariants:
//   - All generation commands require confirm=true.
//   - Gemini API key loaded from Keychain only; never logged, never returned.
//   - Capability gate checked server-side before every generation call.
//   - Generated content is always stored as 'draft' — never auto-committed.
//   - Commit requires: approved status + confirm=true.
//   - Approve/reject/commit require confirm=true.
//   - Key-shaped strings redacted from all error messages.
//   - No image generation. No Veo generation.

use crate::commands::gen_gated::{redact_key, validate_schema};
use crate::credentials::CredentialStore;
use crate::error::{AppError, AppResult};
use crate::google::gemini::{Gemini, GenTextReq};
use crate::state::AppState;
use serde::{Deserialize, Serialize};
use serde_json::Value;
use tauri::State;

// ---------- result types ----------

#[derive(Debug, Clone, Serialize, Deserialize, sqlx::FromRow)]
pub struct AIDraftArtifact {
    pub id: String,
    pub created_at: String,
    pub updated_at: String,
    pub project_id: String,
    pub artifact_type: String,
    pub source_route: String,
    pub model: String,
    pub title: String,
    pub status: String,
    pub schema_version: String,
    pub content_json: String,
    pub validation_errors_json: String,
    pub prompt_hash: Option<String>,
    pub source_context_hash: Option<String>,
    pub committed_at: Option<String>,
    pub committed_by: Option<String>,
    pub notes: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AIDraftGenerateResult {
    pub id: String,
    pub artifact_type: String,
    pub title: String,
    pub status: String,
    pub validation_errors: Vec<String>,
    pub model: String,
    pub tokens_estimated: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AIDraftCommitResult {
    pub id: String,
    pub artifact_type: String,
    pub committed: bool,
    pub rows_created: i64,
    pub message: String,
}

// ---------- schemas ----------

fn scene_plan_schema() -> Value {
    serde_json::json!({
        "type": "object",
        "required": ["title", "summary", "scenes"],
        "properties": {
            "title": { "type": "string" },
            "summary": { "type": "string" },
            "scenes": {
                "type": "array",
                "items": {
                    "type": "object",
                    "required": ["title", "purpose", "visual_style", "beats"],
                    "properties": {
                        "title": { "type": "string" },
                        "purpose": { "type": "string" },
                        "visual_style": { "type": "string" },
                        "beats": { "type": "array" }
                    }
                }
            }
        }
    })
}

fn prompt_pack_schema() -> Value {
    serde_json::json!({
        "type": "object",
        "required": ["pack_title", "prompts"],
        "properties": {
            "pack_title": { "type": "string" },
            "prompts": {
                "type": "array",
                "items": {
                    "type": "object",
                    "required": ["label", "route", "prompt"],
                    "properties": {
                        "label": { "type": "string" },
                        "route": { "type": "string", "enum": ["text", "image_future", "video_future"] },
                        "prompt": { "type": "string" },
                        "negative_prompt": { "type": "string" }
                    }
                }
            }
        }
    })
}

fn character_bible_schema() -> Value {
    serde_json::json!({
        "type": "object",
        "required": ["characters"],
        "properties": {
            "characters": {
                "type": "array",
                "items": {
                    "type": "object",
                    "required": ["name", "role", "traits", "visual_notes", "voice_notes"],
                    "properties": {
                        "name": { "type": "string" },
                        "role": { "type": "string" },
                        "traits": { "type": "array" },
                        "visual_notes": { "type": "string" },
                        "voice_notes": { "type": "string" }
                    }
                }
            }
        }
    })
}

fn location_bible_schema() -> Value {
    serde_json::json!({
        "type": "object",
        "required": ["locations"],
        "properties": {
            "locations": {
                "type": "array",
                "items": {
                    "type": "object",
                    "required": ["name", "mood", "visual_notes", "lighting", "constraints"],
                    "properties": {
                        "name": { "type": "string" },
                        "mood": { "type": "string" },
                        "visual_notes": { "type": "string" },
                        "lighting": { "type": "string" },
                        "constraints": { "type": "array" }
                    }
                }
            }
        }
    })
}

fn qa_suggestions_schema() -> Value {
    serde_json::json!({
        "type": "object",
        "required": ["suggestions"],
        "properties": {
            "suggestions": {
                "type": "array",
                "items": {
                    "type": "object",
                    "required": ["severity", "area", "issue", "suggested_fix", "safe_to_auto_apply"],
                    "properties": {
                        "severity": { "type": "string", "enum": ["low", "medium", "high"] },
                        "area": { "type": "string" },
                        "issue": { "type": "string" },
                        "suggested_fix": { "type": "string" },
                        "safe_to_auto_apply": { "type": "boolean" }
                    }
                }
            }
        }
    })
}

/// Maps an artifact_type string to its JSON schema.  Used by ai_draft_review.rs
/// to validate new versions against the correct schema without duplicating definitions.
pub(crate) fn schema_for_artifact_type(artifact_type: &str) -> Option<Value> {
    match artifact_type {
        "scene_plan" => Some(scene_plan_schema()),
        "prompt_pack" => Some(prompt_pack_schema()),
        "character_bible" => Some(character_bible_schema()),
        "location_bible" => Some(location_bible_schema()),
        "qa_suggestions" => Some(qa_suggestions_schema()),
        _ => None,
    }
}

// ---------- core generation helper ----------

/// Generate a draft artifact via the gated structured JSON pipeline.
/// Identical security gates to generate_structured_json_gated:
///   - Key passed in (loaded from Keychain by caller)
///   - Capability already checked by caller
///   - Schema validated inline
///   - Key-shaped errors redacted
async fn call_structured_for_draft(
    gemini: &Gemini,
    key: &str,
    prompt: &str,
    schema: &Value,
    system: &str,
    model: &str,
    action_name: &str,
    db: &sqlx::SqlitePool,
    now: &str,
) -> AppResult<(Value, Vec<String>, bool, i64)> {
    // (parsed_value, validation_errors, retry_suggested, tokens_estimated)
    let tokens_estimated = (prompt.len() / 4).max(1) as i64;
    let req = GenTextReq {
        model: model.to_string(),
        prompt: prompt.to_string(),
        system: Some(system.to_string()),
        json_schema: Some(schema.clone()),
    };
    match gemini.generate_text(req).await {
        Ok(resp) => {
            match serde_json::from_str::<Value>(&resp.text) {
                Err(_) => {
                    // Capture non-JSON in debug table
                    let bounded: String = resp.text.chars().take(4096).collect();
                    let _ = sqlx::query(
                        "INSERT INTO ai_debug_responses(id,project_id,action,response,error,at) VALUES(?,?,?,?,?,?)",
                    )
                    .bind(uuid::Uuid::new_v4().to_string())
                    .bind::<Option<String>>(None)
                    .bind(action_name)
                    .bind(&bounded)
                    .bind("Response is not valid JSON")
                    .bind(now)
                    .execute(db)
                    .await;
                    let errs = vec!["Response is not valid JSON".to_string()];
                    write_gated_audit(
                        db,
                        now,
                        "gemini_text",
                        action_name,
                        &resp.model,
                        tokens_estimated,
                        "failed",
                        &errs,
                        Some("Response is not valid JSON"),
                    )
                    .await;
                    Ok((Value::Null, errs, true, tokens_estimated))
                }
                Ok(parsed) => {
                    let errs = validate_schema(&parsed, schema);
                    let status = if errs.is_empty() {
                        "ok"
                    } else {
                        "validation_errors"
                    };
                    write_gated_audit(
                        db,
                        now,
                        "gemini_text",
                        action_name,
                        &resp.model,
                        tokens_estimated,
                        status,
                        &errs,
                        None,
                    )
                    .await;
                    Ok((parsed, errs, false, tokens_estimated))
                }
            }
        }
        Err(e) => {
            let redacted = redact_key(&e.to_string(), key);
            write_gated_audit(
                db,
                now,
                "gemini_text",
                action_name,
                model,
                tokens_estimated,
                "failed",
                &[],
                Some(&redacted),
            )
            .await;
            Err(AppError::Other(redacted))
        }
    }
}

async fn write_gated_audit(
    db: &sqlx::SqlitePool,
    now: &str,
    route: &str,
    action: &str,
    model: &str,
    tokens_estimated: i64,
    status: &str,
    errs: &[String],
    error_redacted: Option<&str>,
) {
    let errs_json = serde_json::to_string(errs).unwrap_or_else(|_| "[]".into());
    let _ = sqlx::query(
        "INSERT INTO gemini_gated_events \
         (created_at,route,action,model,confirmation_source,prompt_tokens_est,\
          output_tokens_limit,credits_estimated,credits_confirmed,status,\
          validation_errors,error_redacted,retry_suggested) \
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)",
    )
    .bind(now)
    .bind(route)
    .bind(action)
    .bind(model)
    .bind("user")
    .bind(tokens_estimated)
    .bind(0_i64)
    .bind(1_i64)
    .bind(if status == "ok" || status == "validation_errors" {
        1_i64
    } else {
        0_i64
    })
    .bind(status)
    .bind(&errs_json)
    .bind(error_redacted)
    .bind(0_i64)
    .execute(db)
    .await;
}

/// Full gated draft generation: key gate → capability gate → Gemini → validate → store.
async fn generate_and_store_draft(
    db: &sqlx::SqlitePool,
    project_id: &str,
    artifact_type: &str,
    title: &str,
    prompt: &str,
    schema: &Value,
    system: &str,
    action_name: &str,
) -> AppResult<AIDraftGenerateResult> {
    let key = CredentialStore::default().load_gemini_key()?;

    // Capability gate
    let cap_count: i64 = sqlx::query_scalar(
        "SELECT COUNT(*) FROM gemini_capabilities WHERE capability_kind='text_generation' AND available=1",
    )
    .fetch_one(db)
    .await?;
    if cap_count == 0 {
        return Err(AppError::RouteUnavailable {
            route: "gemini_text".into(),
            reason:
                "text_generation capability not available — run Discover Gemini Capabilities first"
                    .into(),
        });
    }

    // Resolve model
    let model = {
        let rows: Vec<String> = sqlx::query_scalar(
            "SELECT model_name FROM gemini_capabilities WHERE capability_kind='text_generation' ORDER BY model_name",
        )
        .fetch_all(db)
        .await?;
        rows.into_iter()
            .find(|n| n.contains("flash"))
            .unwrap_or_else(|| "gemini-1.5-flash".to_string())
    };

    let now = chrono::Utc::now().to_rfc3339();
    let gemini = Gemini::new(key.clone());

    let (content, errors, retry_suggested, tokens_estimated) = call_structured_for_draft(
        &gemini,
        &key,
        prompt,
        schema,
        system,
        &model,
        action_name,
        db,
        &now,
    )
    .await?;

    // Serialise content + errors for storage
    let content_json = serde_json::to_string(&content).unwrap_or_else(|_| "{}".to_string());
    let errors_json = serde_json::to_string(&errors).unwrap_or_else(|_| "[]".to_string());

    // Prompt hash (first 8 hex of SHA-256-ish via simple length+crc-like value)
    let prompt_hash = format!("{:x}", prompt.len() ^ 0xdeadbeef);

    // Store draft — never committed automatically
    let id = uuid::Uuid::new_v4().simple().to_string()[..16].to_string();
    sqlx::query(
        "INSERT INTO ai_draft_artifacts \
         (id,created_at,updated_at,project_id,artifact_type,source_route,model,title,status,\
          schema_version,content_json,validation_errors_json,prompt_hash) \
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)",
    )
    .bind(&id)
    .bind(&now)
    .bind(&now)
    .bind(project_id)
    .bind(artifact_type)
    .bind("gemini_text")
    .bind(&model)
    .bind(title)
    .bind("draft")
    .bind("1.0")
    .bind(&content_json)
    .bind(&errors_json)
    .bind(&prompt_hash)
    .execute(db)
    .await?;

    // Quota event
    let _ = crate::db::queries::record_quota(
        db,
        "global",
        "gemini_text",
        "confirmed",
        None,
        1,
        action_name,
    )
    .await;

    // Command log
    let _ = crate::db::queries::log(
        db,
        None,
        "info",
        "ai_drafts",
        Some(action_name),
        &format!(
            "{action_name} draft stored id={id} type={artifact_type} \
             validation_errors={} retry_suggested={retry_suggested}",
            errors.len()
        ),
    )
    .await;

    Ok(AIDraftGenerateResult {
        id,
        artifact_type: artifact_type.to_string(),
        title: title.to_string(),
        status: "draft".to_string(),
        validation_errors: errors,
        model,
        tokens_estimated,
    })
}

// ---------- generation commands ----------

#[tauri::command]
pub async fn generate_scene_plan_draft(
    state: State<'_, AppState>,
    confirm: bool,
    project_id: String,
    brief: String,
) -> AppResult<AIDraftGenerateResult> {
    if !confirm {
        return Err(AppError::ConfirmRequired {
            action: "ai_drafts.generate_scene_plan".into(),
            credits: 1,
        });
    }
    let prompt = format!(
        "You are a professional screenwriter. Create a detailed scene plan for the following film project.\n\
         Project brief: {brief}\n\
         Respond only with valid JSON matching the required schema. Include 3-6 scenes minimum."
    );
    generate_and_store_draft(
        &state.db,
        &project_id,
        "scene_plan",
        &format!(
            "Scene Plan — {}",
            brief.chars().take(60).collect::<String>()
        ),
        &prompt,
        &scene_plan_schema(),
        "You are a professional screenwriter. Output only valid JSON.",
        "generate_scene_plan_draft",
    )
    .await
}

#[tauri::command]
pub async fn generate_prompt_pack_draft(
    state: State<'_, AppState>,
    confirm: bool,
    project_id: String,
    brief: String,
    scene_id: Option<String>,
) -> AppResult<AIDraftGenerateResult> {
    if !confirm {
        return Err(AppError::ConfirmRequired {
            action: "ai_drafts.generate_prompt_pack".into(),
            credits: 1,
        });
    }
    let scope = scene_id
        .as_deref()
        .map(|id| format!(" (scene {})", id))
        .unwrap_or_default();
    let prompt = format!(
        "You are a professional AI prompt engineer for short-form vertical video.\n\
         Create a prompt pack for the following film brief{scope}: {brief}\n\
         Use route 'text' for narration/voice prompts, 'image_future' for visual prompts \
         that will use image generation when available, and 'video_future' for video prompts. \
         Include 4-8 prompts minimum. Respond only with valid JSON."
    );
    generate_and_store_draft(
        &state.db,
        &project_id,
        "prompt_pack",
        &format!(
            "Prompt Pack — {}",
            brief.chars().take(60).collect::<String>()
        ),
        &prompt,
        &prompt_pack_schema(),
        "You are a professional AI prompt engineer. Output only valid JSON.",
        "generate_prompt_pack_draft",
    )
    .await
}

#[tauri::command]
pub async fn generate_character_bible_draft(
    state: State<'_, AppState>,
    confirm: bool,
    project_id: String,
    brief: String,
) -> AppResult<AIDraftGenerateResult> {
    if !confirm {
        return Err(AppError::ConfirmRequired {
            action: "ai_drafts.generate_character_bible".into(),
            credits: 1,
        });
    }
    let prompt = format!(
        "You are a professional screenwriter and casting director.\n\
         Create a character bible for the following film project: {brief}\n\
         Describe 2-4 main characters with distinct roles, traits, visual descriptions, and voice notes. \
         Respond only with valid JSON."
    );
    generate_and_store_draft(
        &state.db,
        &project_id,
        "character_bible",
        &format!(
            "Character Bible — {}",
            brief.chars().take(60).collect::<String>()
        ),
        &prompt,
        &character_bible_schema(),
        "You are a professional screenwriter. Output only valid JSON.",
        "generate_character_bible_draft",
    )
    .await
}

#[tauri::command]
pub async fn generate_location_bible_draft(
    state: State<'_, AppState>,
    confirm: bool,
    project_id: String,
    brief: String,
) -> AppResult<AIDraftGenerateResult> {
    if !confirm {
        return Err(AppError::ConfirmRequired {
            action: "ai_drafts.generate_location_bible".into(),
            credits: 1,
        });
    }
    let prompt = format!(
        "You are a professional production designer for short-form vertical video.\n\
         Create a location bible for the following film project: {brief}\n\
         Describe 2-4 distinct locations with mood, visual notes, lighting, and constraints. \
         Respond only with valid JSON."
    );
    generate_and_store_draft(
        &state.db,
        &project_id,
        "location_bible",
        &format!(
            "Location Bible — {}",
            brief.chars().take(60).collect::<String>()
        ),
        &prompt,
        &location_bible_schema(),
        "You are a professional production designer. Output only valid JSON.",
        "generate_location_bible_draft",
    )
    .await
}

#[tauri::command]
pub async fn generate_qa_suggestions_draft(
    state: State<'_, AppState>,
    confirm: bool,
    project_id: String,
) -> AppResult<AIDraftGenerateResult> {
    if !confirm {
        return Err(AppError::ConfirmRequired {
            action: "ai_drafts.generate_qa_suggestions".into(),
            credits: 1,
        });
    }
    // Gather basic project context from DB (safe — no secrets)
    let qa_count: i64 =
        sqlx::query_scalar("SELECT COUNT(*) FROM qa_checks WHERE project_id=? AND ok=0")
            .bind(&project_id)
            .fetch_one(&state.db)
            .await
            .unwrap_or(0);
    let shot_count: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM shots WHERE project_id=?")
        .bind(&project_id)
        .fetch_one(&state.db)
        .await
        .unwrap_or(0);
    let prompt = format!(
        "You are a professional QA supervisor for short-form vertical video production.\n\
         Analyze the following project state and suggest QA improvements:\n\
         - Project ID: {project_id}\n\
         - Failed QA checks: {qa_count}\n\
         - Shots planned: {shot_count}\n\
         Generate 3-6 actionable QA suggestions covering areas like visual consistency, \
         caption accuracy, audio quality, and render readiness. \
         Mark safe_to_auto_apply=true only for low-risk fixes. \
         Respond only with valid JSON."
    );
    generate_and_store_draft(
        &state.db,
        &project_id,
        "qa_suggestions",
        "QA Suggestions",
        &prompt,
        &qa_suggestions_schema(),
        "You are a professional QA supervisor. Output only valid JSON.",
        "generate_qa_suggestions_draft",
    )
    .await
}

// ---------- management commands ----------

#[tauri::command]
pub async fn list_ai_draft_artifacts(
    state: State<'_, AppState>,
    project_id: String,
) -> AppResult<Vec<AIDraftArtifact>> {
    let rows = sqlx::query_as::<_, AIDraftArtifact>(
        "SELECT * FROM ai_draft_artifacts WHERE project_id=? ORDER BY created_at DESC",
    )
    .bind(&project_id)
    .fetch_all(&state.db)
    .await?;
    Ok(rows)
}

#[tauri::command]
pub async fn get_ai_draft_artifact(
    state: State<'_, AppState>,
    id: String,
) -> AppResult<AIDraftArtifact> {
    sqlx::query_as::<_, AIDraftArtifact>("SELECT * FROM ai_draft_artifacts WHERE id=?")
        .bind(&id)
        .fetch_optional(&state.db)
        .await?
        .ok_or_else(|| AppError::NotFound(format!("draft artifact {id}")))
}

#[tauri::command]
pub async fn approve_ai_draft_artifact(
    state: State<'_, AppState>,
    confirm: bool,
    id: String,
) -> AppResult<AIDraftArtifact> {
    if !confirm {
        return Err(AppError::ConfirmRequired {
            action: "ai_drafts.approve".into(),
            credits: 0,
        });
    }
    let now = chrono::Utc::now().to_rfc3339();
    let rows = sqlx::query(
        "UPDATE ai_draft_artifacts SET status='approved', updated_at=? WHERE id=? AND status='draft'",
    )
    .bind(&now)
    .bind(&id)
    .execute(&state.db)
    .await?;
    if rows.rows_affected() == 0 {
        return Err(AppError::Invalid(format!(
            "draft {id} is not in 'draft' status; cannot approve"
        )));
    }
    let _ = crate::db::queries::log(
        &state.db,
        None,
        "info",
        "ai_drafts",
        Some("approve_ai_draft_artifact"),
        &format!("draft {id} approved"),
    )
    .await;
    get_ai_draft_artifact(state, id).await
}

#[tauri::command]
pub async fn reject_ai_draft_artifact(
    state: State<'_, AppState>,
    confirm: bool,
    id: String,
    reason: Option<String>,
) -> AppResult<AIDraftArtifact> {
    if !confirm {
        return Err(AppError::ConfirmRequired {
            action: "ai_drafts.reject".into(),
            credits: 0,
        });
    }
    let now = chrono::Utc::now().to_rfc3339();
    let rows = sqlx::query(
        "UPDATE ai_draft_artifacts SET status='rejected', updated_at=?, notes=? \
         WHERE id=? AND status IN ('draft','approved')",
    )
    .bind(&now)
    .bind(reason.as_deref())
    .bind(&id)
    .execute(&state.db)
    .await?;
    if rows.rows_affected() == 0 {
        return Err(AppError::Invalid(format!(
            "draft {id} is already rejected or committed"
        )));
    }
    let _ = crate::db::queries::log(
        &state.db,
        None,
        "info",
        "ai_drafts",
        Some("reject_ai_draft_artifact"),
        &format!(
            "draft {id} rejected reason={}",
            reason.as_deref().unwrap_or("none")
        ),
    )
    .await;
    get_ai_draft_artifact(state, id).await
}

#[tauri::command]
pub async fn commit_ai_draft_artifact(
    state: State<'_, AppState>,
    confirm: bool,
    id: String,
) -> AppResult<AIDraftCommitResult> {
    if !confirm {
        return Err(AppError::ConfirmRequired {
            action: "ai_drafts.commit".into(),
            credits: 0,
        });
    }
    // Load draft
    let draft = sqlx::query_as::<_, AIDraftArtifact>("SELECT * FROM ai_draft_artifacts WHERE id=?")
        .bind(&id)
        .fetch_optional(&state.db)
        .await?
        .ok_or_else(|| AppError::NotFound(format!("draft artifact {id}")))?;

    // Must be approved
    if draft.status != "approved" {
        return Err(AppError::Invalid(format!(
            "draft {id} has status '{}'; commit requires 'approved'",
            draft.status
        )));
    }

    // Validate content is non-empty JSON
    let content: Value = serde_json::from_str(&draft.content_json)
        .map_err(|_| AppError::Invalid(format!("draft {id} content_json is not valid JSON")))?;

    let now = chrono::Utc::now().to_rfc3339();
    let rows_created = match draft.artifact_type.as_str() {
        "scene_plan" => commit_scene_plan(&state.db, &draft.project_id, &content, &now).await?,
        "character_bible" => {
            commit_character_bible(&state.db, &draft.project_id, &content, &now).await?
        }
        "location_bible" => commit_location_bible(&state.db, &draft.project_id, &content).await?,
        "prompt_pack" => commit_prompt_pack(&state.db, &draft.project_id, &content, &now).await?,
        "qa_suggestions" => {
            return Err(AppError::Other(
                "commit not yet implemented for qa_suggestions artifacts — review suggestions manually".to_string(),
            ));
        }
        other => {
            return Err(AppError::Other(format!(
                "commit not implemented for artifact type '{other}'"
            )));
        }
    };

    // Mark committed
    sqlx::query(
        "UPDATE ai_draft_artifacts SET status='committed', committed_at=?, updated_at=? WHERE id=?",
    )
    .bind(&now)
    .bind(&now)
    .bind(&id)
    .execute(&state.db)
    .await?;

    let _ = crate::db::queries::log(
        &state.db,
        None,
        "info",
        "ai_drafts",
        Some("commit_ai_draft_artifact"),
        &format!(
            "draft {id} type={} committed rows_created={rows_created}",
            draft.artifact_type
        ),
    )
    .await;

    Ok(AIDraftCommitResult {
        id,
        artifact_type: draft.artifact_type,
        committed: true,
        rows_created,
        message: format!("Committed {rows_created} row(s)"),
    })
}

// ---------- commit helpers ----------

async fn commit_scene_plan(
    db: &sqlx::SqlitePool,
    project_id: &str,
    content: &Value,
    _now: &str,
) -> AppResult<i64> {
    let scenes = content
        .pointer("/scenes")
        .and_then(Value::as_array)
        .ok_or_else(|| AppError::Invalid("scene_plan missing scenes array".into()))?;

    let base_n: i64 =
        sqlx::query_scalar("SELECT COALESCE(MAX(n),0) FROM scenes WHERE project_id=?")
            .bind(project_id)
            .fetch_one(db)
            .await
            .unwrap_or(0);

    let mut created: i64 = 0;
    for (i, scene) in scenes.iter().enumerate() {
        let title = scene
            .pointer("/title")
            .and_then(Value::as_str)
            .unwrap_or("Untitled Scene");
        let purpose = scene.pointer("/purpose").and_then(Value::as_str);
        let notes = scene.pointer("/visual_style").and_then(Value::as_str);
        let scene_id = uuid::Uuid::new_v4().simple().to_string()[..16].to_string();
        let n = base_n + i as i64 + 1;
        sqlx::query(
            "INSERT INTO scenes (id,project_id,n,title,dur,purpose,status,notes,ord) \
             VALUES (?,?,?,?,?,?,?,?,?)",
        )
        .bind(&scene_id)
        .bind(project_id)
        .bind(n)
        .bind(title)
        .bind(0.0_f64)
        .bind(purpose)
        .bind("draft")
        .bind(notes)
        .bind(n)
        .execute(db)
        .await?;
        created += 1;
    }
    Ok(created)
}

async fn commit_character_bible(
    db: &sqlx::SqlitePool,
    project_id: &str,
    content: &Value,
    _now: &str,
) -> AppResult<i64> {
    let characters = content
        .pointer("/characters")
        .and_then(Value::as_array)
        .ok_or_else(|| AppError::Invalid("character_bible missing characters array".into()))?;

    let mut created: i64 = 0;
    for character in characters {
        let name = character
            .pointer("/name")
            .and_then(Value::as_str)
            .unwrap_or("Unknown");
        let role = character.pointer("/role").and_then(Value::as_str);
        let visual_notes = character.pointer("/visual_notes").and_then(Value::as_str);
        let voice_notes = character.pointer("/voice_notes").and_then(Value::as_str);
        let traits_arr = character
            .pointer("/traits")
            .and_then(Value::as_array)
            .map(|a| {
                a.iter()
                    .filter_map(Value::as_str)
                    .collect::<Vec<_>>()
                    .join(", ")
            });
        let char_id = uuid::Uuid::new_v4().simple().to_string()[..16].to_string();
        sqlx::query(
            "INSERT INTO characters (id,project_id,name,role,arc,ref_prompt,approved) \
             VALUES (?,?,?,?,?,?,0)",
        )
        .bind(&char_id)
        .bind(project_id)
        .bind(name)
        .bind(role)
        .bind(traits_arr.as_deref())
        .bind(voice_notes.map(|v| format!("{} | {}", visual_notes.unwrap_or(""), v)))
        .execute(db)
        .await?;
        created += 1;
    }
    Ok(created)
}

async fn commit_location_bible(
    db: &sqlx::SqlitePool,
    project_id: &str,
    content: &Value,
) -> AppResult<i64> {
    let locations = content
        .pointer("/locations")
        .and_then(Value::as_array)
        .ok_or_else(|| AppError::Invalid("location_bible missing locations array".into()))?;

    let mut created: i64 = 0;
    for loc in locations {
        let name = loc
            .pointer("/name")
            .and_then(Value::as_str)
            .unwrap_or("Unknown Location");
        let lighting = loc.pointer("/lighting").and_then(Value::as_str);
        let ambience = loc.pointer("/mood").and_then(Value::as_str);
        let rules = loc.pointer("/visual_notes").and_then(Value::as_str);
        let loc_id = uuid::Uuid::new_v4().simple().to_string()[..16].to_string();
        sqlx::query(
            "INSERT INTO locations (id,project_id,name,lighting,ambience,rules) VALUES (?,?,?,?,?,?)",
        )
        .bind(&loc_id)
        .bind(project_id)
        .bind(name)
        .bind(lighting)
        .bind(ambience)
        .bind(rules)
        .execute(db)
        .await?;
        created += 1;
    }
    Ok(created)
}

async fn commit_prompt_pack(
    db: &sqlx::SqlitePool,
    project_id: &str,
    content: &Value,
    now: &str,
) -> AppResult<i64> {
    let prompts = content
        .pointer("/prompts")
        .and_then(Value::as_array)
        .ok_or_else(|| AppError::Invalid("prompt_pack missing prompts array".into()))?;

    let mut created: i64 = 0;
    for p in prompts {
        let body = p.pointer("/prompt").and_then(Value::as_str).unwrap_or("");
        if body.is_empty() {
            continue;
        }
        let negative = p.pointer("/negative_prompt").and_then(Value::as_str);
        let prompt_id = uuid::Uuid::new_v4().simple().to_string()[..16].to_string();
        sqlx::query(
            "INSERT INTO prompts (id,project_id,kind,body,negative,version,created_at) VALUES (?,?,?,?,?,1,?)",
        )
        .bind(&prompt_id)
        .bind(project_id)
        .bind("planner")
        .bind(body)
        .bind(negative)
        .bind(now)
        .execute(db)
        .await?;
        created += 1;
    }
    Ok(created)
}
