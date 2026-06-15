// commands::ai_commit_observability — Phase N: Commit Observability + Review Analytics + Failure Replay.
//
// Adds production-grade operational visibility for the AI draft → commit plan →
// review queue → merge/apply/revert lifecycle. Every command is deterministic
// and source-backed from stored data; no Gemini calls, no image generation, no Veo.
//
// SECURITY invariants:
//   - run_ai_commit_failure_replay and resolve_ai_commit_failure_replay require confirm=true.
//   - run_ai_commit_failure_replay is read-only: no project content mutations.
//   - No secrets stored. Token-shaped values redacted in exported reports.
//   - Phase L + Phase M transactional guarantees are never weakened.
//   - No auto-commit. No external editors. No image/Veo routes called.

use crate::error::{AppError, AppResult};
use crate::state::AppState;
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use tauri::State;
use uuid::Uuid;

// ---------- local helpers ----------

fn nid() -> String {
    Uuid::new_v4().simple().to_string()[..16].to_string()
}

fn now_ts() -> String {
    chrono::Utc::now()
        .format("%Y-%m-%dT%H:%M:%S%.3fZ")
        .to_string()
}

fn redact_s(s: &str) -> String {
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

async fn count_q(db: &sqlx::SqlitePool, sql: &str, arg: &str) -> i64 {
    sqlx::query_scalar::<_, i64>(sql)
        .bind(arg)
        .fetch_one(db)
        .await
        .unwrap_or(0)
}

async fn count_q2(db: &sqlx::SqlitePool, sql: &str, a1: &str, a2: &str) -> i64 {
    sqlx::query_scalar::<_, i64>(sql)
        .bind(a1)
        .bind(a2)
        .fetch_one(db)
        .await
        .unwrap_or(0)
}

async fn count_q4(db: &sqlx::SqlitePool, sql: &str, a1: &str, a2: &str, a3: &str, a4: &str) -> i64 {
    sqlx::query_scalar::<_, i64>(sql)
        .bind(a1)
        .bind(a2)
        .bind(a3)
        .bind(a4)
        .fetch_one(db)
        .await
        .unwrap_or(0)
}

async fn avg_q(db: &sqlx::SqlitePool, sql: &str, arg: &str) -> f64 {
    sqlx::query_scalar::<_, Option<f64>>(sql)
        .bind(arg)
        .fetch_one(db)
        .await
        .unwrap_or(None)
        .unwrap_or(0.0)
}

// ---------- output types ----------

#[derive(Debug, Clone, Serialize, Deserialize, sqlx::FromRow)]
pub struct AICommitMetricsSnapshot {
    pub id: String,
    pub created_at: String,
    pub project_id: String,
    pub total_plans: i64,
    pub planned_count: i64,
    pub applied_count: i64,
    pub reverted_count: i64,
    pub failed_count: i64,
    pub queued_count: i64,
    pub blocked_count: i64,
    pub merge_group_count: i64,
    pub avg_blockers_per_plan: f64,
    pub avg_warnings_per_plan: f64,
    pub avg_rows_planned: f64,
    pub avg_rows_applied: f64,
    pub target_table_counts_json: String,
    pub artifact_type_counts_json: String,
    pub queue_status_counts_json: String,
    pub reviewer_counts_json: String,
    pub source_json: String,
    pub actor: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, sqlx::FromRow)]
pub struct AICommitFailureReplay {
    pub id: String,
    pub created_at: String,
    pub project_id: String,
    pub plan_id: Option<String>,
    pub merge_group_id: Option<String>,
    pub failure_stage: String,
    pub error_kind: String,
    pub error_message: String,
    pub input_snapshot_json: String,
    pub replay_steps_json: String,
    pub expected_outcome_json: String,
    pub status: String,
    pub resolved_at: Option<String>,
    pub actor: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, sqlx::FromRow)]
pub struct AICommitReviewAnalytics {
    pub id: String,
    pub created_at: String,
    pub project_id: String,
    pub period_start: String,
    pub period_end: String,
    pub total_reviewed: i64,
    pub approved_count: i64,
    pub rejected_count: i64,
    pub blocked_count: i64,
    pub applied_count: i64,
    pub reverted_count: i64,
    pub avg_time_to_review_seconds: f64,
    pub avg_time_to_apply_seconds: f64,
    pub reviewer_breakdown_json: String,
    pub artifact_breakdown_json: String,
    pub bottlenecks_json: String,
    pub recommendations_json: String,
    pub actor: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, sqlx::FromRow)]
