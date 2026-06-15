use crate::credentials::CredentialStore;
use crate::error::{AppError, AppResult};
use crate::google::gemini::{Gemini, GenTextReq, GenTextResp};
use crate::google::router::{self, RouteInfo};
use crate::state::AppState;
use serde::{Deserialize, Serialize};
use tauri::State;

#[derive(Debug, Clone, Serialize, sqlx::FromRow)]
pub struct GeminiKeyStatus {
    pub key_exists: bool,
    pub status: String,
    pub last_tested: Option<String>,
    pub available_models: Vec<String>,
}

#[derive(sqlx::FromRow)]
struct StatusRow {
    key_exists: bool,
    status: String,
    last_tested: Option<String>,
    available_models: String,
}

#[derive(Serialize)]
pub struct ApiTest {
    pub ok: bool,
    pub status: GeminiKeyStatus,
    pub message: String,
}

#[derive(Serialize)]
pub struct LiveGeminiResult {
    pub ok: bool,
    pub status: GeminiKeyStatus,
    pub message: String,
    pub available_models: Vec<String>,
    pub fallback: bool,
}

#[derive(Deserialize)]
pub struct TextRequest {
    pub prompt: String,
    pub model: Option<String>,
    pub system: Option<String>,
}

#[derive(Deserialize)]
pub struct StructuredRequest {
    pub prompt: String,
    pub schema: serde_json::Value,
    pub model: Option<String>,
    pub system: Option<String>,
    pub project_id: Option<String>,
    pub action: Option<String>,
}

async fn status(state: &AppState) -> AppResult<GeminiKeyStatus> {
    let row = sqlx::query_as::<_, StatusRow>(
        "SELECT key_exists,status,last_tested,available_models
         FROM credential_status WHERE service='gemini'",
    )
    .fetch_one(&state.db)
    .await?;
    Ok(GeminiKeyStatus {
        key_exists: row.key_exists,
        status: row.status,
        last_tested: row.last_tested,
        available_models: serde_json::from_str(&row.available_models).unwrap_or_default(),
    })
}

async fn set_status(
    state: &AppState,
    exists: bool,
    value: &str,
    tested: Option<&str>,
    models: &[String],
) -> AppResult<()> {
    sqlx::query(
        "INSERT INTO credential_status(service,key_exists,status,last_tested,available_models)
         VALUES('gemini',?,?,?,?)
         ON CONFLICT(service) DO UPDATE SET key_exists=excluded.key_exists,status=excluded.status,
         last_tested=excluded.last_tested,available_models=excluded.available_models",
    )
    .bind(exists)
    .bind(value)
    .bind(tested)
    .bind(serde_json::to_string(models).unwrap_or_else(|_| "[]".into()))
    .execute(&state.db)
    .await?;
    Ok(())
}

async fn set_route(
    state: &AppState,
    route: &str,
    value: &str,
    model: Option<&str>,
    detail: &str,
    error: Option<&str>,
    tested: &str,
) -> AppResult<()> {
    sqlx::query(
        "INSERT INTO api_route_status(route,model_id,status,detail,last_error,checked_at)
         VALUES(?,?,?,?,?,?)
         ON CONFLICT(route) DO UPDATE SET model_id=excluded.model_id,status=excluded.status,
         detail=excluded.detail,last_error=excluded.last_error,checked_at=excluded.checked_at",
    )
    .bind(route)
    .bind(model)
    .bind(value)
    .bind(detail)
    .bind(error)
    .bind(tested)
    .execute(&state.db)
    .await?;
    Ok(())
}

fn require_live_confirmation(confirm: bool, action: &str) -> AppResult<()> {
    if confirm {
        Ok(())
    } else {
        Err(AppError::ConfirmRequired {
            action: action.into(),
            credits: 1,
        })
    }
}

fn redacted_error(error: &AppError, key: &str) -> String {
    error
        .to_string()
        .replace(key, "[REDACTED]")
        .chars()
        .take(240)
        .collect()
}

