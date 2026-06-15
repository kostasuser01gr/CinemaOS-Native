// commands::ai_commit_intelligence — Phase M: Commit Intelligence + Plan Merge + Human Review Queue.
//
// Upgrades the Safe Commit Orchestrator from a single-plan system into an intelligent review
// workflow: plan comparison, resolution suggestions, merge groups, and a human review queue.
//
// SECURITY invariants:
//   - Status mutations require confirm=true where noted.
//   - No Gemini API calls. No image generation. No Veo generation.
//   - No secrets stored. Token-shaped values redacted in queue report.
//   - Merge apply calls Phase L apply helpers per-plan.
//   - Revert/apply history is never deleted. All tables append-only.
//   - Phase L transactional guarantees preserved: each plan applied in its own transaction.

use crate::commands::ai_commit_orchestrator::{
    apply_insert, apply_update, AICommitOperation, AICommitPlan, CommitConflict,
};
use crate::error::{AppError, AppResult};
use crate::state::AppState;
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use tauri::State;
use uuid::Uuid;

// ---------- id + redact helpers (local) ----------

fn nid() -> String {
    Uuid::new_v4().simple().to_string()[..16].to_string()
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

fn redact_opt(s: Option<String>) -> Option<String> {
    s.map(|v| redact_s(&v))
}

// ---------- types ----------

#[derive(Debug, Clone, Serialize, Deserialize, sqlx::FromRow)]
pub struct AICommitQueueRow {
    pub id: String,
    pub created_at: String,
    pub updated_at: String,
    pub project_id: String,
    pub draft_id: String,
    pub plan_id: String,
    pub queue_status: String,
    pub priority: String,
    pub reviewer: Option<String>,
    pub assigned_to: Option<String>,
    pub review_notes: Option<String>,
    pub blocker_count: i64,
    pub warning_count: i64,
    pub target_tables_json: String,
    pub due_at: Option<String>,
    pub actor: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, sqlx::FromRow)]
pub struct AICommitPlanLink {
    pub id: String,
    pub created_at: String,
    pub project_id: String,
    pub source_plan_id: String,
    pub target_plan_id: String,
    pub relation_type: String,
    pub severity: String,
    pub message: String,
    pub metadata_json: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, sqlx::FromRow)]
pub struct AICommitResolutionSuggestion {
    pub id: String,
    pub created_at: String,
    pub project_id: String,
    pub draft_id: String,
    pub plan_id: String,
    pub conflict_path: String,
    pub conflict_area: String,
    pub severity: String,
    pub suggestion_type: String,
    pub suggested_patch_json: String,
    pub message: String,
    pub status: String,
    pub actor: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, sqlx::FromRow)]
pub struct AICommitMergeGroup {
    pub id: String,
    pub created_at: String,
    pub project_id: String,
    pub status: String,
    pub title: String,
    pub description: String,
    pub merged_plan_json: String,
    pub blockers_json: String,
    pub warnings_json: String,
    pub actor: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, sqlx::FromRow)]
