use crate::chat::ExecResult;
use crate::credentials::CredentialStore;
use crate::db::queries as q;
use crate::error::{AppError, AppResult};
use crate::google::gemini::{Gemini, GenTextReq};
use crate::state::AppState;
use serde_json::{json, Value};

const SYSTEM: &str = "You are CinemaOS, a concise film production assistant. Return only JSON matching the supplied schema. Never include API keys, credentials, markdown fences, or commentary.";

pub async fn run(
    state: &AppState,
    project_id: &str,
    action: &str,
    confirm: bool,
    dry_run: bool,
    manual_prompt: bool,
) -> AppResult<ExecResult> {
    let credits = if action == "prompts.generate" { 2 } else { 1 };
    if !confirm && !dry_run && !manual_prompt {
        return Err(AppError::ConfirmRequired {
            action: action.into(),
            credits,
        });
    }

    let (prompt, schema) = request(state, project_id, action).await?;
    q::record_quota(
        &state.db,
        project_id,
        "gemini",
        "estimate",
        None,
        credits as i64,
        action,
    )
    .await?;

    if dry_run || manual_prompt {
        q::log(
            &state.db,
            Some(project_id),
            "info",
            "chat",
            Some(action),
            if dry_run {
                "Gemini dry run previewed"
            } else {
                "Manual prompt prepared"
            },
        )
        .await?;
        return Ok(ExecResult {
            ok: true,
            message: format!(
                "{} preview ready. No Gemini request was sent.\n\n{}",
                if dry_run { "Dry-run" } else { "Manual prompt" },
                prompt
            ),
            retryable: false,
            fallback: manual_prompt,
            undo: None,
        });
    }

    let key = match CredentialStore.load_gemini_key() {
        Ok(key) => key,
        Err(_) => {
            return fallback(
                state,
                project_id,
                action,
                "Gemini key is not configured. Use manual prompt mode.",
            )
            .await
        }
    };
    let gemini = Gemini::new(key);
    let model = match gemini.preferred_model().await {
        Ok(model) => model,
        Err(error) => {
            return fallback(
                state,
                project_id,
                action,
                &format!("Gemini route unavailable: {error}"),
            )
            .await
        }
    };
    let response = match gemini
        .generate_text(GenTextReq {
            model,
            prompt,
            system: Some(SYSTEM.into()),
            json_schema: Some(schema),
        })
        .await
    {
        Ok(response) => response,
        Err(error) => {
            q::record_quota(
                &state.db,
                project_id,
                "gemini",
                "failed",
                None,
                credits as i64,
                action,
            )
            .await?;
            return fallback(
                state,
                project_id,
                action,
                &format!("Gemini call failed: {error}"),
            )
            .await;
        }
    };

    let value: Value = match serde_json::from_str(&response.text) {
        Ok(value) => value,
        Err(_) => {
            store_invalid(state, project_id, action, &response.text, "invalid JSON").await?;
            q::record_quota(
                &state.db,
                project_id,
                "gemini",
                "failed",
                None,
                credits as i64,
                action,
            )
            .await?;
            q::log(
                &state.db,
                Some(project_id),
                "err",
                "chat",
                Some(action),
                "Gemini returned invalid JSON; project state was not changed",
            )
            .await?;
            return Ok(ExecResult {
                ok: false,
                message: "Gemini returned invalid JSON. Project state is unchanged. Retry, fix from the debug response, or use manual prompt mode.".into(),
                retryable: true,
                fallback: true,
                undo: None,
            });
        }
    };

    let count = match validate_and_apply(state, project_id, action, &value).await {
        Ok(count) => count,
        Err(error) => {
            store_invalid(
                state,
                project_id,
                action,
                &response.text,
                &error.to_string(),
            )
            .await?;
            q::record_quota(
                &state.db,
                project_id,
                "gemini",
                "failed",
                None,
                credits as i64,
                action,
            )
            .await?;
            return Ok(ExecResult {
                ok: false,
                message: "Gemini JSON did not match the CinemaOS contract. Project state is unchanged. Retry or use manual prompt mode.".into(),
                retryable: true,
                fallback: true,
                undo: None,
            });
        }
    };

    q::record_quota(
        &state.db,
        project_id,
        "gemini",
        "confirmed",
        None,
        credits as i64,
        action,
    )
    .await?;
    q::log(
        &state.db,
        Some(project_id),
        "ok",
        "chat",
        Some(action),
        &format!("Gemini action completed ({count} records)"),
    )
    .await?;
    Ok(ExecResult {
        ok: true,
        message: format!("Gemini completed {action}: {count} records updated."),
        retryable: false,
        fallback: false,
        undo: None,
    })
}