async fn record_live_event(
    state: &AppState,
    project_id: &str,
    action: &str,
    ok: bool,
    note: &str,
) -> AppResult<()> {
    crate::db::queries::record_quota(
        &state.db,
        project_id,
        "gemini",
        if ok { "confirmed" } else { "failed" },
        None,
        1,
        action,
    )
    .await?;
    crate::db::queries::log(
        &state.db,
        Some(project_id),
        if ok { "ok" } else { "err" },
        "system",
        Some(action),
        note,
    )
    .await
}

fn client() -> AppResult<Gemini> {
    Ok(Gemini::new(CredentialStore.load_gemini_key()?))
}

async fn preferred_model(gemini: &Gemini, requested: Option<String>) -> AppResult<String> {
    if let Some(model) = requested.filter(|model| !model.trim().is_empty()) {
        return Ok(model);
    }
    let models = gemini.list_models().await?;
    models
        .iter()
        .find(|model| model.contains("flash"))
        .or_else(|| models.first())
        .cloned()
        .ok_or_else(|| AppError::RouteUnavailable {
            route: "gemini_text".into(),
            reason: "no generateContent model available".into(),
        })
}

#[tauri::command]
pub async fn save_gemini_key(
    state: State<'_, AppState>,
    key: String,
) -> AppResult<GeminiKeyStatus> {
    CredentialStore.save_gemini_key(&key)?;
    set_status(&state, true, "saved", None, &[]).await?;
    crate::db::queries::log(
        &state.db,
        None,
        "ok",
        "system",
        Some("gemini.key.save"),
        "Gemini key saved to macOS Keychain",
    )
    .await?;
    status(&state).await
}

#[tauri::command]
pub async fn rotate_gemini_key(
    state: State<'_, AppState>,
    key: String,
) -> AppResult<GeminiKeyStatus> {
    CredentialStore.save_gemini_key(&key)?;
    set_status(&state, true, "rotated", None, &[]).await?;
    crate::db::queries::log(
        &state.db,
        None,
        "ok",
        "system",
        Some("gemini.key.rotate"),
        "Gemini key rotated in macOS Keychain",
    )
    .await?;
    status(&state).await
}

#[tauri::command]
pub async fn delete_gemini_key(state: State<'_, AppState>) -> AppResult<GeminiKeyStatus> {
    CredentialStore.delete_gemini_key()?;
    set_status(&state, false, "missing", None, &[]).await?;
    crate::db::queries::log(
        &state.db,
        None,
        "ok",
        "system",
        Some("gemini.key.delete"),
        "Gemini key deleted from macOS Keychain",
    )
    .await?;
    status(&state).await
}

#[tauri::command]
pub async fn gemini_key_status(state: State<'_, AppState>) -> AppResult<GeminiKeyStatus> {
    let exists = CredentialStore.exists();
    let current = status(&state).await?;
    if exists != current.key_exists {
        set_status(
            &state,
            exists,
            if exists { "saved" } else { "missing" },
            current.last_tested.as_deref(),
            &current.available_models,
        )
        .await?;
    }
    status(&state).await
}

#[tauri::command]
pub async fn list_gemini_models(state: State<'_, AppState>) -> AppResult<Vec<String>> {
    let models = client()?.list_models().await?;
    let now = chrono::Local::now().to_rfc3339();
    set_status(&state, true, "available", Some(&now), &models).await?;
    Ok(models)
}

#[tauri::command]
pub async fn test_gemini_key(state: State<'_, AppState>) -> AppResult<ApiTest> {
    let now = chrono::Local::now().to_rfc3339();
    match client()?.list_models().await {
        Ok(models) => {
            set_status(&state, true, "available", Some(&now), &models).await?;
            crate::db::queries::log(
                &state.db,
                None,
                "ok",
                "system",
                Some("gemini.key.test"),
                &format!("Gemini key validated; {} models available", models.len()),
            )
            .await?;
            routes_detect(state.clone()).await?;
            Ok(ApiTest {
                ok: true,
                status: status(&state).await?,
                message: "Gemini key is valid".into(),
            })
        }
        Err(error) => {
            set_status(&state, true, "error", Some(&now), &[]).await?;
            crate::db::queries::log(
                &state.db,
                None,
                "err",
                "system",
                Some("gemini.key.test"),
                "Gemini key test failed",
            )
            .await?;
            Err(error)
        }
    }
}