pub struct AICommitMergeItem {
    pub id: String,
    pub merge_group_id: String,
    pub plan_id: String,
    pub draft_id: String,
    pub ord: i64,
    pub status: String,
    pub reason: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AICommitPlanComparison {
    pub left_plan_id: String,
    pub right_plan_id: String,
    pub relation_type: String,
    pub severity: String,
    pub conflicts: Vec<CommitConflict>,
    pub shared_targets: Vec<String>,
    pub safe_to_apply_together: bool,
    pub recommended_order: Vec<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AICommitMergeGroupResult {
    pub group: AICommitMergeGroup,
    pub items: Vec<AICommitMergeItem>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AICommitMergeApplyResult {
    pub group_id: String,
    pub status: String,
    pub plans_applied: i64,
    pub plans_failed: i64,
    pub message: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AICommitQueueReport {
    pub project_id: String,
    pub exported_at: String,
    pub queue: Vec<AICommitQueueRow>,
    pub total: i64,
    pub pending: i64,
    pub in_review: i64,
    pub approved: i64,
    pub rejected: i64,
    pub applied: i64,
    pub blocked: i64,
    pub plan_links: Vec<AICommitPlanLink>,
    pub redacted: bool,
}

// ---------- helpers ----------

/// Compare two plans' operations and content; store plan links. Returns comparison result.
async fn compare_plans_inner(
    db: &sqlx::SqlitePool,
    left_id: &str,
    right_id: &str,
    now: &str,
) -> AppResult<AICommitPlanComparison> {
    let left = sqlx::query_as::<_, AICommitPlan>("SELECT * FROM ai_commit_plans WHERE id = ?")
        .bind(left_id)
        .fetch_optional(db)
        .await?
        .ok_or_else(|| AppError::NotFound(format!("plan {left_id} not found")))?;
    let right = sqlx::query_as::<_, AICommitPlan>("SELECT * FROM ai_commit_plans WHERE id = ?")
        .bind(right_id)
        .fetch_optional(db)
        .await?
        .ok_or_else(|| AppError::NotFound(format!("plan {right_id} not found")))?;

    let left_ops = sqlx::query_as::<_, AICommitOperation>(
        "SELECT * FROM ai_commit_operations WHERE commit_plan_id = ? ORDER BY op_index",
    )
    .bind(left_id)
    .fetch_all(db)
    .await?;

    let right_ops = sqlx::query_as::<_, AICommitOperation>(
        "SELECT * FROM ai_commit_operations WHERE commit_plan_id = ? ORDER BY op_index",
    )
    .bind(right_id)
    .fetch_all(db)
    .await?;

    // Shared target tables
    let left_tables: std::collections::HashSet<String> = left_ops
        .iter()
        .filter(|o| o.operation_type == "insert" || o.operation_type == "update")
        .map(|o| o.target_table.clone())
        .collect();
    let right_tables: std::collections::HashSet<String> = right_ops
        .iter()
        .filter(|o| o.operation_type == "insert" || o.operation_type == "update")
        .map(|o| o.target_table.clone())
        .collect();
    let shared_tables: Vec<String> = left_tables.intersection(&right_tables).cloned().collect();

    // Direct row conflicts: same table + same target_id
    let mut conflicts: Vec<CommitConflict> = Vec::new();
    let mut shared_targets: Vec<String> = Vec::new();

    for lo in &left_ops {
        if lo.target_id.is_none() {
            continue;
        }
        for ro in &right_ops {
            if ro.target_id.is_none() {
                continue;
            }
            if lo.target_table == ro.target_table && lo.target_id == ro.target_id {
                let key = format!(
                    "{}/{}",
                    lo.target_table,
                    lo.target_id.as_deref().unwrap_or("")
                );
                if !shared_targets.contains(&key) {
                    shared_targets.push(key.clone());
                }
                if lo.operation_type != "skip" && ro.operation_type != "skip" {
                    conflicts.push(CommitConflict {
                        severity: "blocker".into(),
                        area: lo.target_table.clone(),
                        message: format!(
                            "Both plans target the same row: {key} ({} vs {})",
                            lo.operation_type, ro.operation_type
                        ),
                        path: format!("/{key}"),
                        suggested_fix: "Use merge group to combine or exclude one plan".into(),
                    });
                }
            }
        }
    }

    // Title/name duplicate inserts (same table, same content key)
    for lo in left_ops.iter().filter(|o| o.operation_type == "insert") {
        let la: Value = serde_json::from_str(&lo.after_json).unwrap_or(json!({}));
        for ro in right_ops
            .iter()
            .filter(|o| o.operation_type == "insert" && o.target_table == lo.target_table)
        {
            let ra: Value = serde_json::from_str(&ro.after_json).unwrap_or(json!({}));
            let key = match lo.target_table.as_str() {
                "scenes" => ("title", la.pointer("/title"), ra.pointer("/title")),
                "characters" => ("name", la.pointer("/name"), ra.pointer("/name")),
                "locations" => ("name", la.pointer("/name"), ra.pointer("/name")),
                "prompts" => ("body", la.pointer("/body"), ra.pointer("/body")),
                _ => continue,
            };
            if let (Some(lv), Some(rv)) = (key.1, key.2) {
                if lv == rv && !lv.as_str().unwrap_or("").is_empty() {
                    let msg = format!(
                        "Duplicate {} '{}' inserted by both plans in {}",
                        key.0,
                        lv.as_str().unwrap_or("?"),
                        lo.target_table
                    );
                    conflicts.push(CommitConflict {
                        severity: "warning".into(),
                        area: lo.target_table.clone(),
                        message: msg,
                        path: format!("/{}/{}", lo.target_table, key.0),
                        suggested_fix: "Rename one or use merge group to deduplicate".into(),
                    });
                }
            }
        }
    }

    // Determine relation and severity
    let has_blockers = conflicts.iter().any(|c| c.severity == "blocker");
    let has_warnings = conflicts.iter().any(|c| c.severity == "warning");
    let safe_to_apply_together = !has_blockers;

    let (relation_type, severity) = if has_blockers {
        ("conflicts_with".to_string(), "blocker".to_string())
    } else if !shared_tables.is_empty() {
        (
            "merge_candidate".to_string(),
            if has_warnings { "warning" } else { "info" }.to_string(),
        )
    } else {
        ("depends_on".to_string(), "info".to_string())
    };

    // Recommended order: character_bible first, then location_bible, then scene_plan, then prompt_pack
    let order_score = |at: &str| match at {
        "character_bible" => 0,
        "location_bible" => 1,
        "scene_plan" => 2,
        "prompt_pack" => 3,
        _ => 4,
    };
    let mut ordered = vec![
        (order_score(&left.artifact_type), left_id.to_string()),
        (order_score(&right.artifact_type), right_id.to_string()),
    ];
    ordered.sort_by_key(|(s, _)| *s);
    let recommended_order: Vec<String> = ordered.into_iter().map(|(_, id)| id).collect();

    // Store link
    let link_id = nid();
    sqlx::query(
        "INSERT OR IGNORE INTO ai_commit_plan_links
         (id, created_at, project_id, source_plan_id, target_plan_id, relation_type, severity, message, metadata_json)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
    )
    .bind(&link_id)
    .bind(now)
    .bind(&left.project_id)
    .bind(left_id)
    .bind(right_id)
    .bind(&relation_type)
    .bind(&severity)
    .bind(format!("{} conflict(s), {} warning(s)", conflicts.iter().filter(|c| c.severity == "blocker").count(), conflicts.iter().filter(|c| c.severity == "warning").count()))
    .bind(json!({"conflicts_count": conflicts.len(), "shared_tables": shared_tables}).to_string())
    .execute(db)
    .await?;

    Ok(AICommitPlanComparison {
        left_plan_id: left_id.to_string(),
        right_plan_id: right_id.to_string(),
        relation_type,
        severity,
        conflicts,
        shared_targets,
        safe_to_apply_together,
        recommended_order,
    })
}

/// Apply a single plan using Phase L transactional guarantees. Returns (rows_applied, snapshot_id).
async fn apply_plan_for_merge(
    db: &sqlx::SqlitePool,
    plan_id: &str,
    now: &str,
) -> AppResult<(i64, String)> {
    // Load plan
    let plan = sqlx::query_as::<_, AICommitPlan>("SELECT * FROM ai_commit_plans WHERE id = ?")
        .bind(plan_id)
        .fetch_optional(db)
        .await?
        .ok_or_else(|| AppError::NotFound(format!("plan {plan_id} not found")))?;

    if plan.status != "planned" {
        return Err(AppError::Invalid(format!(
            "Plan {plan_id} status is '{}'; only 'planned' plans can be applied",
            plan.status
        )));
    }

    let blockers: Vec<Value> = serde_json::from_str(&plan.blockers_json).unwrap_or_default();
    if !blockers.is_empty() {
        return Err(AppError::Invalid(format!(
            "Plan {plan_id} has {} blocker(s)",
            blockers.len()
        )));
    }

    let (draft_id, project_id, draft_status): (String, String, String) =
        sqlx::query_as("SELECT id, project_id, status FROM ai_draft_artifacts WHERE id = ?")
            .bind(&plan.draft_id)
            .fetch_optional(db)
            .await?
            .ok_or_else(|| AppError::NotFound(format!("draft {} not found", plan.draft_id)))?;

    if draft_status != "approved" {
        return Err(AppError::Invalid(format!(
            "Draft {draft_id} status is '{draft_status}'; must be 'approved'"
        )));
    }

    let ops = sqlx::query_as::<_, AICommitOperation>(
        "SELECT * FROM ai_commit_operations WHERE commit_plan_id = ? ORDER BY op_index",
    )
    .bind(plan_id)
    .fetch_all(db)
    .await?;

    // Pre-apply snapshot
    let snapshot_id = nid();
    let target_tables: Vec<String> =
        serde_json::from_str(&plan.target_tables_json).unwrap_or_default();
    let mut snapshot_data = serde_json::Map::new();
    let mut total_rows: i64 = 0;
    for table in &target_tables {
        if matches!(
            table.as_str(),
            "scenes" | "characters" | "locations" | "prompts"
        ) {
            let count: i64 = sqlx::query_scalar(&format!(
                "SELECT COUNT(*) FROM {table} WHERE project_id = ?"
            ))
            .bind(&project_id)
            .fetch_one(db)
            .await
            .unwrap_or(0);
            snapshot_data.insert(table.clone(), json!({"count": count}));
            total_rows += count;
        }
    }

    // Build undo manifest
    let mut undo_inserts: Vec<Value> = Vec::new();
    let mut undo_updates: Vec<Value> = Vec::new();
    for op in &ops {
        if op.operation_type == "insert" && op.target_id.is_some() {
            undo_inserts.push(json!({"table": op.target_table, "id": op.target_id}));
        } else if op.operation_type == "update" && op.target_id.is_some() {
            let before: Value = serde_json::from_str(&op.before_json).unwrap_or(json!({}));
            undo_updates
                .push(json!({"table": op.target_table, "id": op.target_id, "before": before}));
        }
    }
    let undo_json = json!({"inserts": undo_inserts, "updates": undo_updates}).to_string();
    let undo_id = nid();

    // Transaction
    let mut tx = db.begin().await?;

    sqlx::query(
        "INSERT INTO ai_commit_snapshots
         (id, commit_plan_id, project_id, snapshot_json, row_count, target_tables_json, actor)
         VALUES (?, ?, ?, ?, ?, ?, 'system')",
    )
    .bind(&snapshot_id)
    .bind(plan_id)
    .bind(&project_id)
    .bind(serde_json::to_string(&snapshot_data).unwrap_or_else(|_| "{}".to_string()))
    .bind(total_rows)
    .bind(&plan.target_tables_json)
    .execute(&mut *tx)
    .await?;

    sqlx::query(
        "INSERT INTO ai_commit_undo_records
         (id, commit_plan_id, project_id, undo_json, status) VALUES (?, ?, ?, ?, 'available')",
    )
    .bind(&undo_id)
    .bind(plan_id)
    .bind(&project_id)
    .bind(&undo_json)
    .execute(&mut *tx)
    .await?;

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
                sqlx::query("UPDATE ai_commit_operations SET status='skipped' WHERE id=?")
                    .bind(&op.id)
                    .execute(&mut *tx)
                    .await?;
            }
        }
    }

    sqlx::query("UPDATE ai_draft_artifacts SET status='committed', committed_at=?, committed_by='user', updated_at=? WHERE id=?")
        .bind(now).bind(now).bind(&draft_id).execute(&mut *tx).await?;

    sqlx::query(
        "INSERT INTO ai_draft_review_events
         (id, draft_id, event_type, from_status, to_status, message, actor, metadata_json)
         VALUES (lower(hex(randomblob(8))), ?, 'committed', 'approved', 'committed', ?, 'user', ?)",
    )
    .bind(&draft_id)
    .bind(format!(
        "{rows_applied} row(s) committed via merge-plan {plan_id}"
    ))
    .bind(json!({"plan_id": plan_id, "rows_applied": rows_applied, "via_merge": true}).to_string())
    .execute(&mut *tx)
    .await?;

    sqlx::query("UPDATE ai_commit_plans SET status='applied', applied_at=?, rows_applied=?, snapshot_id=? WHERE id=?")
        .bind(now).bind(rows_applied).bind(&snapshot_id).bind(plan_id)
        .execute(&mut *tx).await?;

    tx.commit().await?;
    Ok((rows_applied, snapshot_id))
}

// ---------- commands ----------

#[tauri::command]
pub async fn enqueue_ai_commit_plan(
    state: State<'_, AppState>,
    plan_id: String,
    priority: Option<String>,
) -> AppResult<AICommitQueueRow> {
    let db = &state.db;
    let plan = sqlx::query_as::<_, AICommitPlan>("SELECT * FROM ai_commit_plans WHERE id = ?")
        .bind(&plan_id)
        .fetch_optional(db)
        .await?
        .ok_or_else(|| AppError::NotFound(format!("plan {plan_id} not found")))?;

    let blockers: Vec<Value> = serde_json::from_str(&plan.blockers_json).unwrap_or_default();
    let warnings: Vec<Value> = serde_json::from_str(&plan.warnings_json).unwrap_or_default();
    let blocker_count = blockers.len() as i64;
    let warning_count = warnings.len() as i64;
    let queue_status = if blocker_count > 0 {
        "blocked"
    } else {
        "pending"
    }
    .to_string();
    let prio = priority.as_deref().unwrap_or("normal").to_string();
    let now = chrono::Utc::now()
        .format("%Y-%m-%dT%H:%M:%S%.3fZ")
        .to_string();
    let id = nid();

    sqlx::query(
        "INSERT INTO ai_commit_review_queue
         (id, created_at, updated_at, project_id, draft_id, plan_id, queue_status, priority,
          blocker_count, warning_count, target_tables_json, actor)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'user')",
    )
    .bind(&id)
    .bind(&now)
    .bind(&now)
    .bind(&plan.project_id)
    .bind(&plan.draft_id)
    .bind(&plan_id)
    .bind(&queue_status)
    .bind(&prio)
    .bind(blocker_count)
    .bind(warning_count)
    .bind(&plan.target_tables_json)
    .execute(db)
    .await?;