async fn request(state: &AppState, project_id: &str, action: &str) -> AppResult<(String, Value)> {
    let project = q::get_project(&state.db, project_id).await?;
    let shots = q::shots_for_project(&state.db, project_id).await?;
    let context = json!({
        "project": {
            "title": project.title, "episode": project.episode, "style": project.style,
            "logline": project.logline, "target_min": project.target_min, "target_max": project.target_max
        },
        "shots": shots.iter().map(|shot| json!({
            "shot_id": shot.id, "code": shot.code, "action": shot.action, "framing": shot.framing,
            "camera": shot.camera, "lighting": shot.lighting, "dialogue": shot.dialogue, "sound": shot.sound
        })).collect::<Vec<_>>()
    });
    let (instruction, schema) = match action {
        "script.adapt" => (
            "Adapt the story into a concise vertical-film plan.",
            json!({
                "type":"object","additionalProperties":false,"required":["logline","scenes"],
                "properties":{"logline":{"type":"string"},"scenes":{"type":"array","items":{"type":"object","additionalProperties":false,"required":["title","purpose","beat","duration"],"properties":{"title":{"type":"string"},"purpose":{"type":"string"},"beat":{"type":"string"},"duration":{"type":"number"}}}}}
            }),
        ),
        "prompts.generate" => (
            "Create one production-ready visual prompt for every supplied shot_id.",
            json!({
                "type":"object","additionalProperties":false,"required":["prompts"],
                "properties":{"prompts":{"type":"array","items":{"type":"object","additionalProperties":false,"required":["shot_id","body","negative"],"properties":{"shot_id":{"type":"string"},"body":{"type":"string"},"negative":{"type":"string"}}}}}
            }),
        ),
        "characters.create_bible" => (
            "Create a reusable character bible.",
            bible_schema(
                "characters",
                &[
                    "name",
                    "role",
                    "face",
                    "hair",
                    "build",
                    "wardrobe",
                    "arc",
                    "ref_prompt",
                    "rules",
                ],
            ),
        ),
        "locations.create_bible" => (
            "Create a reusable location bible.",
            bible_schema(
                "locations",
                &[
                    "name",
                    "lighting",
                    "weather",
                    "props",
                    "ambience",
                    "img_prompt",
                    "rules",
                ],
            ),
        ),
        "qa.ai_review" => (
            "Review story and shot continuity. Identify concrete risks and recommendations.",
            json!({
                "type":"object","additionalProperties":false,"required":["summary","risks","recommendations"],
                "properties":{"summary":{"type":"string"},"risks":{"type":"array","items":{"type":"string"}},"recommendations":{"type":"array","items":{"type":"string"}}}
            }),
        ),
        _ => {
            return Err(AppError::Invalid(format!(
                "unsupported Gemini action {action}"
            )))
        }
    };
    Ok((format!("{instruction}\nInput JSON:\n{context}"), schema))
}

fn bible_schema(root: &str, fields: &[&str]) -> Value {
    let properties: serde_json::Map<String, Value> = fields
        .iter()
        .map(|field| ((*field).to_string(), json!({"type":"string"})))
        .collect();
    let mut roots = serde_json::Map::new();
    roots.insert(
        root.into(),
        json!({"type":"array","items":{
            "type":"object","additionalProperties":false,"required":fields,"properties":properties
        }}),
    );
    json!({"type":"object","additionalProperties":false,"required":[root],"properties":roots})
}