async fn live_models(
    state: &AppState,
    project_id: &str,
    action: &str,
) -> AppResult<LiveGeminiResult> {
    let now = chrono::Local::now().to_rfc3339();
    let key = CredentialStore.load_gemini_key()?;
    match Gemini::new(key.clone()).list_models().await {
        Ok(models) if !models.is_empty() => {
            let model = models
                .iter()
                .find(|name| name.contains("flash"))
                .or_else(|| models.first())
                .map(String::as_str);
            set_status(state, true, "available", Some(&now), &models).await?;
            set_route(
                state,
                "gemini_text",
                "available",
                model,
                "Live model listing succeeded",
                None,
                &now,
            )
            .await?;
            set_route(
                state,
                "gemini_structured_json",
                "available",
                model,
                "Live model listing succeeded",
                None,
                &now,
            )
            .await?;
            record_live_event(
                state,
                project_id,
                action,
                true,
                &format!(
                    "Live Gemini model check passed; {} models available",
                    models.len()
                ),
            )
            .await?;
            Ok(LiveGeminiResult {
                ok: true,
                status: status(state).await?,
                message: "Live Gemini model check passed".into(),
                available_models: models,
                fallback: false,
            })
        }
        Ok(_) => {
            set_status(state, true, "unavailable", Some(&now), &[]).await?;
            for route in ["gemini_text", "gemini_structured_json"] {
                set_route(
                    state,
                    route,
                    "unavailable",
                    None,
                    "No generateContent models are available",
                    None,
                    &now,
                )
                .await?;
            }
            record_live_event(
                state,
                project_id,
                action,
                false,
                "Live Gemini model check found no available models",
            )
            .await?;
            Ok(LiveGeminiResult {
                ok: false,
                status: status(state).await?,
                message:
                    "No live Gemini models are available. Manual prompt mode remains available."
                        .into(),
                available_models: vec![],
                fallback: true,
            })
        }
        Err(error) => {
            let safe = redacted_error(&error, &key);
            let route_status = if safe.contains("401") || safe.contains("403") {
                "unavailable"
            } else {
                "error"
            };
            set_status(state, true, route_status, Some(&now), &[]).await?;
            for route in ["gemini_text", "gemini_structured_json"] {
                set_route(
                    state,
                    route,
                    route_status,
                    None,
                    "Live Gemini request failed",
                    Some(&safe),
                    &now,
                )
                .await?;
            }
            record_live_event(
                state,
                project_id,
                action,
                false,
                "Live Gemini model check failed; error redacted",
            )
            .await?;
            Ok(LiveGeminiResult {
                ok: false,
                status: status(state).await?,
                message: format!("{safe}. Manual prompt mode remains available."),
                available_models: vec![],
                fallback: true,
            })
        }
    }
}

#[tauri::command]
pub async fn test_gemini_key_live(
    state: State<'_, AppState>,
    project_id: String,
    confirm: bool,
) -> AppResult<LiveGeminiResult> {
    require_live_confirmation(confirm, "gemini.live.key_test")?;
    live_models(&state, &project_id, "gemini.live.key_test").await
}

#[tauri::command]
pub async fn list_gemini_models_live(
    state: State<'_, AppState>,
    project_id: String,
    confirm: bool,
) -> AppResult<LiveGeminiResult> {
    require_live_confirmation(confirm, "gemini.live.list_models")?;
    live_models(&state, &project_id, "gemini.live.list_models").await
}

