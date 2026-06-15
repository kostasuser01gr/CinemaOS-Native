// commands::debug — export a redacted local debug bundle (Phase E).
//
// SECURITY invariants:
//   - Never writes API keys (AIza*) to bundle.
//   - Never writes OAuth tokens (ya29.*, refresh_token values) to bundle.
//   - Any token-shaped string in logs is overwritten with [REDACTED].
//   - Only includes metadata (counts, statuses, versions) — no user media.

use crate::credentials::CredentialStore;
use crate::db::queries as q;
use crate::error::{AppError, AppResult};
use crate::state::AppState;
use serde::{Deserialize, Serialize};
use serde_json::{Map, Value};
use sqlx::Row;
use std::path::PathBuf;
use tauri::State;

// ---------------------------------------------------------------------------
// Public types
// ---------------------------------------------------------------------------

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DebugBundleResult {
    pub bundle_path: String,
    pub included: Vec<String>,
    pub table_counts: Value,
    pub env_versions: Value,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct LiveAcceptanceStatus {
    pub ready: bool,
    pub requires_confirm: bool,
    pub blockers: Vec<String>,
    pub description: String,
}

// ---------------------------------------------------------------------------
// Token redaction helpers
// ---------------------------------------------------------------------------

const TOKEN_PATTERNS: &[&str] = &["ya29.", "AIza", "1//0", "access_token", "refresh_token"];

fn redact(s: &str) -> String {
    let mut out = s.to_string();
    for pat in TOKEN_PATTERNS {
        while let Some(idx) = out.find(pat) {
            let end = (idx + pat.len() + 80).min(out.len());
            out.replace_range(idx..end, "[REDACTED]");
        }
    }
    out
}

fn has_token(s: &str) -> bool {
    TOKEN_PATTERNS.iter().any(|p| s.contains(p))
}

// ---------------------------------------------------------------------------
// export_debug_bundle
// ---------------------------------------------------------------------------

#[tauri::command]
pub async fn export_debug_bundle(state: State<'_, AppState>) -> AppResult<DebugBundleResult> {
    let db = &state.db;
    let storage_root = &state.storage_root;

    let ts = chrono::Utc::now().format("%Y%m%d_%H%M%S").to_string();
    let bundle_dir: PathBuf = storage_root.join("debug").join(format!("debug_{ts}"));
    std::fs::create_dir_all(&bundle_dir)
        .map_err(|e| AppError::Other(format!("create bundle dir: {e}")))?;

    let mut included: Vec<String> = Vec::new();

    // ── 1. app_logs.json ────────────────────────────────────────────────────
    let log_rows = sqlx::query(
        "SELECT ts, level, source, command, msg FROM command_logs ORDER BY rowid DESC LIMIT 200",
    )
    .fetch_all(db)
    .await
    .unwrap_or_default();

    let log_values: Vec<Value> = log_rows
        .iter()
        .map(|r| {
            serde_json::json!({
                "ts":      r.try_get::<String, _>("ts").unwrap_or_default(),
                "level":   r.try_get::<String, _>("level").unwrap_or_default(),
                "source":  r.try_get::<String, _>("source").unwrap_or_default(),
                "command": r.try_get::<Option<String>, _>("command").unwrap_or(None),
                "msg":     redact(&r.try_get::<Option<String>, _>("msg")
                               .unwrap_or(None).unwrap_or_default()),
            })
        })
        .collect();

    let logs_json = serde_json::to_string_pretty(&log_values).unwrap_or_default();
    let logs_content = if has_token(&logs_json) {
        "[REDACTED — token pattern detected in logs]".to_string()
    } else {
        logs_json
    };
    write_section(&bundle_dir, "app_logs.json", &logs_content)?;
    included.push("app_logs.json".into());

    // ── 2. table_counts.json ────────────────────────────────────────────────
    let tables = [
        "projects",
        "scenes",
        "shots",
        "assets",
        "timeline_items",
        "captions",
        "render_jobs",
        "qa_checks",
        "agent_runs",
        "workflow_nodes",
        "delivery_packs",
        "command_logs",
        "quota_events",
        "security_audits",
    ];
    let mut counts = Map::new();
    for t in &tables {
        let n: i64 = sqlx::query_scalar(&format!("SELECT COUNT(*) FROM {t}"))
            .fetch_one(db)
            .await
            .unwrap_or(0);
        counts.insert(t.to_string(), Value::Number(n.into()));
    }
    let counts_val = Value::Object(counts.clone());
    write_section(
        &bundle_dir,
        "table_counts.json",
        &serde_json::to_string_pretty(&counts_val).unwrap_or_default(),
    )?;
    included.push("table_counts.json".into());

    // ── 3. qa_report.json ───────────────────────────────────────────────────
    let latest_run: Option<String> =
        sqlx::query_scalar("SELECT run_id FROM qa_checks ORDER BY at DESC LIMIT 1")
            .fetch_optional(db)
            .await
            .unwrap_or(None)
            .flatten();

    let qa_rows = if let Some(ref rid) = latest_run {
        sqlx::query(
            "SELECT check_id, label, ok, detail FROM qa_checks WHERE run_id = ? ORDER BY at",
        )
        .bind(rid)
        .fetch_all(db)
        .await
        .unwrap_or_default()
    } else {
        vec![]
    };

    let qa_values: Vec<Value> = qa_rows
        .iter()
        .map(|r| {
            serde_json::json!({
                "check_id": r.try_get::<String, _>("check_id").unwrap_or_default(),
                "label":    r.try_get::<String, _>("label").unwrap_or_default(),
                "ok":       r.try_get::<bool, _>("ok").unwrap_or(false),
                "detail":   redact(&r.try_get::<String, _>("detail").unwrap_or_default()),
            })
        })
        .collect();

    let qa_str = serde_json::to_string_pretty(&qa_values).unwrap_or_default();
    if !has_token(&qa_str) {
        write_section(&bundle_dir, "qa_report.json", &qa_str)?;
        included.push("qa_report.json".into());
    }

    // ── 4. security_audit.json ──────────────────────────────────────────────
    let sec_findings: Option<String> = sqlx::query_scalar(
        "SELECT findings_json FROM security_audits ORDER BY created_at DESC LIMIT 1",
    )
    .fetch_optional(db)
    .await
    .unwrap_or(None)
    .flatten();

    let sec_str = redact(sec_findings.as_deref().unwrap_or("[]"));
    if !has_token(&sec_str) {
        write_section(&bundle_dir, "security_audit.json", &sec_str)?;
        included.push("security_audit.json".into());
    }

    // ── 5. cost_audit.json ──────────────────────────────────────────────────
    let quota_rows =
        sqlx::query("SELECT route, kind, credits, ts FROM quota_events ORDER BY ts DESC LIMIT 200")
            .fetch_all(db)
            .await
            .unwrap_or_default();

    let quota_vals: Vec<Value> = quota_rows
        .iter()
        .map(|r| {
            serde_json::json!({
                "route":   r.try_get::<String, _>("route").unwrap_or_default(),
                "kind":    r.try_get::<String, _>("kind").unwrap_or_default(),
                "credits": r.try_get::<i64, _>("credits").unwrap_or(0),
                "ts":      r.try_get::<String, _>("ts").unwrap_or_default(),
            })
        })
        .collect();

    write_section(
        &bundle_dir,
        "cost_audit.json",
        &serde_json::to_string_pretty(&quota_vals).unwrap_or_default(),
    )?;
    included.push("cost_audit.json".into());

    // ── 6. workflow_nodes.json ───────────────────────────────────────────────
    let node_rows =
        sqlx::query("SELECT kind, label, status, next_action FROM workflow_nodes ORDER BY id")
            .fetch_all(db)
            .await
            .unwrap_or_default();

    let node_vals: Vec<Value> = node_rows
        .iter()
        .map(|r| {
            serde_json::json!({
                "kind":        r.try_get::<String, _>("kind").unwrap_or_default(),
                "label":       r.try_get::<String, _>("label").unwrap_or_default(),
                "status":      r.try_get::<String, _>("status").unwrap_or_default(),
                "next_action": r.try_get::<Option<String>, _>("next_action").unwrap_or(None),
            })
        })
        .collect();

    write_section(
        &bundle_dir,
        "workflow_nodes.json",
        &serde_json::to_string_pretty(&node_vals).unwrap_or_default(),
    )?;
    included.push("workflow_nodes.json".into());

    // ── 7. delivery_status.json ─────────────────────────────────────────────
    let delivery_row = sqlx::query(
        "SELECT id, version, drive_upload_status, verified_at, share_link
         FROM delivery_packs ORDER BY created_at DESC LIMIT 1",
    )
    .fetch_optional(db)
    .await
    .unwrap_or(None);

    let delivery_val = match delivery_row {
        Some(r) => serde_json::json!({
            "latest_pack_id":     r.try_get::<String, _>("id").unwrap_or_default(),
            "version":            r.try_get::<Option<String>, _>("version").unwrap_or(None),
            "drive_upload_status": r.try_get::<String, _>("drive_upload_status").unwrap_or_default(),
            "verified_at":        r.try_get::<Option<String>, _>("verified_at").unwrap_or(None),
            "share_link":         r.try_get::<Option<String>, _>("share_link").unwrap_or(None),
        }),
        None => Value::Null,
    };

    let delivery_str = serde_json::to_string_pretty(&delivery_val).unwrap_or_default();
    if !has_token(&delivery_str) {
        write_section(&bundle_dir, "delivery_status.json", &delivery_str)?;
        included.push("delivery_status.json".into());
    }

    // ── 8. env_versions.json ────────────────────────────────────────────────
    let env_versions = serde_json::json!({
        "cinemaos_version": env!("CARGO_PKG_VERSION"),
        "rust":   std::env::var("RUSTC_VERSION").unwrap_or_else(|_| "unknown".into()),
        "os":     std::env::consts::OS,
        "arch":   std::env::consts::ARCH,
        "tauri":  "2.x",
        "db_mode": "SQLite WAL",
        "keychain_service": "com.cinemaos.native",
    });

    write_section(
        &bundle_dir,
        "env_versions.json",
        &serde_json::to_string_pretty(&env_versions).unwrap_or_default(),
    )?;
    included.push("env_versions.json".into());

    // ── 9. REDACTION_NOTE.txt ───────────────────────────────────────────────
    let note = concat!(
        "CinemaOS Native — Debug Bundle\n",
        "\n",
        "Excluded from this bundle:\n",
        "  - Gemini API key (macOS Keychain only, never written to disk)\n",
        "  - Google Drive OAuth refresh token (Keychain only)\n",
        "  - Drive access token (in-memory only, never persisted)\n",
        "  - Raw OAuth codes\n",
        "  - User private media files\n",
        "\n",
        "Any token-shaped strings (AIza*, ya29.*, 1//0*) in logs are\n",
        "replaced with [REDACTED] before being written to this bundle.\n",
    );
    write_section(&bundle_dir, "REDACTION_NOTE.txt", note)?;
    included.push("REDACTION_NOTE.txt".into());

    // ── Log + return ────────────────────────────────────────────────────────
    let bundle_path = bundle_dir.to_str().unwrap_or("").to_string();

    q::log(
        db,
        None,
        "ok",
        "debug",
        Some("debug.bundle"),
        &format!(
            "Debug bundle exported: {} ({} sections)",
            bundle_path,
            included.len()
        ),
    )
    .await?;

    Ok(DebugBundleResult {
        bundle_path,
        included,
        table_counts: Value::Object(counts),
        env_versions,
    })
}

// ---------------------------------------------------------------------------
// live_gemini_check — readiness probe (no live API call)
// ---------------------------------------------------------------------------

#[tauri::command]
pub async fn live_gemini_check(_state: State<'_, AppState>) -> AppResult<LiveAcceptanceStatus> {
    let creds = CredentialStore::default();
    let key_exists = creds.exists();
    let mut blockers: Vec<String> = Vec::new();

    if !key_exists {
        blockers.push("Gemini key not saved in macOS Keychain".into());
    }

    Ok(LiveAcceptanceStatus {
        ready: blockers.is_empty(),
        requires_confirm: true,
        blockers,
        description: "Run: npm run live:gemini -- --confirm".into(),
    })
}

// ---------------------------------------------------------------------------
// live_drive_check — readiness probe (no live API call)
// ---------------------------------------------------------------------------

#[tauri::command]
pub async fn live_drive_check(_state: State<'_, AppState>) -> AppResult<LiveAcceptanceStatus> {
    let creds = CredentialStore::default();
    let token_exists = creds.drive_token_exists();
    let mut blockers: Vec<String> = Vec::new();

    if !token_exists {
        blockers.push("Drive not connected — use Delivery Center → Connect Drive first".into());
    }

    Ok(LiveAcceptanceStatus {
        ready: token_exists,
        requires_confirm: true,
        blockers,
        description: "Run: npm run live:drive -- --confirm".into(),
    })
}

// ---------------------------------------------------------------------------
// Internal helpers
// ---------------------------------------------------------------------------

fn write_section(dir: &PathBuf, filename: &str, content: &str) -> AppResult<()> {
    std::fs::write(dir.join(filename), content)
        .map_err(|e| AppError::Other(format!("write {filename}: {e}")))
}
