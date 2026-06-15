// commands::capabilities — Gemini route capability discovery (Phase H).
//
// SECURITY invariants:
//   - Requires confirm=true. Refuses silently without it.
//   - Loads Gemini key from Keychain only. Never stores it anywhere.
//   - Makes exactly ONE HTTP request: the model-list endpoint only.
//   - Never calls generateContent, generateImage, or any Veo route.
//   - Never exposes the key to the frontend or to SQLite.
//   - All errors are redacted before logging.
//   - Returned struct contains only safe metadata (names, limits, booleans).

use crate::credentials::CredentialStore;
use crate::error::{AppError, AppResult};
use crate::google::gemini::Gemini;
use crate::state::AppState;
use serde::{Deserialize, Serialize};
use tauri::State;

// ---------------------------------------------------------------------------
// Public types (frontend-safe — no secrets)
// ---------------------------------------------------------------------------

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct GeminiCapability {
    pub model_name: String,
    pub display_name: String,
    pub version: String,
    pub supported_actions: Vec<String>,
    pub input_token_limit: i64,
    pub output_token_limit: i64,
    pub capability_kind: String,
    pub available: bool,
    pub notes: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct GeminiCapabilitiesResult {
    pub discovered_at: String,
    pub total_models: usize,
    pub text_generation: bool,
    pub structured_json: bool,
    pub image_generation_available: bool,
    pub veo_video_available: bool,
    pub embedding_available: bool,
    pub capabilities: Vec<GeminiCapability>,
    pub disabled_routes: Vec<DisabledRoute>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DisabledRoute {
    pub route: String,
    pub reason: String,
}

// ---------------------------------------------------------------------------
// Classification
// ---------------------------------------------------------------------------

fn classify(model_name: &str, actions: &[String]) -> &'static str {
    let n = model_name.to_lowercase();
    if n.contains("embed") {
        return "embedding";
    }
    if n.contains("imagen") || n.contains("image-generation") {
        return "image_generation";
    }
    if n.contains("veo") {
        return "veo_video";
    }
    let has_generate_content = actions.iter().any(|a| a == "generateContent");
    if has_generate_content {
        // models supporting generateContent can do text and structured JSON
        return "text_generation";
    }
    if actions.iter().any(|a| a == "embedContent") {
        return "embedding";
    }
    "unknown"
}

// ---------------------------------------------------------------------------
// discover_gemini_capabilities
// ---------------------------------------------------------------------------

#[tauri::command]
pub async fn discover_gemini_capabilities(
    confirm: bool,
    state: State<'_, AppState>,
) -> AppResult<GeminiCapabilitiesResult> {
    if !confirm {
        return Err(AppError::ConfirmRequired {
            action: "discover_gemini_capabilities".into(),
            credits: 0,
        });
    }

    let creds = CredentialStore::default();
    let key = creds.load_gemini_key()?;

    let gemini = Gemini::new(key);
    // ONE HTTP request: model-list only. No generation calls.
    let details = gemini.list_models_detailed().await.map_err(|e| {
        // Redact key-shaped content from error message before logging
        let msg = e.to_string();
        let safe = redact_err(&msg);
        AppError::Other(format!("capability discovery failed: {safe}"))
    })?;

    let discovered_at = chrono::Utc::now().format("%Y-%m-%dT%H:%M:%SZ").to_string();

    // Clear previous results so UI shows fresh discovery
    sqlx::query("DELETE FROM gemini_capabilities")
        .execute(&state.db)
        .await?;

    let mut capabilities: Vec<GeminiCapability> = Vec::new();

    for m in &details {
        let kind = classify(&m.model_name, &m.supported_actions);
        let notes = match kind {
            "image_generation" => "Not called — generation disabled until explicit user action",
            "veo_video" => "Not called — Veo generation disabled until explicit user action",
            "embedding" => "Available for embed use",
            "text_generation" => "Available for text + structured JSON",
            _ => "Unknown — disabled by default",
        };

        let actions_json =
            serde_json::to_string(&m.supported_actions).unwrap_or_else(|_| "[]".into());

        // Store safe metadata only — no key content
        sqlx::query(
            "INSERT INTO gemini_capabilities
             (discovered_at, model_name, display_name, version,
              supported_actions_json, input_token_limit, output_token_limit,
              capability_kind, available, notes)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?)",
        )
        .bind(&discovered_at)
        .bind(&m.model_name)
        .bind(&m.display_name)
        .bind(&m.version)
        .bind(&actions_json)
        .bind(m.input_token_limit)
        .bind(m.output_token_limit)
        .bind(kind)
        .bind(notes)
        .execute(&state.db)
        .await?;

        capabilities.push(GeminiCapability {
            model_name: m.model_name.clone(),
            display_name: m.display_name.clone(),
            version: m.version.clone(),
            supported_actions: m.supported_actions.clone(),
            input_token_limit: m.input_token_limit,
            output_token_limit: m.output_token_limit,
            capability_kind: kind.to_string(),
            available: true,
            notes: notes.to_string(),
        });
    }

    // Derive aggregate flags
    let text_generation = capabilities
        .iter()
        .any(|c| c.capability_kind == "text_generation");
    let structured_json = text_generation; // structured JSON uses generateContent models
    let image_generation_available = capabilities
        .iter()
        .any(|c| c.capability_kind == "image_generation");
    let veo_video_available = capabilities
        .iter()
        .any(|c| c.capability_kind == "veo_video");
    let embedding_available = capabilities
        .iter()
        .any(|c| c.capability_kind == "embedding");

    // Build disabled-route list
    let mut disabled_routes: Vec<DisabledRoute> = Vec::new();
    if !text_generation {
        disabled_routes.push(DisabledRoute {
            route: "gemini_text".into(),
            reason: "No generateContent model available".into(),
        });
    }
    if !image_generation_available {
        disabled_routes.push(DisabledRoute {
            route: "gemini_image".into(),
            reason: "No image generation model available for this key".into(),
        });
    }
    if !veo_video_available {
        disabled_routes.push(DisabledRoute {
            route: "veo_video".into(),
            reason: "No Veo model available for this key".into(),
        });
    }

    // Write command log
    sqlx::query(
        "INSERT INTO command_logs (ts, level, source, command, msg)
         VALUES (?, 'info', 'capabilities', 'discover_gemini_capabilities', ?)",
    )
    .bind(&discovered_at)
    .bind(format!(
        "Discovered {} models: text={} image={} veo={} embed={}",
        capabilities.len(),
        text_generation,
        image_generation_available,
        veo_video_available,
        embedding_available
    ))
    .execute(&state.db)
    .await
    .ok();

    // Write quota event (model-list call is read-only but counts as an API call)
    sqlx::query(
        "INSERT INTO quota_events (project_id, route, action, credits_estimated, credits_confirmed, status, detail)
         VALUES ('__system__', 'gemini_models_list', 'discover_capabilities', 0, 0, 'ok', ?)",
    )
    .bind(format!("{} models discovered", capabilities.len()))
    .execute(&state.db)
    .await
    .ok();

    Ok(GeminiCapabilitiesResult {
        discovered_at,
        total_models: capabilities.len(),
        text_generation,
        structured_json,
        image_generation_available,
        veo_video_available,
        embedding_available,
        capabilities,
        disabled_routes,
    })
}