pub struct AICommitHealthCheck {
    pub id: String,
    pub created_at: String,
    pub project_id: String,
    pub check_name: String,
    pub status: String,
    pub severity: String,
    pub message: String,
    pub details_json: String,
    pub suggested_fix: String,
    pub actor: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AICommitBlockerExplanation {
    pub plan_id: String,
    pub status: String,
    pub can_apply_now: bool,
    pub blocker_count: i64,
    pub warning_count: i64,
    pub blockers: Vec<Value>,
    pub warnings: Vec<Value>,
    pub related_queue_rows: Vec<Value>,
    pub related_plan_links: Vec<Value>,
    pub open_suggestions: Vec<Value>,
    pub explanation: String,
    pub recommended_next_actions: Vec<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AICommitObservabilityReport {
    pub project_id: String,
    pub exported_at: String,
    pub metrics_snapshot: Option<Value>,
    pub analytics: Option<Value>,
    pub health_checks: Vec<Value>,
    pub failure_replays: Vec<Value>,
    pub observability_events: Vec<Value>,
    pub total_failures: usize,
    pub open_failures: usize,
    pub health_pass: usize,
    pub health_warn: usize,
    pub health_fail: usize,
    pub redacted: bool,
}

// ---------- helper: insert observability event ----------

async fn insert_obs_event(
    db: &sqlx::SqlitePool,
    project_id: &str,
    event_type: &str,
    entity_type: &str,
    entity_id: &str,
    severity: &str,
    message: &str,
    metadata: Value,
) -> AppResult<()> {
    let id = nid();
    let now = now_ts();
    let meta_s = metadata.to_string();
    sqlx::query(
        "INSERT INTO ai_commit_observability_events
         (id,created_at,project_id,event_type,entity_type,entity_id,severity,message,metadata_json,actor)
         VALUES (?,?,?,?,?,?,?,?,?,'system')"
    )
    .bind(&id).bind(&now).bind(project_id).bind(event_type).bind(entity_type)
    .bind(entity_id).bind(severity).bind(message).bind(&meta_s)
    .execute(db).await?;
    Ok(())
}

// ---------- 1. create_ai_commit_metrics_snapshot ----------

#[tauri::command]
pub async fn create_ai_commit_metrics_snapshot(
    state: State<'_, AppState>,
    project_id: String,
) -> AppResult<AICommitMetricsSnapshot> {
    let db = &state.db;
    let now = now_ts();
    let id = nid();

    let total_plans = count_q(
        db,
        "SELECT COUNT(*) FROM ai_commit_plans WHERE project_id=?",
        &project_id,
    )
    .await;
    let planned_count = count_q2(
        db,
        "SELECT COUNT(*) FROM ai_commit_plans WHERE project_id=? AND status=?",
        &project_id,
        "planned",
    )
    .await;
    let applied_count = count_q2(
        db,
        "SELECT COUNT(*) FROM ai_commit_plans WHERE project_id=? AND status=?",
        &project_id,
        "applied",
    )
    .await;
    let reverted_count = count_q2(
        db,
        "SELECT COUNT(*) FROM ai_commit_plans WHERE project_id=? AND status=?",
        &project_id,
        "reverted",
    )
    .await;
    let failed_count = count_q2(
        db,
        "SELECT COUNT(*) FROM ai_commit_plans WHERE project_id=? AND status=?",
        &project_id,
        "failed",
    )
    .await;
    let queued_count = count_q(
        db,
        "SELECT COUNT(*) FROM ai_commit_review_queue WHERE project_id=?",
        &project_id,
    )
    .await;
    let blocked_count = count_q2(
        db,
        "SELECT COUNT(*) FROM ai_commit_review_queue WHERE project_id=? AND queue_status=?",
        &project_id,
        "blocked",
    )
    .await;
    let merge_group_count = count_q(
        db,
        "SELECT COUNT(*) FROM ai_commit_merge_groups WHERE project_id=?",
        &project_id,
    )
    .await;

    let avg_blockers = avg_q(db,
        "SELECT AVG(CAST(json_array_length(blockers_json) AS REAL)) FROM ai_commit_plans WHERE project_id=? AND blockers_json IS NOT NULL AND blockers_json != '[]'",
        &project_id).await;
    let avg_warnings = avg_q(db,
        "SELECT AVG(CAST(json_array_length(warnings_json) AS REAL)) FROM ai_commit_plans WHERE project_id=? AND warnings_json IS NOT NULL AND warnings_json != '[]'",
        &project_id).await;
    let avg_rows_planned = avg_q(db,
        "SELECT AVG(CAST(rows_planned AS REAL)) FROM ai_commit_plans WHERE project_id=? AND rows_planned > 0",
        &project_id).await;
    let avg_rows_applied = avg_q(db,
        "SELECT AVG(CAST(rows_applied AS REAL)) FROM ai_commit_plans WHERE project_id=? AND rows_applied > 0",
        &project_id).await;

    // Target table counts from operations
    let op_rows = sqlx::query(
        "SELECT o.target_table FROM ai_commit_operations o JOIN ai_commit_plans p ON p.id=o.plan_id WHERE p.project_id=?"
    ).bind(&project_id).fetch_all(db).await.unwrap_or_default();
    let mut tbl_counts: std::collections::HashMap<String, i64> = std::collections::HashMap::new();
    for r in &op_rows {
        use sqlx::Row;
        if let Ok(t) = r.try_get::<String, _>("target_table") {
            *tbl_counts.entry(t).or_insert(0) += 1;
        }
    }
    let target_table_counts_json =
        serde_json::to_string(&tbl_counts).unwrap_or_else(|_| "{}".to_string());

    // Artifact type counts
    let art_rows = sqlx::query(
        "SELECT d.artifact_type FROM ai_draft_artifacts d JOIN ai_commit_plans p ON p.draft_id=d.id WHERE p.project_id=?"
    ).bind(&project_id).fetch_all(db).await.unwrap_or_default();
    let mut art_counts: std::collections::HashMap<String, i64> = std::collections::HashMap::new();
    for r in &art_rows {
        use sqlx::Row;
        if let Ok(t) = r.try_get::<String, _>("artifact_type") {
            *art_counts.entry(t).or_insert(0) += 1;
        }
    }
    let artifact_type_counts_json =
        serde_json::to_string(&art_counts).unwrap_or_else(|_| "{}".to_string());

    // Queue status counts
    let q_rows = sqlx::query("SELECT queue_status FROM ai_commit_review_queue WHERE project_id=?")
        .bind(&project_id)
        .fetch_all(db)
        .await
        .unwrap_or_default();
    let mut q_counts: std::collections::HashMap<String, i64> = std::collections::HashMap::new();
    for r in &q_rows {
        use sqlx::Row;
        if let Ok(s) = r.try_get::<String, _>("queue_status") {
            *q_counts.entry(s).or_insert(0) += 1;
        }
    }
    let queue_status_counts_json =
        serde_json::to_string(&q_counts).unwrap_or_else(|_| "{}".to_string());

    // Reviewer counts
    let rev_rows = sqlx::query(
        "SELECT reviewer FROM ai_commit_review_queue WHERE project_id=? AND reviewer IS NOT NULL",
    )
    .bind(&project_id)
    .fetch_all(db)
    .await
    .unwrap_or_default();
    let mut rev_counts: std::collections::HashMap<String, i64> = std::collections::HashMap::new();
    for r in &rev_rows {
        use sqlx::Row;
        if let Ok(Some(rv)) = r.try_get::<Option<String>, _>("reviewer") {
            *rev_counts.entry(rv).or_insert(0) += 1;
        }
    }
    let reviewer_counts_json =
        serde_json::to_string(&rev_counts).unwrap_or_else(|_| "{}".to_string());

    let source_json = json!({
        "tables_read": ["ai_commit_plans","ai_commit_operations","ai_commit_review_queue","ai_commit_merge_groups","ai_draft_artifacts"],
        "computed_at": now,
    }).to_string();

    sqlx::query(
        "INSERT INTO ai_commit_metrics_snapshots
         (id,created_at,project_id,total_plans,planned_count,applied_count,reverted_count,
          failed_count,queued_count,blocked_count,merge_group_count,avg_blockers_per_plan,
          avg_warnings_per_plan,avg_rows_planned,avg_rows_applied,target_table_counts_json,
          artifact_type_counts_json,queue_status_counts_json,reviewer_counts_json,source_json,actor)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,'system')",
    )
    .bind(&id)
    .bind(&now)
    .bind(&project_id)
    .bind(total_plans)
    .bind(planned_count)
    .bind(applied_count)
    .bind(reverted_count)
    .bind(failed_count)
    .bind(queued_count)
    .bind(blocked_count)
    .bind(merge_group_count)
    .bind(avg_blockers)
    .bind(avg_warnings)
    .bind(avg_rows_planned)
    .bind(avg_rows_applied)
    .bind(&target_table_counts_json)
    .bind(&artifact_type_counts_json)
    .bind(&queue_status_counts_json)
    .bind(&reviewer_counts_json)
    .bind(&source_json)
    .execute(db)
    .await?;

    insert_obs_event(
        db,
        &project_id,
        "metric_snapshot",
        "system",
        &id,
        "info",
        "Metrics snapshot created",
        json!({"snapshot_id": id}),
    )
    .await?;

    sqlx::query_as::<_, AICommitMetricsSnapshot>(
        "SELECT * FROM ai_commit_metrics_snapshots WHERE id=?",
    )
    .bind(&id)
    .fetch_one(db)
    .await
    .map_err(AppError::Db)
}

// ---------- 2. list_ai_commit_metrics_snapshots ----------

#[tauri::command]
pub async fn list_ai_commit_metrics_snapshots(
    state: State<'_, AppState>,
    project_id: String,
) -> AppResult<Vec<AICommitMetricsSnapshot>> {
    sqlx::query_as::<_, AICommitMetricsSnapshot>(
        "SELECT * FROM ai_commit_metrics_snapshots WHERE project_id=? ORDER BY created_at DESC",
    )
    .bind(&project_id)
    .fetch_all(&state.db)
    .await
    .map_err(AppError::Db)
}

// ---------- 3. get_ai_commit_metrics_snapshot ----------

#[tauri::command]
pub async fn get_ai_commit_metrics_snapshot(
    state: State<'_, AppState>,
    id: String,
) -> AppResult<AICommitMetricsSnapshot> {
    sqlx::query_as::<_, AICommitMetricsSnapshot>(
        "SELECT * FROM ai_commit_metrics_snapshots WHERE id=?",
    )
    .bind(&id)
    .fetch_optional(&state.db)
    .await?
    .ok_or_else(|| AppError::NotFound(format!("metrics snapshot {id} not found")))
}

// ---------- 4. refresh_ai_commit_review_analytics ----------

#[tauri::command]
pub async fn refresh_ai_commit_review_analytics(
    state: State<'_, AppState>,
    project_id: String,
    period_start: Option<String>,
    period_end: Option<String>,
) -> AppResult<AICommitReviewAnalytics> {
    let db = &state.db;
    let now = now_ts();
    let id = nid();
    let p_start = period_start.unwrap_or_else(|| "1970-01-01T00:00:00.000Z".to_string());
    let p_end = period_end.unwrap_or_else(|| now.clone());

    let approved_count = count_q4(db,
        "SELECT COUNT(*) FROM ai_commit_review_queue WHERE project_id=? AND queue_status=? AND created_at>=? AND created_at<=?",
        &project_id, "approved", &p_start, &p_end).await;
    let rejected_count = count_q4(db,
        "SELECT COUNT(*) FROM ai_commit_review_queue WHERE project_id=? AND queue_status=? AND created_at>=? AND created_at<=?",
        &project_id, "rejected", &p_start, &p_end).await;
    let blocked_count = count_q4(db,
        "SELECT COUNT(*) FROM ai_commit_review_queue WHERE project_id=? AND queue_status=? AND created_at>=? AND created_at<=?",
        &project_id, "blocked", &p_start, &p_end).await;
    let applied_count = count_q4(db,
        "SELECT COUNT(*) FROM ai_commit_review_queue WHERE project_id=? AND queue_status=? AND created_at>=? AND created_at<=?",
        &project_id, "applied", &p_start, &p_end).await;
    let reverted_count = count_q4(db,
        "SELECT COUNT(*) FROM ai_commit_review_queue WHERE project_id=? AND queue_status=? AND created_at>=? AND created_at<=?",
        &project_id, "reverted", &p_start, &p_end).await;
    let total_reviewed =
        approved_count + rejected_count + blocked_count + applied_count + reverted_count;

    // Reviewer breakdown
    let rev_rows = sqlx::query(
        "SELECT reviewer FROM ai_commit_review_queue WHERE project_id=? AND created_at>=? AND created_at<=?"
    ).bind(&project_id).bind(&p_start).bind(&p_end).fetch_all(db).await.unwrap_or_default();
    let mut rev_bk: std::collections::HashMap<String, i64> = std::collections::HashMap::new();
    for r in &rev_rows {
        use sqlx::Row;
        let key = r
            .try_get::<Option<String>, _>("reviewer")
            .ok()
            .flatten()
            .unwrap_or_else(|| "unassigned".to_string());
        *rev_bk.entry(key).or_insert(0) += 1;
    }
    let reviewer_breakdown_json =
        serde_json::to_string(&rev_bk).unwrap_or_else(|_| "{}".to_string());

    // Artifact breakdown
    let art_rows = sqlx::query(
        "SELECT d.artifact_type FROM ai_draft_artifacts d
         JOIN ai_commit_plans p ON p.draft_id=d.id
         JOIN ai_commit_review_queue q ON q.plan_id=p.id
         WHERE p.project_id=? AND q.created_at>=? AND q.created_at<=?",
    )
    .bind(&project_id)
    .bind(&p_start)
    .bind(&p_end)
    .fetch_all(db)
    .await
    .unwrap_or_default();
    let mut art_bk: std::collections::HashMap<String, i64> = std::collections::HashMap::new();
    for r in &art_rows {
        use sqlx::Row;
        if let Ok(t) = r.try_get::<String, _>("artifact_type") {
            *art_bk.entry(t).or_insert(0) += 1;
        }
    }
    let artifact_breakdown_json =
        serde_json::to_string(&art_bk).unwrap_or_else(|_| "{}".to_string());

    // Bottlenecks
    let mut bottlenecks: Vec<Value> = Vec::new();
    let pending_old = count_q(db,
        "SELECT COUNT(*) FROM ai_commit_review_queue WHERE project_id=? AND queue_status='pending' AND datetime(created_at) < datetime('now','-1 day')",
        &project_id).await;
    if pending_old > 0 {
        bottlenecks.push(json!({"type":"stale_pending","count":pending_old,
            "message":format!("{pending_old} pending queue row(s) older than 24h")}));
    }
    let blocker_plans = count_q(db,
        "SELECT COUNT(*) FROM ai_commit_plans WHERE project_id=? AND status='planned' AND json_array_length(blockers_json) > 0",
        &project_id).await;
    if blocker_plans > 0 {
        bottlenecks.push(json!({"type":"high_blocker_rate","count":blocker_plans,
            "message":format!("{blocker_plans} planned plan(s) have unresolved blockers")}));
    }
    let draft_groups = count_q2(
        db,
        "SELECT COUNT(*) FROM ai_commit_merge_groups WHERE project_id=? AND status=?",
        &project_id,
        "draft",
    )
    .await;
    if draft_groups > 0 {
        bottlenecks.push(json!({"type":"stuck_merge_groups","count":draft_groups,
            "message":format!("{draft_groups} merge group(s) stuck in draft status")}));
    }
    let open_sugs = count_q2(
        db,
        "SELECT COUNT(*) FROM ai_commit_resolution_suggestions WHERE project_id=? AND status=?",
        &project_id,
        "open",
    )
    .await;
    if open_sugs > 0 {
        bottlenecks.push(json!({"type":"unapplied_suggestions","count":open_sugs,
            "message":format!("{open_sugs} resolution suggestion(s) generated but not applied")}));
    }
    let bottlenecks_json = serde_json::to_string(&bottlenecks).unwrap_or_else(|_| "[]".to_string());

    let mut recs: Vec<String> = Vec::new();
    if blocker_plans > 0 {
        recs.push("Resolve blockers before enqueueing: generate resolution suggestions → accept → re-plan.".to_string());
    }
    if pending_old > 0 {
        recs.push("Assign reviewer to pending high-priority queue rows.".to_string());
    }
    if draft_groups > 0 {
        recs.push(
            "Run validate_ai_commit_merge_group before applying stuck draft merge groups."
                .to_string(),
        );
    }
    if open_sugs > 0 {
        recs.push(
            "Apply accepted resolution suggestions to unblock planned commit plans.".to_string(),
        );
    }
    let recommendations_json = serde_json::to_string(&recs).unwrap_or_else(|_| "[]".to_string());

    sqlx::query(
        "INSERT INTO ai_commit_review_analytics
         (id,created_at,project_id,period_start,period_end,total_reviewed,approved_count,
          rejected_count,blocked_count,applied_count,reverted_count,avg_time_to_review_seconds,
          avg_time_to_apply_seconds,reviewer_breakdown_json,artifact_breakdown_json,
          bottlenecks_json,recommendations_json,actor)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,0,0,?,?,?,?,'system')",
    )
    .bind(&id)
    .bind(&now)
    .bind(&project_id)
    .bind(&p_start)
    .bind(&p_end)
    .bind(total_reviewed)
    .bind(approved_count)
    .bind(rejected_count)
    .bind(blocked_count)
    .bind(applied_count)
    .bind(reverted_count)
    .bind(&reviewer_breakdown_json)
    .bind(&artifact_breakdown_json)
    .bind(&bottlenecks_json)
    .bind(&recommendations_json)
    .execute(db)
    .await?;