#[tauri::command]
pub async fn generate_text_live_smoke(
    state: State<'_, AppState>,
    project_id: String,
    confirm: bool,
) -> AppResult<LiveGeminiResult> {
    require_live_confirmation(confirm, "gemini.live.text_smoke")?;
    let now = chrono::Local::now().to_rfc3339();
    let key = CredentialStore.load_gemini_key()?;
    let gemini = Gemini::new(key.clone());
    let models = gemini.list_models().await.unwrap_or_default();
    let model = models
        .iter()
        .find(|name| name.contains("flash"))
        .or_else(|| models.first())
        .cloned()
        .ok_or_else(|| AppError::RouteUnavailable {
            route: "gemini_text".into(),
            reason: "no live generateContent model available".into(),
        })?;
    let result = gemini
        .generate_text(GenTextReq {
            model: model.clone(),
            prompt: "Return exactly: CinemaOS Gemini live smoke OK".into(),
            system: Some("Return only the exact requested text.".into()),
            json_schema: None,
        })
        .await;
    let (ok, message, safe_error) = match result {
        Ok(response) if response.text.trim() == "CinemaOS Gemini live smoke OK" => {
            (true, "CinemaOS Gemini live smoke OK".into(), None)
        }
        Ok(_) => (
            false,
            "Live Gemini text response did not match the smoke contract. Manual prompt mode remains available.".into(),
            Some("response contract mismatch".into()),
        ),
        Err(error) => {
            let safe = redacted_error(&error, &key);
            (
                false,
                format!("{safe}. Manual prompt mode remains available."),
                Some(safe),
            )
        }
    };
    set_status(
        &state,
        true,
        if ok { "available" } else { "error" },
        Some(&now),
        &models,
    )
    .await?;
    set_route(
        &state,
        "gemini_text",
        if ok { "available" } else { "error" },
        Some(&model),
        if ok {
            "Live text smoke passed"
        } else {
            "Live text smoke failed"
        },
        safe_error.as_deref(),
        &now,
    )
    .await?;
    record_live_event(
        &state,
        &project_id,
        "gemini.live.text_smoke",
        ok,
        if ok {
            "Live Gemini text smoke passed"
        } else {
            "Live Gemini text smoke failed; response redacted"
        },
    )
    .await?;
    Ok(LiveGeminiResult {
        ok,
        status: status(&state).await?,
        message,
        available_models: models,
        fallback: !ok,
    })
}

#[tauri::command]
pub async fn generate_structured_json_live_smoke(
    state: State<'_, AppState>,
    project_id: String,
    confirm: bool,
) -> AppResult<LiveGeminiResult> {
    require_live_confirmation(confirm, "gemini.live.structured_smoke")?;
    let now = chrono::Local::now().to_rfc3339();
    let key = CredentialStore.load_gemini_key()?;
    let gemini = Gemini::new(key.clone());
    let models = gemini.list_models().await.unwrap_or_default();
    let model = models
        .iter()
        .find(|name| name.contains("flash"))
        .or_else(|| models.first())
        .cloned()
        .ok_or_else(|| AppError::RouteUnavailable {
            route: "gemini_structured_json".into(),
            reason: "no live generateContent model available".into(),
        })?;
    let result = gemini
        .generate_text(GenTextReq {
            model: model.clone(),
            prompt: "Return the CinemaOS live structured smoke object.".into(),
            system: Some("Return only strict JSON matching the supplied schema.".into()),
            json_schema: Some(serde_json::json!({
                "type":"object","additionalProperties":false,
                "required":["status","system","test"],
                "properties":{
                    "status":{"type":"string","enum":["ok"]},
                    "system":{"type":"string","enum":["CinemaOS"]},
                    "test":{"type":"string","enum":["structured_json"]}
                }
            })),
        })
        .await;
    let parsed = result
        .as_ref()
        .ok()
        .and_then(|response| serde_json::from_str::<serde_json::Value>(&response.text).ok());
    let ok = parsed.as_ref().is_some_and(|value| {
        value
            == &serde_json::json!({
                "status":"ok","system":"CinemaOS","test":"structured_json"
            })
    });
    let safe_error = if ok {
        None
    } else if let Err(error) = result {
        Some(redacted_error(&error, &key))
    } else {
        Some("response contract mismatch".into())
    };
    set_status(
        &state,
        true,
        if ok { "available" } else { "error" },
        Some(&now),
        &models,
    )
    .await?;
    set_route(
        &state,
        "gemini_structured_json",
        if ok { "available" } else { "error" },
        Some(&model),
        if ok {
            "Live structured JSON smoke passed"
        } else {
            "Live structured JSON smoke failed"
        },
        safe_error.as_deref(),
        &now,
    )
    .await?;
    record_live_event(
        &state,
        &project_id,
        "gemini.live.structured_smoke",
        ok,
        if ok {
            "Live Gemini structured JSON smoke passed"
        } else {
            "Live Gemini structured JSON smoke failed; response redacted"
        },
    )
    .await?;
    Ok(LiveGeminiResult {
        ok,
        status: status(&state).await?,
        message: if ok {
            "CinemaOS structured JSON live smoke OK".into()
        } else {
            format!(
                "{}. Manual prompt mode remains available.",
                safe_error.unwrap_or_else(|| "Live structured smoke failed".into())
            )
        },
        available_models: models,
        fallback: !ok,
    })
}

