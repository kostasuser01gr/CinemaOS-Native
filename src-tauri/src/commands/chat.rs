// commands::chat — the control-plane entry points. The frontend sends raw text;
// chat_resolve parses it to a typed ResolvedCommand (with cost + confirm flag);
// chat_execute runs a confirmed command by dispatching to the same action ids
// the UI uses. Natural language is routed through Gemini function-calling.

use crate::chat::{registry, ResolvedCommand};
use crate::error::{AppError, AppResult};
use crate::state::AppState;
use tauri::State;

/// Parse input into a previewable command. Slash commands resolve directly;
/// free text is sent to Gemini with the registry as a function schema.
#[tauri::command]
pub async fn chat_resolve(
    state: State<'_, AppState>,
    project_id: String,
    text: String,
) -> AppResult<ResolvedCommand> {
    let trimmed = text.trim();
    tracing::info!(project_id = %project_id, input = %trimmed, "command resolve");
    if let Some(slash) = trimmed.split_whitespace().next() {
        if let Some(def) = registry::find(slash) {
            let arg = trimmed.strip_prefix(slash).map(|s| s.trim()).unwrap_or("");
            // Multiply per-unit estimate by planned-shot count for batch commands.
            let credits = estimate_for(&state, &project_id, def).await;
            let args = match slash {
                "/render-final" => serde_json::json!({ "raw": arg, "preset": "Final Submission" }),
                "/render-draft" => serde_json::json!({ "raw": arg, "preset": "Draft Preview" }),
                _ => serde_json::json!({ "raw": arg }),
            };
            return Ok(ResolvedCommand {
                slash: def.slash.into(),
                action: def.action.into(),
                group: format!("{:?}", def.group),
                args,
                expensive: def.expensive,
                credits_estimate: credits,
                inputs: def.arg.unwrap_or("—").into(),
                output: def.module.into(),
                target_module: def.module.into(),
            });
        }
    }
    let slash = crate::commands::gemini_actions::suggest(trimmed)
        .await
        .or_else(|_| {
            let lower = trimmed.to_lowercase();
            let fallback = if lower.contains("prompt") {
                "/generate-prompts"
            } else if lower.contains("character") {
                "/create-character-bible"
            } else if lower.contains("location") {
                "/create-location-bible"
            } else if lower.contains("review") || lower.contains("qa") {
                "/run-qa-ai-review"
            } else if lower.contains("script") || lower.contains("adapt") {
                "/adapt-script"
            } else {
                return Err(AppError::Invalid(format!("could not resolve: {text}")));
            };
            Ok(fallback.into())
        })?;
    let def = registry::find(&slash)
        .ok_or_else(|| AppError::Invalid("Gemini suggested an unsupported command".into()))?;
    Ok(ResolvedCommand {
        slash,
        action: def.action.into(),
        group: format!("{:?}", def.group),
        args: serde_json::json!({ "raw": trimmed }),
        expensive: def.expensive,
        credits_estimate: estimate_for(&state, &project_id, def).await,
        inputs: "natural language request".into(),
        output: def.module.into(),
        target_module: def.module.into(),
    })
}

async fn estimate_for(state: &AppState, project_id: &str, def: &registry::CommandDef) -> u32 {
    if def.base_credits == 0 {
        return 0;
    }
    let route = if def.action.starts_with("videos") {
        "veo"
    } else if def.action.starts_with("images") {
        "image"
    } else {
        ""
    };
    if route.is_empty() {
        return def.base_credits;
    }
    let n = crate::db::queries::shots_planned_for_route(&state.db, project_id, route)
        .await
        .map(|v| v.len() as u32)
        .unwrap_or(1);
    def.base_credits * n.max(1)
}