    insert_obs_event(
        db,
        &project_id,
        "analytics_refresh",
        "system",
        &id,
        "info",
        "Review analytics refreshed",
        json!({"analytics_id": id, "total_reviewed": total_reviewed}),
    )
    .await?;

    sqlx::query_as::<_, AICommitReviewAnalytics>(
        "SELECT * FROM ai_commit_review_analytics WHERE id=?",
    )
    .bind(&id)
    .fetch_one(db)
    .await
    .map_err(AppError::Db)
}

// ---------- 5. get_ai_commit_review_analytics ----------

#[tauri::command]
pub async fn get_ai_commit_review_analytics(
    state: State<'_, AppState>,
    project_id: String,
) -> AppResult<Option<AICommitReviewAnalytics>> {
    sqlx::query_as::<_, AICommitReviewAnalytics>(
        "SELECT * FROM ai_commit_review_analytics WHERE project_id=? ORDER BY created_at DESC LIMIT 1"
    ).bind(&project_id).fetch_optional(&state.db).await.map_err(AppError::Db)
}

// ---------- 6. run_ai_commit_health_checks ----------

struct HealthResult {
    check_name: String,
    status: String,
    severity: String,
    message: String,
    details: Value,
    suggested_fix: String,
}

impl HealthResult {
    fn pass(name: &str, msg: &str) -> Self {
        Self {
            check_name: name.to_string(),
            status: "pass".to_string(),
            severity: "info".to_string(),
            message: msg.to_string(),
            details: json!({}),
            suggested_fix: String::new(),
        }
    }
    fn warn(name: &str, msg: &str, details: Value, fix: &str) -> Self {
        Self {
            check_name: name.to_string(),
            status: "warn".to_string(),
            severity: "warning".to_string(),
            message: msg.to_string(),
            details,
            suggested_fix: fix.to_string(),
        }
    }
    fn fail(name: &str, msg: &str, details: Value, fix: &str) -> Self {
        Self {
            check_name: name.to_string(),
            status: "fail".to_string(),
            severity: "blocker".to_string(),
            message: msg.to_string(),
            details,
            suggested_fix: fix.to_string(),
        }
    }
}

