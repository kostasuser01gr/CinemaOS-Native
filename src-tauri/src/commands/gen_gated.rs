// commands::gen_gated — gated generation commands (Phase I).
// SECURITY invariants:
//   - All commands require confirm=true.
//   - Gemini API key loaded from Keychain only; never logged, never returned.
//   - Capability gate checked server-side against gemini_capabilities table.
//   - Never calls image/Veo routes.
//   - Key-shaped strings redacted from all error messages before logging.
//   - No auto-retry on paid calls.

use crate::credentials::CredentialStore;
use crate::error::{AppError, AppResult};
use crate::google::gemini::{Gemini, GenTextReq};
use crate::state::AppState;
use serde::{Deserialize, Serialize};
use serde_json::Value;
use tauri::State;

// ---------- result types ----------

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct GatedTextResult {
    pub ok: bool,
    pub text: String,
    pub model: String,
    pub route: String,
    pub tokens_estimated: i64,
    pub retry_suggested: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct GatedStructuredResult {
    pub ok: bool,
    pub value: Value,
    pub model: String,
    pub route: String,
    pub tokens_estimated: i64,
    pub validation_errors: Vec<String>,
    pub retry_suggested: bool,
}

// ---------- security helpers ----------

/// Redact the key and well-known token patterns from an error string.
/// Truncates to 300 chars. Never panics.
pub(crate) fn redact_key(s: &str, key: &str) -> String {
    let mut out = s.to_string();
    // Redact exact key value first
    if !key.is_empty() {
        out = out.replace(key, "[REDACTED]");
    }
    // Redact common Google credential token shapes
    for pattern in &["AIza", "ya29.", "1//0", "access_token", "refresh_token"] {
        // For multi-char sentinel patterns, replace the token that starts with it
        // We do a word-boundary-ish replacement: replace from the sentinel to next whitespace/quote
        let mut result = String::with_capacity(out.len());
        let mut remaining = out.as_str();
        while let Some(pos) = remaining.find(pattern) {
            result.push_str(&remaining[..pos]);
            result.push_str("[REDACTED]");
            let after = &remaining[pos + pattern.len()..];
            // Skip until whitespace, quote, or end
            let skip = after
                .find(|c: char| c.is_whitespace() || c == '"' || c == '\'' || c == '&')
                .unwrap_or(after.len());
            remaining = &after[skip..];
        }
        result.push_str(remaining);
        out = result;
    }
    out.chars().take(300).collect()
}

// ---------- inline schema validator ----------

/// Validate a JSON value against a JSON Schema subset.
/// Checks: type, required, enum, properties (recursive). Max 10 errors returned.
pub(crate) fn validate_schema(value: &Value, schema: &Value) -> Vec<String> {
    let mut errors: Vec<String> = Vec::new();
    validate_schema_inner(value, schema, "", &mut errors);
    errors
}

fn validate_schema_inner(value: &Value, schema: &Value, path: &str, errors: &mut Vec<String>) {
    if errors.len() >= 10 {
        return;
    }
    let schema_obj = match schema.as_object() {
        Some(o) => o,
        None => return,
    };

    // Check "type"
    if let Some(expected_type) = schema_obj.get("type").and_then(Value::as_str) {
        let type_ok = match expected_type {
            "string" => value.is_string(),
            "number" => value.is_number(),
            "integer" => value.is_i64() || value.is_u64(),
            "boolean" => value.is_boolean(),
            "object" => value.is_object(),
            "array" => value.is_array(),
            "null" => value.is_null(),
            _ => true, // unknown types pass
        };
        if !type_ok {
            let loc = if path.is_empty() {
                "root".to_string()
            } else {
                path.to_string()
            };
            errors.push(format!(
                "{loc}: expected type '{expected_type}', got '{}'",
                value_type_name(value)
            ));
        }
    }

    // Check "enum"
    if let Some(enum_vals) = schema_obj.get("enum").and_then(Value::as_array) {
        if !enum_vals.contains(value) {
            let loc = if path.is_empty() {
                "root".to_string()
            } else {
                path.to_string()
            };
            errors.push(format!("{loc}: value not in enum"));
        }
    }

    // Check "required"
    if let Some(required) = schema_obj.get("required").and_then(Value::as_array) {
        if let Some(obj) = value.as_object() {
            for req in required {
                if let Some(key) = req.as_str() {
                    if !obj.contains_key(key) {
                        let loc = if path.is_empty() {
                            "root".to_string()
                        } else {
                            path.to_string()
                        };
                        errors.push(format!("{loc}: missing required field '{key}'"));
                        if errors.len() >= 10 {
                            return;
                        }
                    }
                }
            }
        }
    }

    // Recurse into "properties"
    if let (Some(props), Some(obj)) = (
        schema_obj.get("properties").and_then(Value::as_object),
        value.as_object(),
    ) {
        for (prop_key, prop_schema) in props {
            if errors.len() >= 10 {
                break;
            }
            if let Some(prop_value) = obj.get(prop_key) {
                let child_path = if path.is_empty() {
                    prop_key.clone()
                } else {
                    format!("{path}.{prop_key}")
                };
                validate_schema_inner(prop_value, prop_schema, &child_path, errors);
            }
        }
    }
}

fn value_type_name(v: &Value) -> &'static str {
    match v {
        Value::String(_) => "string",
        Value::Number(_) => "number",
        Value::Bool(_) => "boolean",
        Value::Object(_) => "object",
        Value::Array(_) => "array",
        Value::Null => "null",
    }
}

