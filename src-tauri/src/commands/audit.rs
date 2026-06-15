// commands::audit — security and cost audits for CinemaOS (Phase C).
// audit_security: scans DB and env for leaked API keys/tokens.
// audit_cost: analyses quota_events and shots for credit exposure.
// Both commands are read-only audit passes — no API calls, no credit spending.

use crate::db::queries as q;
use crate::error::AppResult;
use crate::state::AppState;
use serde::{Deserialize, Serialize};
use tauri::State;

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SecurityFinding {
    pub check: String,
    pub passed: bool,
    pub severity: String, // "error" | "warning" | "info"
    pub detail: String,
    pub fix_suggestion: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SecurityAuditResult {
    pub audit_id: String,
    pub passed: bool,
    pub checks_total: usize,
    pub checks_passed: usize,
    pub findings: Vec<SecurityFinding>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct RouteDistribution {
    pub route: String,
    pub count: i64,
    pub estimated_credits: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CostAuditResult {
    pub audit_id: String,
    pub project_id: String,
    pub estimated_credits: i64,
    pub confirmed_credits: i64,
    pub failed_credits: i64,
    pub budget_credits: Option<i64>,
    pub remaining_budget: Option<i64>,
    pub regen_count: i64,
    pub route_distribution: Vec<RouteDistribution>,
    pub high_risk_actions: Vec<String>,
    pub recommendations: Vec<String>,
}

// ---------------------------------------------------------------------------
// audit_security
// ---------------------------------------------------------------------------

#[tauri::command]
pub async fn audit_security(
    state: State<'_, AppState>,
    project_id: Option<String>,
) -> AppResult<SecurityAuditResult> {
    audit_security_inner(&state.db, project_id.as_deref()).await
}

pub async fn audit_security_inner(
    db: &sqlx::SqlitePool,
    project_id: Option<&str>,
) -> AppResult<SecurityAuditResult> {
    let mut findings: Vec<SecurityFinding> = Vec::new();

    // Check 1: no key-like strings in command_logs
    let logs_leak: i64 =
        sqlx::query_scalar("SELECT COUNT(*) FROM command_logs WHERE msg LIKE '%AIza%'")
            .fetch_one(db)
            .await
            .unwrap_or(0);
    findings.push(SecurityFinding {
        check: "key_not_in_command_logs".into(),
        passed: logs_leak == 0,
        severity: if logs_leak > 0 { "error" } else { "info" }.into(),
        detail: if logs_leak == 0 {
            "No API key pattern found in command_logs".into()
        } else {
            format!("{logs_leak} row(s) in command_logs contain a potential API key")
        },
        fix_suggestion: if logs_leak > 0 {
            Some("Rotate the Gemini key immediately and clear the affected log rows".into())
        } else {
            None
        },
    });

    // Check 2: no key-like strings in agent_runs
    let agent_leak: i64 = sqlx::query_scalar(
        "SELECT COUNT(*) FROM agent_runs
         WHERE output_json LIKE '%AIza%' OR input_json LIKE '%AIza%'",
    )
    .fetch_one(db)
    .await
    .unwrap_or(0);
    findings.push(SecurityFinding {
        check: "key_not_in_agent_runs".into(),
        passed: agent_leak == 0,
        severity: if agent_leak > 0 { "error" } else { "info" }.into(),
        detail: if agent_leak == 0 {
            "No API key pattern found in agent_runs".into()
        } else {
            format!("{agent_leak} agent_run(s) contain a potential API key")
        },
        fix_suggestion: if agent_leak > 0 {
            Some("Audit and clear the affected agent_run rows".into())
        } else {
            None
        },
    });

    // Check 3: no key-like strings in render_jobs probe_json
    let render_leak: i64 =
        sqlx::query_scalar("SELECT COUNT(*) FROM render_jobs WHERE probe_json LIKE '%AIza%'")
            .fetch_one(db)
            .await
            .unwrap_or(0);
    findings.push(SecurityFinding {
        check: "key_not_in_render_jobs".into(),
        passed: render_leak == 0,
        severity: if render_leak > 0 { "error" } else { "info" }.into(),
        detail: if render_leak == 0 {
            "No API key pattern found in render_jobs".into()
        } else {
            format!("{render_leak} render_job(s) contain a potential API key")
        },
        fix_suggestion: None,
    });

    // Check 4: GEMINI_API_KEY env var not exposed
    let env_exposed = std::env::var("GEMINI_API_KEY")
        .ok()
        .as_deref()
        .map(|k| k.starts_with("AIza"))
        .unwrap_or(false);
    findings.push(SecurityFinding {
        check: "env_key_absent".into(),
        passed: !env_exposed,
        severity: if env_exposed { "warning" } else { "info" }.into(),
        detail: if env_exposed {
            "GEMINI_API_KEY env var is set — key stored outside macOS Keychain".into()
        } else {
            "GEMINI_API_KEY env var not set (key in Keychain only)".into()
        },
        fix_suggestion: if env_exposed {
            Some("Remove GEMINI_API_KEY from environment; use Keychain storage only".into())
        } else {
            None
        },
    });

    // Check 5: Drive tokens absent from delivery_packs
    let drive_raw: i64 = sqlx::query_scalar(
        "SELECT COUNT(*) FROM delivery_packs WHERE drive_link LIKE '%access_token=%'",
    )
    .fetch_one(db)
    .await
    .unwrap_or(0);
    findings.push(SecurityFinding {
        check: "drive_tokens_absent".into(),
        passed: drive_raw == 0,
        severity: if drive_raw > 0 { "error" } else { "info" }.into(),
        detail: if drive_raw == 0 {
            "No raw OAuth tokens found in delivery_packs".into()
        } else {
            format!("{drive_raw} delivery_pack(s) contain raw OAuth token in drive_link")
        },
        fix_suggestion: if drive_raw > 0 {
            Some("Remove raw OAuth tokens from drive_link — store only the folder URL".into())
        } else {
            None
        },
    });

    // Check 6: qa_checks detail column clean
    let qa_leak: i64 =
        sqlx::query_scalar("SELECT COUNT(*) FROM qa_checks WHERE detail LIKE '%AIza%'")
            .fetch_one(db)
            .await
            .unwrap_or(0);
    findings.push(SecurityFinding {
        check: "key_not_in_qa_checks".into(),
        passed: qa_leak == 0,
        severity: if qa_leak > 0 { "error" } else { "info" }.into(),
        detail: if qa_leak == 0 {
            "No API key pattern found in qa_checks".into()
        } else {
            format!("{qa_leak} qa_check(s) contain a potential API key in detail")
        },
        fix_suggestion: None,
    });

    // ---- Phase D: Drive token checks ----

    // Check 7: no Drive access token pattern (ya29.) in command_logs
    let drive_log_leak: i64 =
        sqlx::query_scalar("SELECT COUNT(*) FROM command_logs WHERE msg LIKE '%ya29.%'")
            .fetch_one(db)
            .await
            .unwrap_or(0);
    findings.push(SecurityFinding {
        check: "drive_token_not_in_command_logs".into(),
        passed: drive_log_leak == 0,
        severity: if drive_log_leak > 0 { "error" } else { "info" }.into(),
        detail: if drive_log_leak == 0 {
            "No Drive access token pattern found in command_logs".into()
        } else {
            format!(
                "{drive_log_leak} log row(s) may contain a Drive access token — rotate immediately"
            )
        },
        fix_suggestion: if drive_log_leak > 0 {
            Some("Clear affected log rows and rotate Drive OAuth tokens".into())
        } else {
            None
        },
    });

    // Check 8: no Drive access token in delivery_packs share_link or drive_link
    let drive_pack_leak: i64 = sqlx::query_scalar(
        "SELECT COUNT(*) FROM delivery_packs
         WHERE (share_link LIKE '%ya29.%' OR drive_link LIKE '%ya29.%'
                OR share_link LIKE '%access_token%' OR drive_link LIKE '%access_token%')",
    )
    .fetch_one(db)
    .await
    .unwrap_or(0);
    findings.push(SecurityFinding {
        check: "drive_token_not_in_delivery_packs".into(),
        passed: drive_pack_leak == 0,
        severity: if drive_pack_leak > 0 { "error" } else { "info" }.into(),
        detail: if drive_pack_leak == 0 {
            "No Drive token pattern found in delivery_packs".into()
        } else {
            format!("{drive_pack_leak} delivery_pack(s) may contain a raw Drive token in share_link/drive_link")
        },
        fix_suggestion: if drive_pack_leak > 0 {
            Some("Remove raw tokens from delivery_pack URLs — store only the public share link".into())
        } else {
            None
        },
    });

    // Check 9: drive_oauth_meta contains no token data (only email/scopes/connected_at)
    let meta_token_leak: i64 = sqlx::query_scalar(
        "SELECT COUNT(*) FROM drive_oauth_meta
         WHERE (email LIKE '%ya29.%' OR scopes LIKE '%ya29.%')",
    )
    .fetch_one(db)
    .await
    .unwrap_or(0);
    findings.push(SecurityFinding {
        check: "drive_oauth_meta_clean".into(),
        passed: meta_token_leak == 0,
        severity: if meta_token_leak > 0 { "error" } else { "info" }.into(),
        detail: if meta_token_leak == 0 {
            "drive_oauth_meta contains no token data (email/scopes only)".into()
        } else {
            "drive_oauth_meta may contain a raw token — database should store email/scopes only"
                .into()
        },
        fix_suggestion: if meta_token_leak > 0 {
            Some("Clear drive_oauth_meta and reconnect Drive OAuth".into())
        } else {
            None
        },
    });

    let checks_total = findings.len();
    let checks_passed = findings.iter().filter(|f| f.passed).count();
    let overall_passed = checks_passed == checks_total;

    let audit_id = uuid::Uuid::new_v4().to_string();
    let now = chrono::Utc::now().to_rfc3339();

    // Persist to security_audits table
    let findings_json = serde_json::to_string(&findings).ok();
    sqlx::query(
        "INSERT INTO security_audits
         (id, project_id, passed, checks_total, checks_passed, findings_json, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)",
    )
    .bind(&audit_id)
    .bind(project_id)
    .bind(overall_passed as i64)
    .bind(checks_total as i64)
    .bind(checks_passed as i64)
    .bind(&findings_json)
    .bind(&now)
    .execute(db)
    .await?;

    q::log(
        db,
        project_id,
        if overall_passed { "ok" } else { "warn" },
        "audit_security",
        Some("audit.security"),
        &format!(
            "Security audit: {checks_passed}/{checks_total} checks passed{}",
            if overall_passed {
                ""
            } else {
                " — review findings"
            }
        ),
    )
    .await?;

    Ok(SecurityAuditResult {
        audit_id,
        passed: overall_passed,
        checks_total,
        checks_passed,
        findings,
    })
}

// ---------------------------------------------------------------------------
// audit_cost
// ---------------------------------------------------------------------------

#[tauri::command]
pub async fn audit_cost(
    state: State<'_, AppState>,
    project_id: String,
) -> AppResult<CostAuditResult> {
    audit_cost_inner(&state.db, &project_id).await
}

pub async fn audit_cost_inner(
    db: &sqlx::SqlitePool,
    project_id: &str,
) -> AppResult<CostAuditResult> {
    let confirmed: i64 = sqlx::query_scalar(
        "SELECT COALESCE(SUM(credits), 0) FROM quota_events
         WHERE project_id = ? AND kind = 'confirmed'",
    )
    .bind(project_id)
    .fetch_one(db)
    .await
    .unwrap_or(0);

    let estimated: i64 = sqlx::query_scalar(
        "SELECT COALESCE(SUM(credits), 0) FROM quota_events
         WHERE project_id = ? AND kind = 'estimate'",
    )
    .bind(project_id)
    .fetch_one(db)
    .await
    .unwrap_or(0);

    let failed: i64 = sqlx::query_scalar(
        "SELECT COALESCE(SUM(credits), 0) FROM quota_events
         WHERE project_id = ? AND kind = 'failed'",
    )
    .bind(project_id)
    .fetch_one(db)
    .await
    .unwrap_or(0);

    let budget: Option<i64> =
        sqlx::query_scalar("SELECT budget_credits FROM projects WHERE id = ?")
            .bind(project_id)
            .fetch_optional(db)
            .await
            .unwrap_or(None)
            .flatten();

    let remaining = budget.map(|b| b - confirmed);

    let regen_count: i64 =
        sqlx::query_scalar("SELECT COALESCE(SUM(regen_count), 0) FROM shots WHERE project_id = ?")
            .bind(project_id)
            .fetch_one(db)
            .await
            .unwrap_or(0);

    let route_rows: Vec<(String, i64)> = sqlx::query_as(
        "SELECT route, COUNT(*) FROM shots WHERE project_id = ?
         GROUP BY route ORDER BY COUNT(*) DESC",
    )
    .bind(project_id)
    .fetch_all(db)
    .await
    .unwrap_or_default();

    let route_distribution: Vec<RouteDistribution> = route_rows
        .into_iter()
        .map(|(route, count)| {
            let credits_per: i64 = match route.as_str() {
                "veo" => 6,
                "image" => 1,
                _ => 0,
            };
            RouteDistribution {
                estimated_credits: count * credits_per,
                route,
                count,
            }
        })
        .collect();

    let veo_planned: i64 = sqlx::query_scalar(
        "SELECT COUNT(*) FROM shots
         WHERE project_id = ? AND route = 'veo' AND status IN ('planned','queued')",
    )
    .bind(project_id)
    .fetch_one(db)
    .await
    .unwrap_or(0);

    let mut high_risk_actions: Vec<String> = Vec::new();
    if veo_planned > 0 {
        high_risk_actions.push(format!(
            "{veo_planned} Veo shot(s) planned/queued ({} estimated credits)",
            veo_planned * 6
        ));
    }
    if regen_count > 5 {
        high_risk_actions.push(format!(
            "High regen count: {regen_count} total regenerations"
        ));
    }

    let mut recommendations: Vec<String> = Vec::new();
    if let Some(rem) = remaining {
        if rem < 100 {
            recommendations.push(format!(
                "Budget low: {rem} credits remaining — review Veo shots before generating"
            ));
        }
    }
    if failed > 0 {
        recommendations.push(format!(
            "{failed} failed-credit event(s) — check generation error logs"
        ));
    }
    if estimated == 0 && confirmed == 0 {
        recommendations
            .push("No quota events logged yet — run generation to start tracking".into());
    }

    let audit_id = uuid::Uuid::new_v4().to_string();
    let now = chrono::Utc::now().to_rfc3339();

    q::log(
        db,
        Some(project_id),
        "info",
        "audit_cost",
        Some("audit.cost"),
        &format!(
            "Cost audit: confirmed={confirmed}, estimated={estimated}, budget={budget:?}, remaining={remaining:?}"
        ),
    )
    .await?;

    // Record a zero-credit audit event so it appears in quota_events
    sqlx::query(
        "INSERT INTO quota_events (project_id, ts, route, kind, shot_id, credits, note)
         VALUES (?, ?, 'audit', 'audit', NULL, 0, ?)",
    )
    .bind(project_id)
    .bind(&now)
    .bind(format!("audit_id={audit_id}"))
    .execute(db)
    .await
    .ok();

    Ok(CostAuditResult {
        audit_id,
        project_id: project_id.to_string(),
        estimated_credits: estimated,
        confirmed_credits: confirmed,
        failed_credits: failed,
        budget_credits: budget,
        remaining_budget: remaining,
        regen_count,
        route_distribution,
        high_risk_actions,
        recommendations,
    })
}