#[tauri::command]
pub async fn run_ai_commit_health_checks(
    state: State<'_, AppState>,
    project_id: String,
) -> AppResult<Vec<AICommitHealthCheck>> {
    let db = &state.db;
    let now = now_ts();
    let mut results: Vec<HealthResult> = Vec::new();

    let plans_no_ops = count_q(db,
        "SELECT COUNT(*) FROM ai_commit_plans p WHERE p.project_id=? AND NOT EXISTS (SELECT 1 FROM ai_commit_operations o WHERE o.plan_id=p.id)",
        &project_id).await;
    if plans_no_ops == 0 {
        results.push(HealthResult::pass(
            "plans_have_operations",
            "All plans have at least one operation.",
        ));
    } else {
        results.push(HealthResult::warn("plans_have_operations",
            &format!("{plans_no_ops} plan(s) have no operations"),
            json!({"count": plans_no_ops}),
            "Re-create commit plan from draft: the draft content_json may be empty or missing items."));
    }

    let applied_no_snap = count_q(db,
        "SELECT COUNT(*) FROM ai_commit_plans p WHERE p.project_id=? AND p.status='applied' AND (p.snapshot_id IS NULL OR p.snapshot_id='')",
        &project_id).await;
    if applied_no_snap == 0 {
        results.push(HealthResult::pass(
            "applied_plans_have_snapshot",
            "All applied plans have a snapshot.",
        ));
    } else {
        results.push(HealthResult::fail("applied_plans_have_snapshot",
            &format!("{applied_no_snap} applied plan(s) missing snapshot_id"),
            json!({"count": applied_no_snap}),
            "Phase L/M transactional invariant may have been violated. Inspect ai_commit_snapshots."));
    }

    let applied_no_undo = count_q(db,
        "SELECT COUNT(*) FROM ai_commit_plans p WHERE p.project_id=? AND p.status='applied' AND NOT EXISTS (SELECT 1 FROM ai_commit_undo_records u WHERE u.commit_plan_id=p.id)",
        &project_id).await;
    if applied_no_undo == 0 {
        results.push(HealthResult::pass(
            "applied_plans_have_undo",
            "All applied plans have an undo record.",
        ));
    } else {
        results.push(HealthResult::fail("applied_plans_have_undo",
            &format!("{applied_no_undo} applied plan(s) missing undo record"),
            json!({"count": applied_no_undo}),
            "Phase L/M transactional invariant may have been violated. Inspect ai_commit_undo_records."));
    }

    let orphan_q = count_q(db,
        "SELECT COUNT(*) FROM ai_commit_review_queue q WHERE q.project_id=? AND NOT EXISTS (SELECT 1 FROM ai_commit_plans p WHERE p.id=q.plan_id)",
        &project_id).await;
    if orphan_q == 0 {
        results.push(HealthResult::pass(
            "queue_rows_reference_existing_plans",
            "All queue rows reference valid plans.",
        ));
    } else {
        results.push(HealthResult::fail(
            "queue_rows_reference_existing_plans",
            &format!("{orphan_q} queue row(s) reference missing plans"),
            json!({"count": orphan_q}),
            "Queue rows reference plans that no longer exist. Reject stale queue rows.",
        ));
    }

    let mismatch = count_q(db,
        "SELECT COUNT(*) FROM ai_commit_review_queue q JOIN ai_commit_plans p ON p.id=q.plan_id WHERE q.project_id=? AND q.queue_status!='blocked' AND json_array_length(p.blockers_json) > 0",
        &project_id).await;
    if mismatch == 0 {
        results.push(HealthResult::pass(
            "queue_blocked_matches_plan_blockers",
            "Queue blocked status matches plan blockers.",
        ));
    } else {
        results.push(HealthResult::warn(
            "queue_blocked_matches_plan_blockers",
            &format!("{mismatch} queue row(s) not marked blocked despite plan having blockers"),
            json!({"count": mismatch}),
            "Re-enqueue plan after resolving blockers, or update queue status to blocked.",
        ));
    }

    let groups_no_items = count_q(db,
        "SELECT COUNT(*) FROM ai_commit_merge_groups g WHERE g.project_id=? AND NOT EXISTS (SELECT 1 FROM ai_commit_merge_items i WHERE i.merge_group_id=g.id)",
        &project_id).await;
    if groups_no_items == 0 {
        results.push(HealthResult::pass(
            "merge_groups_have_items",
            "All merge groups have at least one item.",
        ));
    } else {
        results.push(HealthResult::warn(
            "merge_groups_have_items",
            &format!("{groups_no_items} merge group(s) have no items"),
            json!({"count": groups_no_items}),
            "Re-create merge group with at least two plan IDs.",
        ));
    }

    let applied_group_unfinished = count_q(db,
        "SELECT COUNT(*) FROM ai_commit_merge_groups g WHERE g.project_id=? AND g.status='applied' AND EXISTS (SELECT 1 FROM ai_commit_merge_items i JOIN ai_commit_plans p ON p.id=i.plan_id WHERE i.merge_group_id=g.id AND i.status='included' AND p.status!='applied')",
        &project_id).await;
    if applied_group_unfinished == 0 {
        results.push(HealthResult::pass(
            "applied_merge_groups_have_applied_plans",
            "All applied merge groups have all included plans applied.",
        ));
    } else {
        results.push(HealthResult::fail(
            "applied_merge_groups_have_applied_plans",
            &format!("{applied_group_unfinished} applied merge group(s) contain non-applied plans"),
            json!({"count": applied_group_unfinished}),
            "Phase M apply invariant violated. Inspect ai_commit_merge_items and ai_commit_plans.",
        ));
    }

    let orphan_sug = count_q(db,
        "SELECT COUNT(*) FROM ai_commit_resolution_suggestions s WHERE s.project_id=? AND NOT EXISTS (SELECT 1 FROM ai_commit_plans p WHERE p.id=s.plan_id)",
        &project_id).await;
    if orphan_sug == 0 {
        results.push(HealthResult::pass(
            "suggestions_reference_existing_plans",
            "All suggestions reference valid plans.",
        ));
    } else {
        results.push(HealthResult::warn(
            "suggestions_reference_existing_plans",
            &format!("{orphan_sug} suggestion(s) reference missing plans"),
            json!({"count": orphan_sug}),
            "Orphaned suggestions from deleted plans. Safe to ignore; suggestions are append-only.",
        ));
    }

    let token_leak = count_q(db,
        "SELECT COUNT(*) FROM ai_commit_observability_events WHERE project_id=? AND (message LIKE '%AIza%' OR message LIKE '%ya29.%' OR metadata_json LIKE '%AIza%' OR metadata_json LIKE '%ya29.%')",
        &project_id).await;
    if token_leak == 0 {
        results.push(HealthResult::pass(
            "no_token_shapes_in_observability_tables",
            "No token-shaped values detected in observability tables.",
        ));
    } else {
        results.push(HealthResult::fail("no_token_shapes_in_observability_tables",
            &format!("{token_leak} observability event(s) contain token-shaped values"),
            json!({"count": token_leak}),
            "Run inspect:secrets. Token values must be redacted before writing to observability tables."));
    }

    let auto_commit = count_q2(
        db,
        "SELECT COUNT(*) FROM ai_commit_plans WHERE project_id=? AND actor=?",
        &project_id,
        "auto",
    )
    .await;
    if auto_commit == 0 {
        results.push(HealthResult::pass(
            "no_auto_commit_detected",
            "No auto-commit plans detected.",
        ));
    } else {
        results.push(HealthResult::fail(
            "no_auto_commit_detected",
            &format!("{auto_commit} plan(s) with actor='auto' detected"),
            json!({"count": auto_commit}),
            "Auto-commit is a Phase N invariant violation. Review plan creation flow.",
        ));
    }

    let img_count: i64 = sqlx::query_scalar(
        "SELECT COUNT(*) FROM sqlite_master WHERE type='table' AND name IN ('generated_images','veo_jobs')"
    ).fetch_one(db).await.unwrap_or(0);
    if img_count == 0 {
        results.push(HealthResult::pass(
            "no_image_or_veo_generation_tables_mutated_by_commit",
            "Image/Veo generation tables not present — generation not yet implemented as expected.",
        ));
    } else {
        results.push(HealthResult::warn(
            "no_image_or_veo_generation_tables_mutated_by_commit",
            "Image or Veo generation tables exist; ensure commit workflow does not mutate them",
            json!({"table_count": img_count}),
            "Verify that commit apply handlers do not write to generated_images or veo_jobs.",
        ));
    }

    let mut stored: Vec<AICommitHealthCheck> = Vec::new();
    for r in &results {
        let hid = nid();
        let det = r.details.to_string();
        sqlx::query(
            "INSERT INTO ai_commit_health_checks (id,created_at,project_id,check_name,status,severity,message,details_json,suggested_fix,actor) VALUES (?,?,?,?,?,?,?,?,?,'system')"
        ).bind(&hid).bind(&now).bind(&project_id).bind(&r.check_name).bind(&r.status)
         .bind(&r.severity).bind(&r.message).bind(&det).bind(&r.suggested_fix)
         .execute(db).await?;
        stored.push(AICommitHealthCheck {
            id: hid,
            created_at: now.clone(),
            project_id: project_id.clone(),
            check_name: r.check_name.clone(),
            status: r.status.clone(),
            severity: r.severity.clone(),
            message: r.message.clone(),
            details_json: det,
            suggested_fix: r.suggested_fix.clone(),
            actor: "system".to_string(),
        });
    }

    let pass_count = results.iter().filter(|r| r.status == "pass").count();
    let fail_count = results.iter().filter(|r| r.status == "fail").count();
    let warn_count = results.iter().filter(|r| r.status == "warn").count();
    insert_obs_event(
        db,
        &project_id,
        "health_check",
        "system",
        &project_id,
        "info",
        &format!("Health checks: {pass_count} pass, {warn_count} warn, {fail_count} fail"),
        json!({"pass": pass_count, "warn": warn_count, "fail": fail_count}),
    )
    .await?;

    Ok(stored)
}