    let row =
        sqlx::query_as::<_, AICommitQueueRow>("SELECT * FROM ai_commit_review_queue WHERE id = ?")
            .bind(&id)
            .fetch_one(db)
            .await?;

    Ok(row)
}

#[tauri::command]
pub async fn list_ai_commit_review_queue(
    state: State<'_, AppState>,
    project_id: String,
) -> AppResult<Vec<AICommitQueueRow>> {
    let db = &state.db;
    let rows = sqlx::query_as::<_, AICommitQueueRow>(
        "SELECT * FROM ai_commit_review_queue WHERE project_id = ? ORDER BY created_at DESC",
    )
    .bind(&project_id)
    .fetch_all(db)
    .await?;
    Ok(rows)
}

#[tauri::command]
pub async fn update_ai_commit_queue_status(
    state: State<'_, AppState>,
    confirm: bool,
    queue_id: String,
    status: String,
    notes: Option<String>,
) -> AppResult<AICommitQueueRow> {
    let mutation_statuses = ["approved", "rejected", "blocked", "applied", "reverted"];
    if mutation_statuses.contains(&status.as_str()) && !confirm {
        return Err(AppError::ConfirmRequired {
            action: format!("update_ai_commit_queue_status to {status}"),
            credits: 0,
        });
    }
    let db = &state.db;
    let row =
        sqlx::query_as::<_, AICommitQueueRow>("SELECT * FROM ai_commit_review_queue WHERE id = ?")
            .bind(&queue_id)
            .fetch_optional(db)
            .await?
            .ok_or_else(|| AppError::NotFound(format!("queue row {queue_id} not found")))?;

    let valid = [
        "pending",
        "in_review",
        "approved",
        "rejected",
        "applied",
        "reverted",
        "blocked",
    ];
    if !valid.contains(&status.as_str()) {
        return Err(AppError::Invalid(format!(
            "invalid queue_status '{status}'"
        )));
    }

    let now = chrono::Utc::now()
        .format("%Y-%m-%dT%H:%M:%S%.3fZ")
        .to_string();
    if let Some(n) = &notes {
        sqlx::query(
            "UPDATE ai_commit_review_queue SET queue_status=?, review_notes=?, updated_at=? WHERE id=?",
        )
        .bind(&status).bind(n).bind(&now).bind(&queue_id)
        .execute(db).await?;
    } else {
        sqlx::query("UPDATE ai_commit_review_queue SET queue_status=?, updated_at=? WHERE id=?")
            .bind(&status)
            .bind(&now)
            .bind(&queue_id)
            .execute(db)
            .await?;
    }
    let _ = row;
    let updated =
        sqlx::query_as::<_, AICommitQueueRow>("SELECT * FROM ai_commit_review_queue WHERE id = ?")
            .bind(&queue_id)
            .fetch_one(db)
            .await?;
    Ok(updated)
}