pub async fn suggest(request_text: &str) -> AppResult<String> {
    let key = CredentialStore.load_gemini_key()?;
    let gemini = Gemini::new(key);
    let model = gemini.preferred_model().await?;
    let choices = [
        "/adapt-script",
        "/generate-prompts",
        "/create-character-bible",
        "/create-location-bible",
        "/run-qa-ai-review",
        "/build-shotlist",
        "/build-timeline",
        "/create-captions",
        "/run-qa",
        "/render-draft",
        "/render-final",
    ];
    let response = gemini.generate_text(GenTextReq {
        model,
        prompt: format!("Choose the single best CinemaOS slash command for this request: {request_text}\nAllowed: {}", choices.join(", ")),
        system: Some("Return only strict JSON. Do not include credentials or commentary.".into()),
        json_schema: Some(json!({
            "type":"object","additionalProperties":false,"required":["slash"],
            "properties":{"slash":{"type":"string","enum":choices}}
        })),
    }).await?;
    let value: Value =
        serde_json::from_str(&response.text).map_err(|_| AppError::InvalidStructured {
            action: "chat.suggest".into(),
        })?;
    text(&value, "slash").map(str::to_owned)
}

fn text<'a>(value: &'a Value, key: &str) -> AppResult<&'a str> {
    value
        .get(key)
        .and_then(Value::as_str)
        .filter(|s| !s.trim().is_empty())
        .ok_or_else(|| AppError::Invalid(format!("missing {key}")))
}

async fn validate_and_apply(
    state: &AppState,
    project_id: &str,
    action: &str,
    value: &Value,
) -> AppResult<u32> {
    match action {
        "prompts.generate" => {
            let prompts = value
                .get("prompts")
                .and_then(Value::as_array)
                .ok_or_else(|| AppError::Invalid("missing prompts".into()))?;
            let valid_ids: std::collections::HashSet<String> =
                q::shots_for_project(&state.db, project_id)
                    .await?
                    .into_iter()
                    .map(|shot| shot.id)
                    .collect();
            for item in prompts {
                let shot_id = text(item, "shot_id")?;
                if !valid_ids.contains(shot_id) {
                    return Err(AppError::Invalid("unknown shot_id".into()));
                }
                text(item, "body")?;
                text(item, "negative")?;
            }
            let mut tx = state.db.begin().await?;
            for item in prompts {
                let shot_id = text(item, "shot_id")?;
                sqlx::query(
                    "DELETE FROM prompts WHERE project_id=? AND shot_id=? AND kind='image'",
                )
                .bind(project_id)
                .bind(shot_id)
                .execute(&mut *tx)
                .await?;
                sqlx::query("INSERT INTO prompts(id,project_id,shot_id,kind,body,negative,version,created_at) VALUES(?,?,?,?,?,?,1,?)")
                    .bind(uuid::Uuid::new_v4().to_string()).bind(project_id).bind(shot_id).bind("image")
                    .bind(text(item, "body")?).bind(text(item, "negative")?)
                    .bind(chrono::Local::now().to_rfc3339()).execute(&mut *tx).await?;
            }
            tx.commit().await?;
            Ok(prompts.len() as u32)
        }
        "script.adapt" => {
            let logline = text(value, "logline")?;
            let scenes = value
                .get("scenes")
                .and_then(Value::as_array)
                .ok_or_else(|| AppError::Invalid("missing scenes".into()))?;
            for scene in scenes {
                text(scene, "title")?;
                text(scene, "purpose")?;
                text(scene, "beat")?;
                scene
                    .get("duration")
                    .and_then(Value::as_f64)
                    .ok_or_else(|| AppError::Invalid("missing duration".into()))?;
            }
            let mut tx = state.db.begin().await?;
            sqlx::query("UPDATE projects SET logline=?,updated_at=? WHERE id=?")
                .bind(logline)
                .bind(chrono::Local::now().to_rfc3339())
                .bind(project_id)
                .execute(&mut *tx)
                .await?;
            sqlx::query("INSERT INTO prompts(id,project_id,kind,body,version,created_at) VALUES(?,?, 'planner', ?,1,?)")
                .bind(uuid::Uuid::new_v4().to_string()).bind(project_id).bind(value.to_string())
                .bind(chrono::Local::now().to_rfc3339()).execute(&mut *tx).await?;
            tx.commit().await?;
            Ok(scenes.len() as u32)
        }
        "characters.create_bible" => apply_bible(state, project_id, value, true).await,
        "locations.create_bible" => apply_bible(state, project_id, value, false).await,
        "qa.ai_review" => {
            text(value, "summary")?;
            value
                .get("risks")
                .and_then(Value::as_array)
                .ok_or_else(|| AppError::Invalid("missing risks".into()))?;
            value
                .get("recommendations")
                .and_then(Value::as_array)
                .ok_or_else(|| AppError::Invalid("missing recommendations".into()))?;
            sqlx::query("INSERT INTO prompts(id,project_id,kind,body,version,created_at) VALUES(?,?, 'qa', ?,1,?)")
                .bind(uuid::Uuid::new_v4().to_string()).bind(project_id).bind(value.to_string())
                .bind(chrono::Local::now().to_rfc3339()).execute(&state.db).await?;
            Ok(1)
        }
        _ => Err(AppError::Invalid("unsupported action".into())),
    }
}