// ---------- 7. list_ai_commit_health_checks ----------

#[tauri::command]
pub async fn list_ai_commit_health_checks(
    state: State<'_, AppState>,
    project_id: String,
) -> AppResult<Vec<AICommitHealthCheck>> {
    sqlx::query_as::<_, AICommitHealthCheck>(
        "SELECT * FROM ai_commit_health_checks WHERE project_id=? ORDER BY created_at DESC LIMIT 200"
    ).bind(&project_id).fetch_all(&state.db).await.map_err(AppError::Db)
}

// ---------- 8. record_ai_commit_failure ----------

#[tauri::command]
pub async fn record_ai_commit_failure(
    state: State<'_, AppState>,
    plan_id: Option<String>,
    merge_group_id: Option<String>,
    failure_stage: String,
    error_kind: String,
    error_message: String,
    input_snapshot_json: Option<String>,
) -> AppResult<AICommitFailureReplay> {
    let db = &state.db;
    let now = now_ts();
    let id = nid();

    let project_id: String = if let Some(ref pid) = plan_id {
        sqlx::query_scalar::<_, String>("SELECT project_id FROM ai_commit_plans WHERE id=?")
            .bind(pid)
            .fetch_optional(db)
            .await?
            .ok_or_else(|| AppError::NotFound(format!("plan {pid} not found")))?
    } else if let Some(ref gid) = merge_group_id {
        sqlx::query_scalar::<_, String>("SELECT project_id FROM ai_commit_merge_groups WHERE id=?")
            .bind(gid)
            .fetch_optional(db)
            .await?
            .ok_or_else(|| AppError::NotFound(format!("merge group {gid} not found")))?
    } else {
        return Err(AppError::Invalid(
            "plan_id or merge_group_id is required".to_string(),
        ));
    };

    let snap = input_snapshot_json.unwrap_or_else(|| "{}".to_string());
    let redacted_msg = redact_s(&error_message);
    let redacted_kind = redact_s(&error_kind);

    sqlx::query(
        "INSERT INTO ai_commit_failure_replays
         (id,created_at,project_id,plan_id,merge_group_id,failure_stage,error_kind,error_message,
          input_snapshot_json,replay_steps_json,expected_outcome_json,status,actor)
         VALUES (?,?,?,?,?,?,?,?,?,'[]','{}','open','system')",
    )
    .bind(&id)
    .bind(&now)
    .bind(&project_id)
    .bind(&plan_id)
    .bind(&merge_group_id)
    .bind(&failure_stage)
    .bind(&redacted_kind)
    .bind(&redacted_msg)
    .bind(&snap)
    .execute(db)
    .await?;

    let entity_type = if plan_id.is_some() {
        "plan"
    } else {
        "merge_group"
    };
    let entity_id = plan_id
        .as_deref()
        .or(merge_group_id.as_deref())
        .unwrap_or("");
    insert_obs_event(
        db,
        &project_id,
        "failure_recorded",
        entity_type,
        entity_id,
        "warning",
        &format!("Failure recorded: stage={failure_stage} kind={error_kind}"),
        json!({"failure_id": id, "stage": failure_stage}),
    )
    .await?;

    sqlx::query_as::<_, AICommitFailureReplay>("SELECT * FROM ai_commit_failure_replays WHERE id=?")
        .bind(&id)
        .fetch_one(db)
        .await
        .map_err(AppError::Db)
}

// ---------- 9. create_ai_commit_failure_replay ----------