// ---------- commands ----------

/// Generate text via Gemini with full gating: confirm required, key from Keychain,
/// capability checked server-side, audit trail written to gemini_gated_events.
#[tauri::command]
pub async fn generate_text_gated(
    state: State<'_, AppState>,
    confirm: bool,
    prompt: String,
    system: Option<String>,
    model: Option<String>,
    action: Option<String>,
) -> AppResult<GatedTextResult> {
    // Gate 1: explicit user confirmation required
    if !confirm {
        return Err(AppError::ConfirmRequired {
            action: "gemini_text.generate".into(),
            credits: 1,
        });
    }

    // Gate 2: load key from Keychain only — never log
    let key = CredentialStore::default().load_gemini_key()?;

    // Gate 3: check text_generation capability in DB
    let cap_count: i64 = sqlx::query_scalar(
        "SELECT COUNT(*) FROM gemini_capabilities WHERE capability_kind='text_generation' AND available=1",
    )
    .fetch_one(&state.db)
    .await?;
    if cap_count == 0 {
        return Err(AppError::RouteUnavailable {
            route: "gemini_text".into(),
            reason: "text_generation capability not available".into(),
        });
    }

    // Gate 4: validate model override if provided
    let validated_model: Option<String> = if let Some(ref m) = model {
        if !m.is_empty() {
            let model_count: i64 =
                sqlx::query_scalar("SELECT COUNT(*) FROM gemini_capabilities WHERE model_name=?")
                    .bind(m)
                    .fetch_one(&state.db)
                    .await?;
            if model_count == 0 {
                return Err(AppError::Invalid(format!(
                    "model not in discovered capabilities: {m}"
                )));
            }
            Some(m.clone())
        } else {
            None
        }
    } else {
        None
    };

    // Resolve model: override or best available (prefer "flash")
    let resolved_model = if let Some(m) = validated_model {
        m
    } else {
        let rows: Vec<String> = sqlx::query_scalar(
            "SELECT model_name FROM gemini_capabilities WHERE capability_kind='text_generation' ORDER BY model_name",
        )
        .fetch_all(&state.db)
        .await?;
        rows.into_iter()
            .find(|n| n.contains("flash"))
            .or_else(|| {
                // fallback: re-query without flash filter — pick first
                None
            })
            .unwrap_or_else(|| "gemini-1.5-flash".to_string())
    };

    let tokens_estimated = (prompt.len() / 4).max(1) as i64;
    let action_name = action.unwrap_or_else(|| "generate_text_gated".to_string());
    let now = chrono::Utc::now().to_rfc3339();

    // Call Gemini
    let gemini = Gemini::new(key.clone());
    let req = GenTextReq {
        model: resolved_model.clone(),
        prompt: prompt.clone(),
        system,
        json_schema: None,
    };

    match gemini.generate_text(req).await {
        Ok(resp) => {
            // Write command log
            let _ = crate::db::queries::log(
                &state.db,
                None,
                "info",
                "gen_gated",
                Some(&action_name),
                &format!("generate_text_gated ok model={}", resp.model),
            )
            .await;

            // Write quota event
            let _ = crate::db::queries::record_quota(
                &state.db,
                "global",
                "gemini_text",
                "confirmed",
                None,
                1,
                &action_name,
            )
            .await;

            // Write gated audit event
            let _ = sqlx::query(
                "INSERT INTO gemini_gated_events \
                 (created_at,route,action,model,confirmation_source,prompt_tokens_est,\
                  output_tokens_limit,credits_estimated,credits_confirmed,status,\
                  validation_errors,error_redacted,retry_suggested) \
                 VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)",
            )
            .bind(&now)
            .bind("gemini_text")
            .bind(&action_name)
            .bind(&resp.model)
            .bind("user")
            .bind(tokens_estimated)
            .bind(0_i64)
            .bind(1_i64)
            .bind(1_i64)
            .bind("ok")
            .bind("[]")
            .bind::<Option<String>>(None)
            .bind(0_i64)
            .execute(&state.db)
            .await;

            // Update api_route_status
            let _ = sqlx::query(
                "INSERT INTO api_route_status(route,model_id,status,detail,last_error,checked_at) \
                 VALUES(?,?,?,?,?,?) \
                 ON CONFLICT(route) DO UPDATE SET model_id=excluded.model_id,status=excluded.status,\
                 detail=excluded.detail,last_error=excluded.last_error,checked_at=excluded.checked_at",
            )
            .bind("gemini_text")
            .bind(&resp.model)
            .bind("ok")
            .bind("generate_text_gated succeeded")
            .bind::<Option<String>>(None)
            .bind(&now)
            .execute(&state.db)
            .await;

            Ok(GatedTextResult {
                ok: true,
                text: resp.text,
                model: resp.model,
                route: "gemini_text".into(),
                tokens_estimated,
                retry_suggested: false,
            })
        }
        Err(e) => {
            let raw_msg = e.to_string();
            let redacted = redact_key(&raw_msg, &key);

            let _ = crate::db::queries::log(
                &state.db,
                None,
                "err",
                "gen_gated",
                Some(&action_name),
                &redacted,
            )
            .await;

            let _ = crate::db::queries::record_quota(
                &state.db,
                "global",
                "gemini_text",
                "failed",
                None,
                0,
                &action_name,
            )
            .await;

            let _ = sqlx::query(
                "INSERT INTO gemini_gated_events \
                 (created_at,route,action,model,confirmation_source,prompt_tokens_est,\
                  output_tokens_limit,credits_estimated,credits_confirmed,status,\
                  validation_errors,error_redacted,retry_suggested) \
                 VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)",
            )
            .bind(&now)
            .bind("gemini_text")
            .bind(&action_name)
            .bind(&resolved_model)
            .bind("user")
            .bind(tokens_estimated)
            .bind(0_i64)
            .bind(1_i64)
            .bind(0_i64)
            .bind("failed")
            .bind("[]")
            .bind(&redacted)
            .bind(0_i64)
            .execute(&state.db)
            .await;

            Err(AppError::Other(redacted))
        }
    }
}