// ---------------------------------------------------------------------------
// get_gemini_capabilities — returns cached discovery from SQLite (no API call)
// ---------------------------------------------------------------------------

#[tauri::command]
pub async fn get_gemini_capabilities(
    state: State<'_, AppState>,
) -> AppResult<Option<GeminiCapabilitiesResult>> {
    let rows = sqlx::query_as::<_, CapabilityRow>(
        "SELECT discovered_at, model_name, display_name, version,
                supported_actions_json, input_token_limit, output_token_limit,
                capability_kind, available, notes
         FROM gemini_capabilities
         ORDER BY capability_kind, model_name",
    )
    .fetch_all(&state.db)
    .await?;

    if rows.is_empty() {
        return Ok(None);
    }

    let discovered_at = rows[0].discovered_at.clone();
    let capabilities: Vec<GeminiCapability> = rows
        .into_iter()
        .map(|r| GeminiCapability {
            model_name: r.model_name,
            display_name: r.display_name,
            version: r.version,
            supported_actions: serde_json::from_str(&r.supported_actions_json).unwrap_or_default(),
            input_token_limit: r.input_token_limit,
            output_token_limit: r.output_token_limit,
            capability_kind: r.capability_kind,
            available: r.available,
            notes: r.notes,
        })
        .collect();

    let text_generation = capabilities
        .iter()
        .any(|c| c.capability_kind == "text_generation");
    let image_generation_available = capabilities
        .iter()
        .any(|c| c.capability_kind == "image_generation");
    let veo_video_available = capabilities
        .iter()
        .any(|c| c.capability_kind == "veo_video");
    let embedding_available = capabilities
        .iter()
        .any(|c| c.capability_kind == "embedding");

    let mut disabled_routes: Vec<DisabledRoute> = Vec::new();
    if !text_generation {
        disabled_routes.push(DisabledRoute {
            route: "gemini_text".into(),
            reason: "No generateContent model available".into(),
        });
    }
    if !image_generation_available {
        disabled_routes.push(DisabledRoute {
            route: "gemini_image".into(),
            reason: "No image generation model available for this key".into(),
        });
    }
    if !veo_video_available {
        disabled_routes.push(DisabledRoute {
            route: "veo_video".into(),
            reason: "No Veo model available for this key".into(),
        });
    }

    Ok(Some(GeminiCapabilitiesResult {
        discovered_at,
        total_models: capabilities.len(),
        text_generation,
        structured_json: text_generation,
        image_generation_available,
        veo_video_available,
        embedding_available,
        capabilities,
        disabled_routes,
    }))
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

#[derive(sqlx::FromRow)]
struct CapabilityRow {
    discovered_at: String,
    model_name: String,
    display_name: String,
    version: String,
    supported_actions_json: String,
    input_token_limit: i64,
    output_token_limit: i64,
    capability_kind: String,
    available: bool,
    notes: String,
}

const TOKEN_PATTERNS: &[&str] = &["AIza", "ya29.", "1//0", "access_token", "refresh_token"];

fn redact_err(s: &str) -> String {
    let mut out = s.to_string();
    for pat in TOKEN_PATTERNS {
        while let Some(idx) = out.find(pat) {
            let end = (idx + pat.len() + 80).min(out.len());
            out.replace_range(idx..end, "[REDACTED]");
        }
    }
    out
}