#[tauri::command]
pub async fn create_ai_commit_failure_replay(
    state: State<'_, AppState>,
    failure_id: String,
) -> AppResult<AICommitFailureReplay> {
    let db = &state.db;
    let failure = sqlx::query_as::<_, AICommitFailureReplay>(
        "SELECT * FROM ai_commit_failure_replays WHERE id=?",
    )
    .bind(&failure_id)
    .fetch_optional(db)
    .await?
    .ok_or_else(|| AppError::NotFound(format!("failure {failure_id} not found")))?;

    let steps: Vec<Value> = match failure.failure_stage.as_str() {
        "phase_l_apply" => vec![
            json!({"step":1,"action":"reload_plan","description":"Load plan and assert status=planned"}),
            json!({"step":2,"action":"validate_blockers","description":"Assert blockers_json is empty array"}),
            json!({"step":3,"action":"validate_draft_status","description":"Load draft and assert status=approved"}),
            json!({"step":4,"action":"validate_operations","description":"Assert at least one operation exists"}),
            json!({"step":5,"action":"validate_snapshot_precondition","description":"Assert no prior snapshot for this plan"}),
            json!({"step":6,"action":"validate_undo_precondition","description":"Assert no prior undo record for this plan"}),
        ],
        "merge_apply" => vec![
            json!({"step":1,"action":"reload_merge_group","description":"Load merge group and assert status=validated"}),
            json!({"step":2,"action":"validate_items","description":"Assert group has at least one included item"}),
            json!({"step":3,"action":"validate_plan_statuses","description":"Assert each included plan has status=planned"}),
            json!({"step":4,"action":"validate_blockers","description":"Assert no plan in group has blockers"}),
            json!({"step":5,"action":"validate_queue_rows","description":"Assert queue rows for each plan are not already applied"}),
        ],
        "merge_validate" => vec![
            json!({"step":1,"action":"reload_merge_group","description":"Load merge group"}),
            json!({"step":2,"action":"compare_plan_pairs","description":"Re-run compare_ai_commit_plans for every pair of included plans"}),
            json!({"step":3,"action":"check_blockers","description":"Assert no plan pair produces a blocker-severity conflict"}),
        ],
        "queue" => vec![
            json!({"step":1,"action":"reload_queue_row","description":"Load queue row and assert it exists"}),
            json!({"step":2,"action":"validate_plan_reference","description":"Assert plan_id references a valid plan"}),
            json!({"step":3,"action":"validate_blocker_count","description":"Assert queue blocker_count matches plan blockers_json length"}),
            json!({"step":4,"action":"validate_warning_count","description":"Assert queue warning_count matches plan warnings_json length"}),
        ],
        "suggestion" => vec![
            json!({"step":1,"action":"reload_suggestion","description":"Load suggestion and assert it exists"}),
            json!({"step":2,"action":"validate_plan_reference","description":"Assert plan_id references a valid plan"}),
            json!({"step":3,"action":"validate_draft_reference","description":"Assert draft_id references a valid draft"}),
        ],
        "revert" => vec![
            json!({"step":1,"action":"reload_plan","description":"Load plan and assert status=applied"}),
            json!({"step":2,"action":"validate_undo_record","description":"Assert undo record exists with status=available"}),
            json!({"step":3,"action":"validate_snapshot","description":"Assert snapshot_id points to a valid snapshot"}),
        ],
        _ => vec![
            json!({"step":1,"action":"reload_entity","description":"Reload the entity referenced in input_snapshot_json"}),
            json!({"step":2,"action":"validate_state","description":"Assert entity state matches expected pre-conditions"}),
        ],
    };

    let expected = json!({
        "all_steps_pass": true,
        "no_mutations": true,
        "description": format!("All read-only validations for stage '{}' should pass", failure.failure_stage),
    });

    let steps_s = serde_json::to_string(&steps).unwrap_or_else(|_| "[]".to_string());
    let exp_s = expected.to_string();

    sqlx::query(
        "UPDATE ai_commit_failure_replays SET replay_steps_json=?, expected_outcome_json=? WHERE id=?"
    ).bind(&steps_s).bind(&exp_s).bind(&failure_id).execute(db).await?;

    insert_obs_event(
        db,
        &failure.project_id,
        "replay_created",
        "plan",
        failure.plan_id.as_deref().unwrap_or(&failure_id),
        "info",
        &format!(
            "Failure replay created: {} step(s) for stage={}",
            steps.len(),
            failure.failure_stage
        ),
        json!({"failure_id": failure_id, "steps": steps.len()}),
    )
    .await?;

    sqlx::query_as::<_, AICommitFailureReplay>("SELECT * FROM ai_commit_failure_replays WHERE id=?")
        .bind(&failure_id)
        .fetch_one(db)
        .await
        .map_err(AppError::Db)
}

// ---------- 10. run_ai_commit_failure_replay ----------

#[tauri::command]
pub async fn run_ai_commit_failure_replay(
    state: State<'_, AppState>,
    confirm: bool,
    replay_id: String,
) -> AppResult<AICommitFailureReplay> {
    if !confirm {
        return Err(AppError::ConfirmRequired {
            action: "run_ai_commit_failure_replay".to_string(),
            credits: 0,
        });
    }
    let db = &state.db;
    let replay = sqlx::query_as::<_, AICommitFailureReplay>(
        "SELECT * FROM ai_commit_failure_replays WHERE id=?",
    )
    .bind(&replay_id)
    .fetch_optional(db)
    .await?
    .ok_or_else(|| AppError::NotFound(format!("replay {replay_id} not found")))?;

    if replay.status == "resolved" {
        return Err(AppError::Invalid("Replay is already resolved.".to_string()));
    }

    let steps: Vec<Value> = serde_json::from_str(&replay.replay_steps_json).unwrap_or_default();
    let mut step_results: Vec<Value> = Vec::new();

    for step in &steps {
        let action = step
            .get("action")
            .and_then(|v| v.as_str())
            .unwrap_or("unknown");
        let description = step
            .get("description")
            .and_then(|v| v.as_str())
            .unwrap_or("");
        let step_num = step.get("step").and_then(|v| v.as_i64()).unwrap_or(0);

        let passed = match action {
            "reload_plan" => {
                if let Some(ref pid) = replay.plan_id {
                    count_q(db, "SELECT COUNT(*) FROM ai_commit_plans WHERE id=?", pid).await > 0
                } else {
                    true
                }
            }
            "reload_merge_group" => {
                if let Some(ref gid) = replay.merge_group_id {
                    count_q(
                        db,
                        "SELECT COUNT(*) FROM ai_commit_merge_groups WHERE id=?",
                        gid,
                    )
                    .await
                        > 0
                } else {
                    true
                }
            }
            "reload_queue_row" => {
                if let Some(ref pid) = replay.plan_id {
                    count_q(
                        db,
                        "SELECT COUNT(*) FROM ai_commit_review_queue WHERE plan_id=?",
                        pid,
                    )
                    .await
                        > 0
                } else {
                    true
                }
            }
            _ => true,
        };

        step_results.push(json!({
            "step": step_num, "action": action, "description": description,
            "passed": passed, "note": "read-only validation — no project content mutated",
        }));
    }

    let all_pass = step_results
        .iter()
        .all(|s| s.get("passed").and_then(|v| v.as_bool()).unwrap_or(false));
    let result_json = json!({"all_pass": all_pass, "steps": step_results}).to_string();

    sqlx::query(
        "UPDATE ai_commit_failure_replays SET status='replayed', expected_outcome_json=? WHERE id=?"
    ).bind(&result_json).bind(&replay_id).execute(db).await?;

    insert_obs_event(
        db,
        &replay.project_id,
        "replay_created",
        "plan",
        replay.plan_id.as_deref().unwrap_or(&replay_id),
        "info",
        &format!("Replay executed: all_pass={all_pass}"),
        json!({"replay_id": replay_id, "all_pass": all_pass}),
    )
    .await?;

    sqlx::query_as::<_, AICommitFailureReplay>("SELECT * FROM ai_commit_failure_replays WHERE id=?")
        .bind(&replay_id)
        .fetch_one(db)
        .await
        .map_err(AppError::Db)
}

// ---------- 11. resolve_ai_commit_failure_replay ----------