/// Generate structured JSON via Gemini with full gating, schema validation,
/// and debug capture on parse failure.
#[tauri::command]
pub async fn generate_structured_json_gated(
    state: State<'_, AppState>,
    confirm: bool,
    prompt: String,
    system: Option<String>,
    schema: Value,
    model: Option<String>,
    action: Option<String>,
) -> AppResult<GatedStructuredResult> {
    // Gate 1: explicit user confirmation required
    if !confirm {
        return Err(AppError::ConfirmRequired {
            action: "gemini_text.generate_structured".into(),
            credits: 1,
        });
    }

    // Gate 2: load key from Keychain only — never log
    let key = CredentialStore::default().load_gemini_key()?;

    // Gate 3: structured JSON uses generateContent — same text_generation capability
    let cap_count: i64 = sqlx::query_scalar(
        "SELECT COUNT(*) FROM gemini_capabilities WHERE capability_kind='text_generation' AND available=1",
    )
    .fetch_one(&state.db)
    .await?;
    if cap_count == 0 {
        return Err(AppError::RouteUnavailable {
            route: "gemini_text".into(),
            reason: "text_generation capability not available".into(),
        });
    }

    // Gate 4: validate model override if provided
    let validated_model: Option<String> = if let Some(ref m) = model {
        if !m.is_empty() {
            let model_count: i64 =
                sqlx::query_scalar("SELECT COUNT(*) FROM gemini_capabilities WHERE model_name=?")
                    .bind(m)
                    .fetch_one(&state.db)
                    .await?;
            if model_count == 0 {
                return Err(AppError::Invalid(format!(
                    "model not in discovered capabilities: {m}"
                )));
            }
            Some(m.clone())
        } else {
            None
        }
    } else {
        None
    };

    // Resolve model
    let resolved_model = if let Some(m) = validated_model {
        m
    } else {
        let rows: Vec<String> = sqlx::query_scalar(
            "SELECT model_name FROM gemini_capabilities WHERE capability_kind='text_generation' ORDER BY model_name",
        )
        .fetch_all(&state.db)
        .await?;
        rows.into_iter()
            .find(|n| n.contains("flash"))
            .unwrap_or_else(|| "gemini-1.5-flash".to_string())
    };

    let tokens_estimated = (prompt.len() / 4).max(1) as i64;
    let action_name = action.unwrap_or_else(|| "generate_structured_json_gated".to_string());
    let now = chrono::Utc::now().to_rfc3339();

    // Call Gemini with json_schema
    let gemini = Gemini::new(key.clone());
    let req = GenTextReq {
        model: resolved_model.clone(),
        prompt: prompt.clone(),
        system,
        json_schema: Some(schema.clone()),
    };

    match gemini.generate_text(req).await {
        Ok(resp) => {
            // Parse response as JSON
            match serde_json::from_str::<Value>(&resp.text) {
                Err(_) => {
                    // Write debug response for non-JSON output
                    let bounded: String = resp.text.chars().take(16_384).collect();
                    let _ = sqlx::query(
                        "INSERT INTO ai_debug_responses(id,project_id,action,response,error,at) \
                         VALUES(?,?,?,?,?,?)",
                    )
                    .bind(uuid::Uuid::new_v4().to_string())
                    .bind::<Option<String>>(None)
                    .bind(&action_name)
                    .bind(&bounded)
                    .bind("Response is not valid JSON")
                    .bind(&now)
                    .execute(&state.db)
                    .await;

                    let validation_errors = vec!["Response is not valid JSON".to_string()];
                    let errors_json =
                        serde_json::to_string(&validation_errors).unwrap_or_else(|_| "[]".into());

                    let _ = crate::db::queries::log(
                        &state.db,
                        None,
                        "err",
                        "gen_gated",
                        Some(&action_name),
                        "generate_structured_json_gated: response not valid JSON",
                    )
                    .await;

                    let _ = crate::db::queries::record_quota(
                        &state.db,
                        "global",
                        "gemini_text",
                        "failed",
                        None,
                        0,
                        &action_name,
                    )
                    .await;

                    let _ = sqlx::query(
                        "INSERT INTO gemini_gated_events \
                         (created_at,route,action,model,confirmation_source,prompt_tokens_est,\
                          output_tokens_limit,credits_estimated,credits_confirmed,status,\
                          validation_errors,error_redacted,retry_suggested) \
                         VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)",
                    )
                    .bind(&now)
                    .bind("gemini_text")
                    .bind(&action_name)
                    .bind(&resp.model)
                    .bind("user")
                    .bind(tokens_estimated)
                    .bind(0_i64)
                    .bind(1_i64)
                    .bind(0_i64)
                    .bind("failed")
                    .bind(&errors_json)
                    .bind("Response is not valid JSON")
                    .bind(1_i64)
                    .execute(&state.db)
                    .await;

                    Ok(GatedStructuredResult {
                        ok: false,
                        value: Value::Null,
                        model: resp.model,
                        route: "gemini_text".into(),
                        tokens_estimated,
                        validation_errors,
                        retry_suggested: true,
                    })
                }
                Ok(parsed) => {
                    // Validate against schema
                    let validation_errors = validate_schema(&parsed, &schema);
                    let errors_json =
                        serde_json::to_string(&validation_errors).unwrap_or_else(|_| "[]".into());
                    let all_ok = validation_errors.is_empty();

                    let _ = crate::db::queries::log(
                        &state.db,
                        None,
                        if all_ok { "info" } else { "warn" },
                        "gen_gated",
                        Some(&action_name),
                        &format!(
                            "generate_structured_json_gated ok={all_ok} validation_errors={}",
                            validation_errors.len()
                        ),
                    )
                    .await;

                    let _ = crate::db::queries::record_quota(
                        &state.db,
                        "global",
                        "gemini_text",
                        "confirmed",
                        None,
                        1,
                        &action_name,
                    )
                    .await;

                    let _ = sqlx::query(
                        "INSERT INTO gemini_gated_events \
                         (created_at,route,action,model,confirmation_source,prompt_tokens_est,\
                          output_tokens_limit,credits_estimated,credits_confirmed,status,\
                          validation_errors,error_redacted,retry_suggested) \
                         VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)",
                    )
                    .bind(&now)
                    .bind("gemini_text")
                    .bind(&action_name)
                    .bind(&resp.model)
                    .bind("user")
                    .bind(tokens_estimated)
                    .bind(0_i64)
                    .bind(1_i64)
                    .bind(1_i64)
                    .bind(if all_ok { "ok" } else { "validation_errors" })
                    .bind(&errors_json)
                    .bind::<Option<String>>(None)
                    .bind(0_i64)
                    .execute(&state.db)
                    .await;

                    // Update api_route_status
                    let _ = sqlx::query(
                        "INSERT INTO api_route_status(route,model_id,status,detail,last_error,checked_at) \
                         VALUES(?,?,?,?,?,?) \
                         ON CONFLICT(route) DO UPDATE SET model_id=excluded.model_id,status=excluded.status,\
                         detail=excluded.detail,last_error=excluded.last_error,checked_at=excluded.checked_at",
                    )
                    .bind("gemini_text")
                    .bind(&resp.model)
                    .bind("ok")
                    .bind("generate_structured_json_gated succeeded")
                    .bind::<Option<String>>(None)
                    .bind(&now)
                    .execute(&state.db)
                    .await;

                    Ok(GatedStructuredResult {
                        ok: all_ok,
                        value: parsed,
                        model: resp.model,
                        route: "gemini_text".into(),
                        tokens_estimated,
                        validation_errors,
                        retry_suggested: false,
                    })
                }
            }
        }
        Err(e) => {
            let raw_msg = e.to_string();
            let redacted = redact_key(&raw_msg, &key);

            let _ = crate::db::queries::log(
                &state.db,
                None,
                "err",
                "gen_gated",
                Some(&action_name),
                &redacted,
            )
            .await;

            let _ = crate::db::queries::record_quota(
                &state.db,
                "global",
                "gemini_text",
                "failed",
                None,
                0,
                &action_name,
            )
            .await;

            let _ = sqlx::query(
                "INSERT INTO gemini_gated_events \
                 (created_at,route,action,model,confirmation_source,prompt_tokens_est,\
                  output_tokens_limit,credits_estimated,credits_confirmed,status,\
                  validation_errors,error_redacted,retry_suggested) \
                 VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)",
            )
            .bind(&now)
            .bind("gemini_text")
            .bind(&action_name)
            .bind(&resolved_model)
            .bind("user")
            .bind(tokens_estimated)
            .bind(0_i64)
            .bind(1_i64)
            .bind(0_i64)
            .bind("failed")
            .bind("[]")
            .bind(&redacted)
            .bind(0_i64)
            .execute(&state.db)
            .await;

            Err(AppError::Other(redacted))
        }
    }
}