#[tauri::command]
pub async fn compare_ai_commit_plans(
    state: State<'_, AppState>,
    left_plan_id: String,
    right_plan_id: String,
) -> AppResult<AICommitPlanComparison> {
    let db = &state.db;
    let now = chrono::Utc::now()
        .format("%Y-%m-%dT%H:%M:%S%.3fZ")
        .to_string();
    compare_plans_inner(db, &left_plan_id, &right_plan_id, &now).await
}

#[tauri::command]
pub async fn inspect_ai_commit_plan_links(
    state: State<'_, AppState>,
    project_id: String,
) -> AppResult<Vec<AICommitPlanLink>> {
    let db = &state.db;
    let links = sqlx::query_as::<_, AICommitPlanLink>(
        "SELECT * FROM ai_commit_plan_links WHERE project_id = ? ORDER BY created_at DESC",
    )
    .bind(&project_id)
    .fetch_all(db)
    .await?;
    Ok(links)
}

#[tauri::command]
pub async fn generate_ai_commit_resolution_suggestions(
    state: State<'_, AppState>,
    plan_id: String,
) -> AppResult<Vec<AICommitResolutionSuggestion>> {
    let db = &state.db;
    let plan = sqlx::query_as::<_, AICommitPlan>("SELECT * FROM ai_commit_plans WHERE id = ?")
        .bind(&plan_id)
        .fetch_optional(db)
        .await?
        .ok_or_else(|| AppError::NotFound(format!("plan {plan_id} not found")))?;

    let now = chrono::Utc::now()
        .format("%Y-%m-%dT%H:%M:%S%.3fZ")
        .to_string();

    let blockers: Vec<CommitConflict> =
        serde_json::from_str(&plan.blockers_json).unwrap_or_default();
    let warnings: Vec<CommitConflict> =
        serde_json::from_str(&plan.warnings_json).unwrap_or_default();
    let all_conflicts: Vec<CommitConflict> = blockers.into_iter().chain(warnings).collect();

    let mut suggestions: Vec<AICommitResolutionSuggestion> = Vec::new();

    for conflict in &all_conflicts {
        let (suggestion_type, patch, msg) = match (
            conflict.area.as_str(),
            conflict.message.to_lowercase().as_str(),
        ) {
            (_, m) if m.contains("has no items") || m.contains("empty or missing") => (
                "skip",
                json!({"action": "skip_plan", "reason": "no items"}),
                format!("Skip empty {} — add items and re-plan", conflict.area),
            ),
            (_, m) if m.contains("duplicate title") => (
                "rename",
                json!({"field": "title", "suffix": " (v2)"}),
                "Rename duplicate scene title by appending a suffix".into(),
            ),
            (_, m) if m.contains("duplicate name") && conflict.area == "character_bible" => (
                "update_existing",
                json!({"action": "merge_with_existing_character"}),
                "Update existing character instead of inserting duplicate".into(),
            ),
            (_, m) if m.contains("duplicate name") && conflict.area == "location_bible" => (
                "update_existing",
                json!({"action": "merge_with_existing_location"}),
                "Update existing location instead of inserting duplicate".into(),
            ),
            (_, m) if m.contains("qa_suggestions") => (
                "manual_review",
                json!({"reason": "qa_suggestions_require_manual"}),
                "Apply QA suggestions manually — no auto-commit path exists".into(),
            ),
            (_, m) if m.contains("unsupported type") => (
                "manual_review",
                json!({"reason": "unsupported_artifact_type"}),
                "Unsupported artifact type — handle manually".into(),
            ),
            (_, m) if m.contains(">12") || m.contains("12 scenes") => (
                "split_plan",
                json!({"recommended_split": 2}),
                "Split scene plan into two smaller plans of ≤12 scenes each".into(),
            ),
            (_, m) if m.contains("image_future") || m.contains("video_future") => (
                "manual_review",
                json!({"route": "downgrade_to_planner"}),
                "Route requires image/video generation — reassign to planner route for now".into(),
            ),
            (_, m) if m.contains("visual_notes") => (
                "skip",
                json!({"field": "visual_notes", "action": "add_visual_notes"}),
                "Add visual_notes to character before committing".into(),
            ),
            (_, m) if m.contains("lighting") => (
                "manual_review",
                json!({"field": "lighting", "action": "add_lighting"}),
                "Add lighting info to location before committing".into(),
            ),
            (_, m) if m.contains("must be 'approved'") || m.contains("status is") => (
                "manual_review",
                json!({"action": "approve_draft_first"}),
                "Approve the draft before creating a commit plan".into(),
            ),
            _ => (
                "manual_review",
                json!({"reason": "unrecognized_conflict"}),
                format!("Manual review required: {}", conflict.message),
            ),
        };

        let sid = nid();
        sqlx::query(
            "INSERT INTO ai_commit_resolution_suggestions
             (id, created_at, project_id, draft_id, plan_id, conflict_path, conflict_area,
              severity, suggestion_type, suggested_patch_json, message, status, actor)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'open', 'system')",
        )
        .bind(&sid)
        .bind(&now)
        .bind(&plan.project_id)
        .bind(&plan.draft_id)
        .bind(&plan_id)
        .bind(&conflict.path)
        .bind(&conflict.area)
        .bind(&conflict.severity)
        .bind(suggestion_type)
        .bind(patch.to_string())
        .bind(&msg)
        .execute(db)
        .await?;

        suggestions.push(AICommitResolutionSuggestion {
            id: sid,
            created_at: now.clone(),
            project_id: plan.project_id.clone(),
            draft_id: plan.draft_id.clone(),
            plan_id: plan_id.clone(),
            conflict_path: conflict.path.clone(),
            conflict_area: conflict.area.clone(),
            severity: conflict.severity.clone(),
            suggestion_type: suggestion_type.to_string(),
            suggested_patch_json: patch.to_string(),
            message: msg,
            status: "open".into(),
            actor: "system".into(),
        });
    }

    // If no conflicts at all, produce an info suggestion
    if suggestions.is_empty() {
        let sid = nid();
        let msg = "No conflicts detected — plan is safe to apply directly".to_string();
        sqlx::query(
            "INSERT INTO ai_commit_resolution_suggestions
             (id, created_at, project_id, draft_id, plan_id, conflict_path, conflict_area,
              severity, suggestion_type, suggested_patch_json, message, status, actor)
             VALUES (?, ?, ?, ?, ?, '/', 'plan', 'info', 'manual_review', '{}', ?, 'open', 'system')",
        )
        .bind(&sid).bind(&now).bind(&plan.project_id).bind(&plan.draft_id).bind(&plan_id)
        .bind(&msg)
        .execute(db).await?;
        suggestions.push(AICommitResolutionSuggestion {
            id: sid,
            created_at: now.clone(),
            project_id: plan.project_id.clone(),
            draft_id: plan.draft_id.clone(),
            plan_id: plan_id.clone(),
            conflict_path: "/".into(),
            conflict_area: "plan".into(),
            severity: "info".into(),
            suggestion_type: "manual_review".into(),
            suggested_patch_json: "{}".into(),
            message: msg,
            status: "open".into(),
            actor: "system".into(),
        });
    }

    Ok(suggestions)
}