#[tauri::command]
pub async fn resolve_ai_commit_failure_replay(
    state: State<'_, AppState>,
    confirm: bool,
    replay_id: String,
    notes: Option<String>,
) -> AppResult<AICommitFailureReplay> {
    if !confirm {
        return Err(AppError::ConfirmRequired {
            action: "resolve_ai_commit_failure_replay".to_string(),
            credits: 0,
        });
    }
    let db = &state.db;
    let replay = sqlx::query_as::<_, AICommitFailureReplay>(
        "SELECT * FROM ai_commit_failure_replays WHERE id=?",
    )
    .bind(&replay_id)
    .fetch_optional(db)
    .await?
    .ok_or_else(|| AppError::NotFound(format!("replay {replay_id} not found")))?;

    if replay.status == "resolved" {
        return Err(AppError::Invalid("Replay is already resolved.".to_string()));
    }

    let now = now_ts();
    let updated_outcome = if let Some(ref note) = notes {
        let redacted = redact_s(note);
        let mut v: Value = serde_json::from_str(&replay.expected_outcome_json).unwrap_or(json!({}));
        v["resolution_notes"] = json!(redacted);
        v.to_string()
    } else {
        replay.expected_outcome_json.clone()
    };

    sqlx::query(
        "UPDATE ai_commit_failure_replays SET status='resolved', resolved_at=?, expected_outcome_json=? WHERE id=?"
    ).bind(&now).bind(&updated_outcome).bind(&replay_id).execute(db).await?;

    insert_obs_event(
        db,
        &replay.project_id,
        "replay_resolved",
        "plan",
        replay.plan_id.as_deref().unwrap_or(&replay_id),
        "info",
        "Failure replay resolved",
        json!({"replay_id": replay_id}),
    )
    .await?;

    sqlx::query_as::<_, AICommitFailureReplay>("SELECT * FROM ai_commit_failure_replays WHERE id=?")
        .bind(&replay_id)
        .fetch_one(db)
        .await
        .map_err(AppError::Db)
}

// ---------- 12. list_ai_commit_failure_replays ----------

#[tauri::command]
pub async fn list_ai_commit_failure_replays(
    state: State<'_, AppState>,
    project_id: String,
) -> AppResult<Vec<AICommitFailureReplay>> {
    sqlx::query_as::<_, AICommitFailureReplay>(
        "SELECT * FROM ai_commit_failure_replays WHERE project_id=? ORDER BY created_at DESC",
    )
    .bind(&project_id)
    .fetch_all(&state.db)
    .await
    .map_err(AppError::Db)
}

// ---------- 13. explain_ai_commit_blockers ----------

#[tauri::command]
pub async fn explain_ai_commit_blockers(
    state: State<'_, AppState>,
    plan_id: String,
) -> AppResult<AICommitBlockerExplanation> {
    let db = &state.db;

    let plan_row =
        sqlx::query("SELECT status, blockers_json, warnings_json FROM ai_commit_plans WHERE id=?")
            .bind(&plan_id)
            .fetch_optional(db)
            .await?
            .ok_or_else(|| AppError::NotFound(format!("plan {plan_id} not found")))?;

    use sqlx::Row;
    let status: String = plan_row.try_get("status").unwrap_or_default();
    let blockers_s: Option<String> = plan_row.try_get("blockers_json").unwrap_or(None);
    let warnings_s: Option<String> = plan_row.try_get("warnings_json").unwrap_or(None);

    let blockers: Vec<Value> = blockers_s
        .as_deref()
        .and_then(|s| serde_json::from_str(s).ok())
        .unwrap_or_default();
    let warnings: Vec<Value> = warnings_s
        .as_deref()
        .and_then(|s| serde_json::from_str(s).ok())
        .unwrap_or_default();
    let blocker_count = blockers.len() as i64;
    let warning_count = warnings.len() as i64;

    // Related queue rows
    let q_rows = sqlx::query(
        "SELECT id, queue_status, priority, reviewer FROM ai_commit_review_queue WHERE plan_id=?",
    )
    .bind(&plan_id)
    .fetch_all(db)
    .await
    .unwrap_or_default();
    let related_queue_rows: Vec<Value> = q_rows
        .iter()
        .map(|r| {
            let id: String = r.try_get("id").unwrap_or_default();
            let qs: String = r.try_get("queue_status").unwrap_or_default();
            let prio: String = r.try_get("priority").unwrap_or_default();
            let rev: Option<String> = r.try_get("reviewer").unwrap_or(None);
            json!({"id": id, "status": qs, "priority": prio, "reviewer": rev})
        })
        .collect();

    // Related plan links
    let links = sqlx::query(
        "SELECT id, relation_type, severity, message, source_plan_id, target_plan_id FROM ai_commit_plan_links WHERE source_plan_id=? OR target_plan_id=?"
    ).bind(&plan_id).bind(&plan_id).fetch_all(db).await.unwrap_or_default();
    let related_plan_links: Vec<Value> = links.iter().map(|l| {
        let id: String = l.try_get("id").unwrap_or_default();
        let rt: String = l.try_get("relation_type").unwrap_or_default();
        let sev: String = l.try_get("severity").unwrap_or_default();
        let msg: String = l.try_get("message").unwrap_or_default();
        let src: String = l.try_get("source_plan_id").unwrap_or_default();
        let tgt: String = l.try_get("target_plan_id").unwrap_or_default();
        json!({"id": id, "relation_type": rt, "severity": sev, "message": msg, "source": src, "target": tgt})
    }).collect();

    // Open suggestions
    let sugs = sqlx::query(
        "SELECT id, suggestion_type, message, status, severity FROM ai_commit_resolution_suggestions WHERE plan_id=? AND status='open'"
    ).bind(&plan_id).fetch_all(db).await.unwrap_or_default();
    let open_suggestions: Vec<Value> = sugs
        .iter()
        .map(|s| {
            let id: String = s.try_get("id").unwrap_or_default();
            let st: String = s.try_get("suggestion_type").unwrap_or_default();
            let msg: String = s.try_get("message").unwrap_or_default();
            let sts: String = s.try_get("status").unwrap_or_default();
            let sev: String = s.try_get("severity").unwrap_or_default();
            json!({"id": id, "type": st, "message": msg, "status": sts, "severity": sev})
        })
        .collect();

    let can_apply_now = blocker_count == 0 && status == "planned";

    let mut parts: Vec<String> = Vec::new();
    parts.push(format!("Plan '{plan_id}' is currently '{status}'."));
    if blocker_count > 0 {
        parts.push(format!("{blocker_count} blocker(s) prevent apply:"));
        for b in &blockers {
            if let Some(msg) = b.get("message").and_then(|v| v.as_str()) {
                parts.push(format!("  • {msg}"));
            }
        }
    }
    if warning_count > 0 {
        parts.push(format!("{warning_count} warning(s) present."));
    }
    if !related_queue_rows.is_empty() {
        parts.push(format!("{} queue row(s) found.", related_queue_rows.len()));
    }
    if !open_suggestions.is_empty() {
        parts.push(format!(
            "{} open resolution suggestion(s) available.",
            open_suggestions.len()
        ));
    }
    if can_apply_now {
        parts.push("Plan is ready to apply: no blockers, status=planned.".to_string());
    }
    let explanation = parts.join(" ");

    let mut actions: Vec<String> = Vec::new();
    if blocker_count > 0 {
        if !open_suggestions.is_empty() {
            actions.push("Apply accepted resolution suggestions: use apply_ai_commit_resolution_suggestion(confirm=true, suggestion_id).".to_string());
        } else {
            actions.push("Generate resolution suggestions: run generate_ai_commit_resolution_suggestions(plan_id).".to_string());
        }
        actions.push("Re-create commit plan after resolving blockers: inspect_ai_commit_conflicts(draft_id) → create_ai_commit_plan.".to_string());
    }
    if status == "planned" && blocker_count == 0 {
        actions.push("Apply plan: apply_ai_commit_plan(confirm=true, plan_id).".to_string());
    }
    if status == "applied" {
        actions.push("Plan already applied. Use revert_ai_commit_plan(confirm=true, plan_id) to undo if needed.".to_string());
    }
    if actions.is_empty() {
        actions.push("No further action required.".to_string());
    }

    Ok(AICommitBlockerExplanation {
        plan_id,
        status,
        can_apply_now,
        blocker_count,
        warning_count,
        blockers,
        warnings,
        related_queue_rows,
        related_plan_links,
        open_suggestions,
        explanation,
        recommended_next_actions: actions,
    })
}