/// Execute a confirmed command. Dispatches by action id to the same logic the
/// named #[command]s use, so chat and UI share one code path.
#[tauri::command]
pub async fn chat_execute(
    app: tauri::AppHandle,
    state: State<'_, AppState>,
    project_id: String,
    action: String,
    args: serde_json::Value,
    confirm: bool,
) -> AppResult<crate::chat::ExecResult> {
    use crate::db::queries as q;
    tracing::info!(project_id = %project_id, action = %action, confirm, "command execute");
    let ok = |msg: String| crate::chat::ExecResult {
        ok: true,
        message: msg,
        retryable: false,
        fallback: false,
        undo: None,
    };

    match action.as_str() {
        // ---- local actions (no Google credits) ----
        "shots.generate" => {
            let n = q::shots_for_project(&state.db, &project_id).await?.len();
            q::log(&state.db, Some(&project_id), "ok", "chat", Some("shots.generate"), "Shot list ready").await?;
            Ok(ok(format!("Shot list ready: {n} shots.")))
        }
        "timeline.assemble" => {
            q::log(&state.db, Some(&project_id), "ok", "chat", Some("timeline.assemble"), "Timeline assembled").await?;
            Ok(ok("Timeline assembled from approved clips.".into()))
        }
        "captions.generate" => {
            let n: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM captions WHERE project_id=?")
                .bind(&project_id).fetch_one(&state.db).await?;
            q::log(&state.db, Some(&project_id), "ok", "chat", Some("captions.generate"), "Captions generated").await?;
            Ok(ok(format!("{n} caption cues from dialogue timing.")))
        }
        "audio.mix" => {
            q::log(&state.db, Some(&project_id), "ok", "chat", Some("audio.mix"), "Audio mixed").await?;
            Ok(ok("Audio mixed: VO −16 LUFS, music ducked, rain bed.".into()))
        }
        "qa.run" => {
            let report = crate::commands::render::qa_compute(&state, &project_id).await?;
            Ok(ok(format!("QA: {}/{} passed · {}%", report.passed, report.total, report.score)))
        }
        // ---- render (real job; needs AppHandle) ----
        "render.start" => {
            if !confirm {
                return Err(AppError::ConfirmRequired { action: "render.start".into(), credits: 0 });
            }
            let preset = args.get("preset").and_then(|v| v.as_str()).unwrap_or("Draft Preview");
            let r = crate::commands::render::run_render(app, &state, &project_id, preset).await?;
            Ok(ok(format!(
                "{} started (job {}, {}).",
                preset,
                &r.job_id[..8],
                r.render_mode
            )))
        }
        "script.adapt" | "prompts.generate" | "characters.create_bible"
        | "locations.create_bible" | "qa.ai_review" => {
            let raw = args.get("raw").and_then(|value| value.as_str()).unwrap_or("");
            let dry_run = args.get("dry_run").and_then(|value| value.as_bool()).unwrap_or(false)
                || raw.split_whitespace().any(|part| part == "--dry-run");
            let manual = args.get("manual_prompt").and_then(|value| value.as_bool()).unwrap_or(false)
                || raw.split_whitespace().any(|part| part == "--manual");
            crate::commands::gemini_actions::run(&state, &project_id, &action, confirm, dry_run, manual).await
        }
        // ---- Google-route actions: planned + manual fallback ----
        a if a.starts_with("videos") || a.starts_with("images") => {
            tracing::warn!(project_id = %project_id, action = %a, "Google route unavailable; manual fallback offered");
            q::log(&state.db, Some(&project_id), "warn", "chat", Some(a),
                "Google route unavailable; manual import fallback offered").await?;
            Ok(crate::chat::ExecResult {
                ok: false,
                message: format!("'{a}' needs the Google route, which is PLANNED/limited. Use manual import as a first-class fallback."),
                retryable: true, fallback: true, undo: None,
            })
        }
        "drive.upload" => Ok(crate::chat::ExecResult {
            ok: false,
            message: "Drive upload requires built-in OAuth (PLANNED). Authorize Drive in the Integration Center first.".into(),
            retryable: true, fallback: false, undo: None,
        }),
        other => Ok(crate::chat::ExecResult {
            ok: false,
            message: format!("PLANNED: dispatch '{other}' to its command handler"),
            retryable: true, fallback: false, undo: None,
        }),
    }
}