#[tauri::command]
pub async fn apply_ai_commit_resolution_suggestion(
    state: State<'_, AppState>,
    confirm: bool,
    suggestion_id: String,
) -> AppResult<AICommitResolutionSuggestion> {
    if !confirm {
        return Err(AppError::ConfirmRequired {
            action: "apply_ai_commit_resolution_suggestion".into(),
            credits: 0,
        });
    }
    let db = &state.db;
    let sug = sqlx::query_as::<_, AICommitResolutionSuggestion>(
        "SELECT * FROM ai_commit_resolution_suggestions WHERE id = ?",
    )
    .bind(&suggestion_id)
    .fetch_optional(db)
    .await?
    .ok_or_else(|| AppError::NotFound(format!("suggestion {suggestion_id} not found")))?;

    if sug.status != "open" {
        return Err(AppError::Invalid(format!(
            "Suggestion is already '{}'; only open suggestions can be accepted",
            sug.status
        )));
    }

    sqlx::query("UPDATE ai_commit_resolution_suggestions SET status='accepted' WHERE id=?")
        .bind(&suggestion_id)
        .execute(db)
        .await?;

    // Append review event
    sqlx::query(
        "INSERT INTO ai_draft_review_events
         (id, draft_id, event_type, from_status, to_status, message, actor, metadata_json)
         VALUES (lower(hex(randomblob(8))), ?, 'note_added', null, null, ?, 'user', ?)",
    )
    .bind(&sug.draft_id)
    .bind(format!(
        "Resolution suggestion accepted: {} ({})",
        sug.suggestion_type, sug.message
    ))
    .bind(
        json!({"suggestion_id": suggestion_id, "suggestion_type": sug.suggestion_type}).to_string(),
    )
    .execute(db)
    .await?;

    let updated = sqlx::query_as::<_, AICommitResolutionSuggestion>(
        "SELECT * FROM ai_commit_resolution_suggestions WHERE id = ?",
    )
    .bind(&suggestion_id)
    .fetch_one(db)
    .await?;
    Ok(updated)
}