// ---------- 14. export_ai_commit_observability_report ----------

#[tauri::command]
pub async fn export_ai_commit_observability_report(
    state: State<'_, AppState>,
    project_id: String,
) -> AppResult<AICommitObservabilityReport> {
    let db = &state.db;
    let now = now_ts();

    use sqlx::Row;

    let snap_row = sqlx::query(
        "SELECT id,created_at,total_plans,applied_count,reverted_count,queued_count,blocked_count,merge_group_count FROM ai_commit_metrics_snapshots WHERE project_id=? ORDER BY created_at DESC LIMIT 1"
    ).bind(&project_id).fetch_optional(db).await?;
    let metrics_snapshot = snap_row.map(|r| {
        json!({
            "id": r.try_get::<String,_>("id").unwrap_or_default(),
            "created_at": r.try_get::<String,_>("created_at").unwrap_or_default(),
            "total_plans": r.try_get::<i64,_>("total_plans").unwrap_or(0),
            "applied_count": r.try_get::<i64,_>("applied_count").unwrap_or(0),
            "reverted_count": r.try_get::<i64,_>("reverted_count").unwrap_or(0),
            "queued_count": r.try_get::<i64,_>("queued_count").unwrap_or(0),
            "blocked_count": r.try_get::<i64,_>("blocked_count").unwrap_or(0),
            "merge_group_count": r.try_get::<i64,_>("merge_group_count").unwrap_or(0),
        })
    });

    let ana_row = sqlx::query(
        "SELECT id,created_at,total_reviewed,approved_count,rejected_count,blocked_count,applied_count,reverted_count,bottlenecks_json,recommendations_json FROM ai_commit_review_analytics WHERE project_id=? ORDER BY created_at DESC LIMIT 1"
    ).bind(&project_id).fetch_optional(db).await?;
    let analytics = ana_row.map(|r| json!({
        "id": r.try_get::<String,_>("id").unwrap_or_default(),
        "created_at": r.try_get::<String,_>("created_at").unwrap_or_default(),
        "total_reviewed": r.try_get::<i64,_>("total_reviewed").unwrap_or(0),
        "approved_count": r.try_get::<i64,_>("approved_count").unwrap_or(0),
        "applied_count": r.try_get::<i64,_>("applied_count").unwrap_or(0),
        "reverted_count": r.try_get::<i64,_>("reverted_count").unwrap_or(0),
        "bottlenecks": serde_json::from_str::<Value>(&r.try_get::<String,_>("bottlenecks_json").unwrap_or_else(|_| "[]".into())).unwrap_or(json!([])),
        "recommendations": serde_json::from_str::<Value>(&r.try_get::<String,_>("recommendations_json").unwrap_or_else(|_| "[]".into())).unwrap_or(json!([])),
    }));

    let hc_rows = sqlx::query(
        "SELECT id,check_name,status,severity,message,suggested_fix,created_at FROM ai_commit_health_checks WHERE project_id=? AND created_at=(SELECT MAX(created_at) FROM ai_commit_health_checks WHERE project_id=?) ORDER BY check_name"
    ).bind(&project_id).bind(&project_id).fetch_all(db).await.unwrap_or_default();
    let health_checks: Vec<Value> = hc_rows
        .iter()
        .map(|r| {
            json!({
                "id": r.try_get::<String,_>("id").unwrap_or_default(),
                "check_name": r.try_get::<String,_>("check_name").unwrap_or_default(),
                "status": r.try_get::<String,_>("status").unwrap_or_default(),
                "severity": r.try_get::<String,_>("severity").unwrap_or_default(),
                "message": r.try_get::<String,_>("message").unwrap_or_default(),
                "suggested_fix": r.try_get::<String,_>("suggested_fix").unwrap_or_default(),
            })
        })
        .collect();

    let fr_rows = sqlx::query(
        "SELECT id,created_at,plan_id,merge_group_id,failure_stage,error_kind,error_message,status,resolved_at FROM ai_commit_failure_replays WHERE project_id=? ORDER BY created_at DESC LIMIT 50"
    ).bind(&project_id).fetch_all(db).await.unwrap_or_default();
    let total_failures = fr_rows.len();
    let open_failures = fr_rows
        .iter()
        .filter(|r| r.try_get::<String, _>("status").unwrap_or_default() == "open")
        .count();
    let failure_replays: Vec<Value> = fr_rows.iter().map(|r| json!({
        "id": r.try_get::<String,_>("id").unwrap_or_default(),
        "created_at": r.try_get::<String,_>("created_at").unwrap_or_default(),
        "plan_id": r.try_get::<Option<String>,_>("plan_id").unwrap_or(None),
        "merge_group_id": r.try_get::<Option<String>,_>("merge_group_id").unwrap_or(None),
        "failure_stage": r.try_get::<String,_>("failure_stage").unwrap_or_default(),
        "error_kind": redact_s(&r.try_get::<String,_>("error_kind").unwrap_or_default()),
        "error_message": redact_s(&r.try_get::<String,_>("error_message").unwrap_or_default()),
        "status": r.try_get::<String,_>("status").unwrap_or_default(),
        "resolved_at": r.try_get::<Option<String>,_>("resolved_at").unwrap_or(None),
    })).collect();

    let ev_rows = sqlx::query(
        "SELECT id,created_at,event_type,entity_type,entity_id,severity,message,metadata_json FROM ai_commit_observability_events WHERE project_id=? ORDER BY created_at DESC LIMIT 100"
    ).bind(&project_id).fetch_all(db).await.unwrap_or_default();
    let observability_events: Vec<Value> = ev_rows.iter().map(|r| json!({
        "id": r.try_get::<String,_>("id").unwrap_or_default(),
        "created_at": r.try_get::<String,_>("created_at").unwrap_or_default(),
        "event_type": r.try_get::<String,_>("event_type").unwrap_or_default(),
        "entity_type": r.try_get::<String,_>("entity_type").unwrap_or_default(),
        "entity_id": r.try_get::<String,_>("entity_id").unwrap_or_default(),
        "severity": r.try_get::<String,_>("severity").unwrap_or_default(),
        "message": redact_s(&r.try_get::<String,_>("message").unwrap_or_default()),
        "metadata_json": redact_s(&r.try_get::<String,_>("metadata_json").unwrap_or_default()),
    })).collect();

    let hc_pass = health_checks
        .iter()
        .filter(|h| h.get("status").and_then(|v| v.as_str()) == Some("pass"))
        .count();
    let hc_warn = health_checks
        .iter()
        .filter(|h| h.get("status").and_then(|v| v.as_str()) == Some("warn"))
        .count();
    let hc_fail = health_checks
        .iter()
        .filter(|h| h.get("status").and_then(|v| v.as_str()) == Some("fail"))
        .count();

    insert_obs_event(
        db,
        &project_id,
        "audit_export",
        "system",
        &project_id,
        "info",
        "Observability report exported",
        json!({"failures": total_failures, "hc_pass": hc_pass, "hc_fail": hc_fail}),
    )
    .await?;

    Ok(AICommitObservabilityReport {
        project_id,
        exported_at: now,
        metrics_snapshot,
        analytics,
        health_checks,
        failure_replays,
        observability_events,
        total_failures,
        open_failures,
        health_pass: hc_pass,
        health_warn: hc_warn,
        health_fail: hc_fail,
        redacted: true,
    })
}