#[tauri::command]
pub async fn generate_text(
    _state: State<'_, AppState>,
    request: TextRequest,
) -> AppResult<GenTextResp> {
    let gemini = client()?;
    let model = preferred_model(&gemini, request.model).await?;
    gemini
        .generate_text(GenTextReq {
            model,
            prompt: request.prompt,
            system: request.system,
            json_schema: None,
        })
        .await
}

#[tauri::command]
pub async fn generate_structured_json(
    state: State<'_, AppState>,
    request: StructuredRequest,
) -> AppResult<serde_json::Value> {
    let gemini = client()?;
    let model = preferred_model(&gemini, request.model).await?;
    let response = gemini
        .generate_text(GenTextReq {
            model,
            prompt: request.prompt,
            system: request.system,
            json_schema: Some(request.schema),
        })
        .await?;
    match serde_json::from_str(&response.text) {
        Ok(value) => Ok(value),
        Err(_) => {
            let action = request
                .action
                .unwrap_or_else(|| "generate_structured_json".into());
            let raw: String = response.text.chars().take(16_384).collect();
            sqlx::query(
                "INSERT INTO ai_debug_responses(id,project_id,action,response,error,at)
                 VALUES(?,?,?,?,?,?)",
            )
            .bind(uuid::Uuid::new_v4().to_string())
            .bind(request.project_id)
            .bind(&action)
            .bind(raw)
            .bind("invalid JSON")
            .bind(chrono::Local::now().to_rfc3339())
            .execute(&state.db)
            .await?;
            Err(AppError::InvalidStructured { action })
        }
    }
}

#[tauri::command]
pub async fn routes_detect(state: State<'_, AppState>) -> AppResult<Vec<RouteInfo>> {
    let key = CredentialStore.load_gemini_key().ok();
    let map = router::detect(key.as_deref()).await?;
    for info in map.0.values() {
        sqlx::query(
            "INSERT INTO api_route_status(route,model_id,status,detail,last_error,checked_at)
             VALUES(?,?,?,?,?,?)
             ON CONFLICT(route) DO UPDATE SET model_id=excluded.model_id,status=excluded.status,
             detail=excluded.detail,last_error=excluded.last_error,checked_at=excluded.checked_at",
        )
        .bind(&info.route)
        .bind(&info.model_id)
        .bind(
            serde_json::to_value(info.status)
                .ok()
                .and_then(|v| v.as_str().map(str::to_owned))
                .unwrap_or_else(|| "unknown".into()),
        )
        .bind(&info.detail)
        .bind(&info.last_error)
        .bind(&info.checked_at)
        .execute(&state.db)
        .await?;
    }
    *state.routes.write().await = router::RouteStatusMap(map.0.clone());
    Ok(map.0.into_values().collect())
}

#[tauri::command]
pub async fn creds_set_gemini_key(
    state: State<'_, AppState>,
    key: String,
) -> AppResult<GeminiKeyStatus> {
    save_gemini_key(state, key).await
}

#[tauri::command]
pub async fn creds_test(state: State<'_, AppState>) -> AppResult<ApiTest> {
    test_gemini_key(state).await
}