#[tauri::command]
pub async fn create_ai_commit_merge_group(
    state: State<'_, AppState>,
    project_id: String,
    plan_ids: Vec<String>,
    title: Option<String>,
) -> AppResult<AICommitMergeGroupResult> {
    if plan_ids.is_empty() {
        return Err(AppError::Invalid("plan_ids must not be empty".into()));
    }
    let db = &state.db;
    let now = chrono::Utc::now()
        .format("%Y-%m-%dT%H:%M:%S%.3fZ")
        .to_string();

    // Validate all plans exist, same project, status=planned
    let mut plans: Vec<AICommitPlan> = Vec::new();
    for pid in &plan_ids {
        let plan = sqlx::query_as::<_, AICommitPlan>("SELECT * FROM ai_commit_plans WHERE id = ?")
            .bind(pid)
            .fetch_optional(db)
            .await?
            .ok_or_else(|| AppError::NotFound(format!("plan {pid} not found")))?;
        if plan.project_id != project_id {
            return Err(AppError::Invalid(format!(
                "plan {pid} belongs to a different project"
            )));
        }
        if plan.status != "planned" {
            return Err(AppError::Invalid(format!(
                "plan {pid} status is '{}'; only 'planned' plans can be merged",
                plan.status
            )));
        }
        plans.push(plan);
    }

    // Aggregate target tables + blockers + warnings
    let mut all_tables: std::collections::HashSet<String> = std::collections::HashSet::new();
    let mut all_blockers: Vec<Value> = Vec::new();
    let mut all_warnings: Vec<Value> = Vec::new();
    for plan in &plans {
        let tbs: Vec<String> = serde_json::from_str(&plan.target_tables_json).unwrap_or_default();
        for t in tbs {
            all_tables.insert(t);
        }
        let bl: Vec<Value> = serde_json::from_str(&plan.blockers_json).unwrap_or_default();
        for b in bl {
            all_blockers.push(b);
        }
        let wn: Vec<Value> = serde_json::from_str(&plan.warnings_json).unwrap_or_default();
        for w in wn {
            all_warnings.push(w);
        }
    }

    // Compare adjacent plans for inter-plan conflicts
    for i in 0..plan_ids.len() {
        for j in (i + 1)..plan_ids.len() {
            let cmp = compare_plans_inner(db, &plan_ids[i], &plan_ids[j], &now).await?;
            for c in cmp
                .conflicts
                .into_iter()
                .filter(|c| c.severity == "blocker")
            {
                all_blockers.push(json!({"severity": "blocker", "area": c.area, "message": c.message, "path": c.path, "inter_plan": true}));
            }
        }
    }

    let group_id = nid();
    let group_title = title
        .as_deref()
        .unwrap_or(&format!("Merge {} plans", plan_ids.len()))
        .to_string();

    // Determine artifact type order for merged_plan_json
    let order_score = |at: &str| match at {
        "character_bible" => 0,
        "location_bible" => 1,
        "scene_plan" => 2,
        "prompt_pack" => 3,
        _ => 4,
    };
    let mut ordered_plans: Vec<&AICommitPlan> = plans.iter().collect();
    ordered_plans.sort_by_key(|p| order_score(p.artifact_type.as_str()));
    let merged_plan = json!({
        "plan_count": plan_ids.len(),
        "ordered_plans": ordered_plans.iter().map(|p| json!({"plan_id": p.id, "artifact_type": p.artifact_type, "rows_planned": p.rows_planned})).collect::<Vec<_>>(),
        "target_tables": all_tables.iter().collect::<Vec<_>>(),
    });

    sqlx::query(
        "INSERT INTO ai_commit_merge_groups
         (id, created_at, project_id, status, title, description, merged_plan_json, blockers_json, warnings_json, actor)
         VALUES (?, ?, ?, 'draft', ?, '', ?, ?, ?, 'user')",
    )
    .bind(&group_id).bind(&now).bind(&project_id).bind(&group_title)
    .bind(merged_plan.to_string())
    .bind(json!(all_blockers).to_string())
    .bind(json!(all_warnings).to_string())
    .execute(db).await?;

    let mut items: Vec<AICommitMergeItem> = Vec::new();
    for (i, plan) in ordered_plans.iter().enumerate() {
        let item_id = nid();
        let item_status = if all_blockers.iter().any(|b| {
            b.get("inter_plan")
                .and_then(Value::as_bool)
                .unwrap_or(false)
        }) {
            "conflict"
        } else {
            "included"
        };
        sqlx::query(
            "INSERT INTO ai_commit_merge_items (id, merge_group_id, plan_id, draft_id, ord, status)
             VALUES (?, ?, ?, ?, ?, ?)",
        )
        .bind(&item_id)
        .bind(&group_id)
        .bind(&plan.id)
        .bind(&plan.draft_id)
        .bind(i as i64)
        .bind(item_status)
        .execute(db)
        .await?;
        items.push(AICommitMergeItem {
            id: item_id,
            merge_group_id: group_id.clone(),
            plan_id: plan.id.clone(),
            draft_id: plan.draft_id.clone(),
            ord: i as i64,
            status: item_status.to_string(),
            reason: None,
        });
    }

    let group = sqlx::query_as::<_, AICommitMergeGroup>(
        "SELECT * FROM ai_commit_merge_groups WHERE id = ?",
    )
    .bind(&group_id)
    .fetch_one(db)
    .await?;

    Ok(AICommitMergeGroupResult { group, items })
}