async fn apply_bible(
    state: &AppState,
    project_id: &str,
    value: &Value,
    characters: bool,
) -> AppResult<u32> {
    let root = if characters {
        "characters"
    } else {
        "locations"
    };
    let items = value
        .get(root)
        .and_then(Value::as_array)
        .ok_or_else(|| AppError::Invalid(format!("missing {root}")))?;
    for item in items {
        text(item, "name")?;
    }
    let mut tx = state.db.begin().await?;
    for item in items {
        if characters {
            sqlx::query("INSERT INTO characters(id,project_id,name,role,face,hair,build,wardrobe,arc,ref_prompt,rules,approved) VALUES(?,?,?,?,?,?,?,?,?,?,?,0)")
                .bind(uuid::Uuid::new_v4().to_string()).bind(project_id).bind(text(item,"name")?).bind(text(item,"role")?)
                .bind(text(item,"face")?).bind(text(item,"hair")?).bind(text(item,"build")?).bind(text(item,"wardrobe")?)
                .bind(text(item,"arc")?).bind(text(item,"ref_prompt")?).bind(text(item,"rules")?).execute(&mut *tx).await?;
        } else {
            sqlx::query("INSERT INTO locations(id,project_id,name,lighting,weather,props,ambience,img_prompt,rules) VALUES(?,?,?,?,?,?,?,?,?)")
                .bind(uuid::Uuid::new_v4().to_string()).bind(project_id).bind(text(item,"name")?).bind(text(item,"lighting")?)
                .bind(text(item,"weather")?).bind(text(item,"props")?).bind(text(item,"ambience")?)
                .bind(text(item,"img_prompt")?).bind(text(item,"rules")?).execute(&mut *tx).await?;
        }
    }
    tx.commit().await?;
    Ok(items.len() as u32)
}

async fn store_invalid(
    state: &AppState,
    project_id: &str,
    action: &str,
    raw: &str,
    error: &str,
) -> AppResult<()> {
    let bounded: String = raw.chars().take(16_384).collect();
    sqlx::query("INSERT INTO ai_debug_responses(id,project_id,action,response,error,at) VALUES(?,?,?,?,?,?)")
        .bind(uuid::Uuid::new_v4().to_string()).bind(project_id).bind(action).bind(bounded)
        .bind(error).bind(chrono::Local::now().to_rfc3339()).execute(&state.db).await?;
    Ok(())
}

async fn fallback(
    state: &AppState,
    project_id: &str,
    action: &str,
    message: &str,
) -> AppResult<ExecResult> {
    q::log(
        &state.db,
        Some(project_id),
        "warn",
        "chat",
        Some(action),
        "Gemini unavailable; manual prompt fallback offered",
    )
    .await?;
    Ok(ExecResult {
        ok: false,
        message: message.into(),
        retryable: true,
        fallback: true,
        undo: None,
    })
}