#[tauri::command]
pub async fn validate_ai_commit_merge_group(
    state: State<'_, AppState>,
    group_id: String,
) -> AppResult<AICommitMergeGroupResult> {
    let db = &state.db;
    let group = sqlx::query_as::<_, AICommitMergeGroup>(
        "SELECT * FROM ai_commit_merge_groups WHERE id = ?",
    )
    .bind(&group_id)
    .fetch_optional(db)
    .await?
    .ok_or_else(|| AppError::NotFound(format!("merge group {group_id} not found")))?;

    let items = sqlx::query_as::<_, AICommitMergeItem>(
        "SELECT * FROM ai_commit_merge_items WHERE merge_group_id = ? ORDER BY ord",
    )
    .bind(&group_id)
    .fetch_all(db)
    .await?;

    let now = chrono::Utc::now()
        .format("%Y-%m-%dT%H:%M:%S%.3fZ")
        .to_string();
    let mut new_blockers: Vec<Value> = Vec::new();
    let mut new_warnings: Vec<Value> = Vec::new();
    let included_ids: Vec<String> = items
        .iter()
        .filter(|i| i.status == "included")
        .map(|i| i.plan_id.clone())
        .collect();

    for pid in &included_ids {
        let plan = sqlx::query_as::<_, AICommitPlan>("SELECT * FROM ai_commit_plans WHERE id = ?")
            .bind(pid)
            .fetch_optional(db)
            .await?;
        match plan {
            None => new_blockers.push(json!({"severity": "blocker", "area": "plan", "message": format!("Plan {pid} not found"), "path": "/"})),
            Some(p) if p.project_id != group.project_id =>
                new_blockers.push(json!({"severity": "blocker", "area": "plan", "message": format!("Plan {pid} belongs to a different project"), "path": "/"})),
            Some(p) if p.status != "planned" =>
                new_blockers.push(json!({"severity": "blocker", "area": "plan", "message": format!("Plan {pid} status is '{}'; must be 'planned'", p.status), "path": "/"})),
            Some(p) => {
                let bl: Vec<Value> = serde_json::from_str(&p.blockers_json).unwrap_or_default();
                for b in bl { new_blockers.push(b); }
                let wn: Vec<Value> = serde_json::from_str(&p.warnings_json).unwrap_or_default();
                for w in wn { new_warnings.push(w); }
            }
        }
    }

    // Re-run inter-plan conflict check
    for i in 0..included_ids.len() {
        for j in (i + 1)..included_ids.len() {
            let cmp = compare_plans_inner(db, &included_ids[i], &included_ids[j], &now).await?;
            for c in cmp
                .conflicts
                .into_iter()
                .filter(|c| c.severity == "blocker")
            {
                new_blockers.push(json!({"severity": "blocker", "area": c.area, "message": c.message, "path": c.path, "inter_plan": true}));
            }
        }
    }

    let new_status = if new_blockers.is_empty() {
        "validated"
    } else {
        "draft"
    };
    sqlx::query(
        "UPDATE ai_commit_merge_groups SET status=?, blockers_json=?, warnings_json=? WHERE id=?",
    )
    .bind(new_status)
    .bind(json!(new_blockers).to_string())
    .bind(json!(new_warnings).to_string())
    .bind(&group_id)
    .execute(db)
    .await?;

    let updated_group = sqlx::query_as::<_, AICommitMergeGroup>(
        "SELECT * FROM ai_commit_merge_groups WHERE id = ?",
    )
    .bind(&group_id)
    .fetch_one(db)
    .await?;

    Ok(AICommitMergeGroupResult {
        group: updated_group,
        items,
    })
}

#[tauri::command]
pub async fn apply_ai_commit_merge_group(
    state: State<'_, AppState>,
    confirm: bool,
    group_id: String,
) -> AppResult<AICommitMergeApplyResult> {
    if !confirm {
        return Err(AppError::ConfirmRequired {
            action: "apply_ai_commit_merge_group".into(),
            credits: 0,
        });
    }
    let db = &state.db;
    let group = sqlx::query_as::<_, AICommitMergeGroup>(
        "SELECT * FROM ai_commit_merge_groups WHERE id = ?",
    )
    .bind(&group_id)
    .fetch_optional(db)
    .await?
    .ok_or_else(|| AppError::NotFound(format!("merge group {group_id} not found")))?;

    if group.status == "applied" {
        return Err(AppError::Invalid("Merge group already applied".into()));
    }
    if group.status == "rejected" {
        return Err(AppError::Invalid("Merge group was rejected".into()));
    }

    let blockers: Vec<Value> = serde_json::from_str(&group.blockers_json).unwrap_or_default();
    if !blockers.is_empty() {
        return Err(AppError::Invalid(format!(
            "Merge group has {} blocker(s); validate and resolve before applying",
            blockers.len()
        )));
    }

    let items = sqlx::query_as::<_, AICommitMergeItem>(
        "SELECT * FROM ai_commit_merge_items WHERE merge_group_id = ? AND status='included' ORDER BY ord",
    )
    .bind(&group_id).fetch_all(db).await?;

    let now = chrono::Utc::now()
        .format("%Y-%m-%dT%H:%M:%S%.3fZ")
        .to_string();
    let mut plans_applied: i64 = 0;
    let mut failed_plan: Option<String> = None;

    for item in &items {
        match apply_plan_for_merge(db, &item.plan_id, &now).await {
            Ok(_) => {
                plans_applied += 1;
            }
            Err(e) => {
                failed_plan = Some(item.plan_id.clone());
                sqlx::query("UPDATE ai_commit_merge_groups SET status='draft' WHERE id=?")
                    .bind(&group_id)
                    .execute(db)
                    .await
                    .ok();
                return Err(AppError::Invalid(format!(
                    "Merge apply failed at plan {}: {e}",
                    item.plan_id
                )));
            }
        }
    }

    // Update group status
    sqlx::query("UPDATE ai_commit_merge_groups SET status='applied' WHERE id=?")
        .bind(&group_id)
        .execute(db)
        .await?;

    // Update queue rows for these plans
    for item in &items {
        sqlx::query(
            "UPDATE ai_commit_review_queue SET queue_status='applied', updated_at=? WHERE plan_id=?",
        )
        .bind(&now).bind(&item.plan_id)
        .execute(db).await.ok();
    }

    let _ = failed_plan;
    Ok(AICommitMergeApplyResult {
        group_id,
        status: "applied".into(),
        plans_applied,
        plans_failed: 0,
        message: format!("{plans_applied} plan(s) applied via merge group"),
    })
}

#[tauri::command]
pub async fn reject_ai_commit_merge_group(
    state: State<'_, AppState>,
    confirm: bool,
    group_id: String,
    reason: Option<String>,
) -> AppResult<AICommitMergeGroup> {
    if !confirm {
        return Err(AppError::ConfirmRequired {
            action: "reject_ai_commit_merge_group".into(),
            credits: 0,
        });
    }
    let db = &state.db;
    let group = sqlx::query_as::<_, AICommitMergeGroup>(
        "SELECT * FROM ai_commit_merge_groups WHERE id = ?",
    )
    .bind(&group_id)
    .fetch_optional(db)
    .await?
    .ok_or_else(|| AppError::NotFound(format!("merge group {group_id} not found")))?;

    if group.status == "applied" {
        return Err(AppError::Invalid(
            "Cannot reject an already-applied merge group".into(),
        ));
    }

    if let Some(r) = &reason {
        sqlx::query(
            "UPDATE ai_commit_merge_groups SET status='rejected', description=? WHERE id=?",
        )
        .bind(r)
        .bind(&group_id)
        .execute(db)
        .await?;
    } else {
        sqlx::query("UPDATE ai_commit_merge_groups SET status='rejected' WHERE id=?")
            .bind(&group_id)
            .execute(db)
            .await?;
    }

    let updated = sqlx::query_as::<_, AICommitMergeGroup>(
        "SELECT * FROM ai_commit_merge_groups WHERE id = ?",
    )
    .bind(&group_id)
    .fetch_one(db)
    .await?;
    Ok(updated)
}

#[tauri::command]
pub async fn export_ai_commit_queue_report(
    state: State<'_, AppState>,
    project_id: String,
) -> AppResult<AICommitQueueReport> {
    let db = &state.db;
    let queue = sqlx::query_as::<_, AICommitQueueRow>(
        "SELECT * FROM ai_commit_review_queue WHERE project_id = ? ORDER BY created_at DESC",
    )
    .bind(&project_id)
    .fetch_all(db)
    .await?;

    let links = sqlx::query_as::<_, AICommitPlanLink>(
        "SELECT * FROM ai_commit_plan_links WHERE project_id = ? ORDER BY created_at DESC",
    )
    .bind(&project_id)
    .fetch_all(db)
    .await?;

    // Redact token-shaped values in notes
    let redacted_queue: Vec<AICommitQueueRow> = queue
        .iter()
        .map(|r| AICommitQueueRow {
            review_notes: redact_opt(r.review_notes.clone()),
            ..r.clone()
        })
        .collect();

    let count =
        |status: &str| -> i64 { queue.iter().filter(|r| r.queue_status == status).count() as i64 };

    let now = chrono::Utc::now()
        .format("%Y-%m-%dT%H:%M:%S%.3fZ")
        .to_string();
    Ok(AICommitQueueReport {
        project_id,
        exported_at: now,
        total: queue.len() as i64,
        pending: count("pending"),
        in_review: count("in_review"),
        approved: count("approved"),
        rejected: count("rejected"),
        applied: count("applied"),
        blocked: count("blocked"),
        queue: redacted_queue,
        plan_links: links,
        redacted: true,
    })
}
