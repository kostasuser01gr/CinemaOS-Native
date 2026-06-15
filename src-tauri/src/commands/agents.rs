// commands::agents — AI agent system for CinemaOS Ultra (Phase A).
// Agents analyse local DB state and write agent_run rows. No Gemini calls in
// Phase A — all intelligence is derived from SQLite data only.

use crate::db::{models::*, queries as q};
use crate::error::{AppError, AppResult};
use crate::state::AppState;
use serde_json::json;
use tauri::State;

// ---------------------------------------------------------------------------
// Private helper: execute_agent_run
// ---------------------------------------------------------------------------
// Inserts a running agent_run, executes the analysis future, updates the row.
// Returns the completed AgentRun.

async fn execute_agent_run<F, Fut>(
    db: &sqlx::SqlitePool,
    project_id: &str,
    agent_name: &str,
    action: &str,
    input_json: Option<serde_json::Value>,
    analysis: F,
) -> AppResult<AgentRun>
where
    F: FnOnce(sqlx::SqlitePool) -> Fut,
    Fut: std::future::Future<
        Output = AppResult<(
            serde_json::Value,
            Option<i64>,
            Option<Vec<serde_json::Value>>,
        )>,
    >,
{
    let id = uuid::Uuid::new_v4().to_string();
    let now = chrono::Utc::now().to_rfc3339();

    let run = AgentRun {
        id: id.clone(),
        project_id: project_id.to_string(),
        agent: agent_name.to_string(),
        action: action.to_string(),
        status: "running".to_string(),
        confidence: None,
        input_json: input_json.as_ref().map(|v| v.to_string()),
        output_json: None,
        proposed_actions: None,
        confirmed: 0,
        error: None,
        started_at: Some(now.clone()),
        finished_at: None,
    };

    q::insert_agent_run(db, &run).await?;

    // Log to command_logs
    let _ = q::log(
        db,
        Some(project_id),
        "info",
        agent_name,
        Some(action),
        &format!("agent run started: {agent_name}/{action}"),
    )
    .await;

    let finished_at = chrono::Utc::now().to_rfc3339();

    match analysis(db.clone()).await {
        Ok((output, confidence, proposed)) => {
            let proposed_str = proposed.map(|p| serde_json::Value::Array(p).to_string());

            q::update_agent_run_status(
                db,
                &id,
                "done",
                Some(&output.to_string()),
                confidence,
                proposed_str.as_deref(),
                None,
                Some(&finished_at),
            )
            .await?;

            let _ = q::log(
                db,
                Some(project_id),
                "info",
                agent_name,
                Some(action),
                &format!("agent run done: {agent_name}/{action}"),
            )
            .await;

            Ok(AgentRun {
                id,
                project_id: project_id.to_string(),
                agent: agent_name.to_string(),
                action: action.to_string(),
                status: "done".to_string(),
                confidence,
                input_json: input_json.as_ref().map(|v| v.to_string()),
                output_json: Some(output.to_string()),
                proposed_actions: proposed_str,
                confirmed: 0,
                error: None,
                started_at: Some(now),
                finished_at: Some(finished_at),
            })
        }
        Err(e) => {
            let err_msg = e.to_string();
            q::update_agent_run_status(
                db,
                &id,
                "failed",
                None,
                None,
                None,
                Some(&err_msg),
                Some(&finished_at),
            )
            .await?;

            let _ = q::log(
                db,
                Some(project_id),
                "error",
                agent_name,
                Some(action),
                &format!("agent run failed: {agent_name}/{action} — {err_msg}"),
            )
            .await;

            Err(e)
        }
    }
}

// ---------------------------------------------------------------------------
// agent_run_director
// ---------------------------------------------------------------------------

#[tauri::command]
pub async fn agent_run_director(
    state: State<'_, AppState>,
    project_id: String,
) -> AppResult<AgentRun> {
    let db = state.db.clone();
    let pid = project_id.clone();

    execute_agent_run(
        &db,
        &project_id,
        "director",
        "analyse_story",
        None,
        move |db| async move {
            let project = q::get_project(&db, &pid).await?;

            // Count scenes
            let scene_count: i64 =
                sqlx::query_scalar("SELECT COUNT(*) FROM scenes WHERE project_id = ?")
                    .bind(&pid)
                    .fetch_one(&db)
                    .await
                    .unwrap_or(0);

            // Count shots
            let shot_count: i64 =
                sqlx::query_scalar("SELECT COUNT(*) FROM shots WHERE project_id = ?")
                    .bind(&pid)
                    .fetch_one(&db)
                    .await
                    .unwrap_or(0);

            // Count approved shots
            let approved_count: i64 = sqlx::query_scalar(
                "SELECT COUNT(*) FROM shots WHERE project_id = ? AND status = 'approved'",
            )
            .bind(&pid)
            .fetch_one(&db)
            .await
            .unwrap_or(0);

            // Total planned duration (sum of shot durations)
            let total_dur: f64 = sqlx::query_scalar(
                "SELECT COALESCE(SUM(dur), 0.0) FROM shots WHERE project_id = ?",
            )
            .bind(&pid)
            .fetch_one(&db)
            .await
            .unwrap_or(0.0);

            let logline_present = project.logline.is_some();

            let mut issues: Vec<String> = Vec::new();
            let mut suggestions: Vec<String> = Vec::new();

            if scene_count < 3 {
                issues.push(format!(
                    "Only {scene_count} scene(s) — weak story structure (minimum 3 recommended)"
                ));
                suggestions.push("Add more scenes to build a three-act structure".to_string());
            }
            if shot_count == 0 {
                issues.push("No shots defined yet".to_string());
                suggestions.push("Generate shot list from scenes".to_string());
            }
            if approved_count == 0 && shot_count > 0 {
                issues.push("No shots approved yet — clip review pending".to_string());
                suggestions.push("Review and approve generated clips".to_string());
            }
            if !logline_present {
                issues.push("No logline set — story intent unclear".to_string());
                suggestions.push("Write a one-sentence logline for the project".to_string());
            }

            // Confidence: data completeness 0-100
            let mut score = 0i64;
            if logline_present {
                score += 25;
            }
            if scene_count >= 3 {
                score += 25;
            }
            if shot_count > 0 {
                score += 25;
            }
            if approved_count > 0 {
                score += 25;
            }

            let output = json!({
                "scene_count": scene_count,
                "shot_count": shot_count,
                "approved_count": approved_count,
                "total_planned_duration_s": total_dur,
                "logline_present": logline_present,
                "issues": issues,
                "suggestions": suggestions,
            });

            let proposed = if shot_count == 0 {
                Some(vec![json!({
                    "label": "Generate shots",
                    "cmd": "/generate",
                    "args": {"route": "veo"},
                    "risky": false
                })])
            } else {
                None
            };

            Ok((output, Some(score), proposed))
        },
    )
    .await
}

// ---------------------------------------------------------------------------
// agent_run_producer
// ---------------------------------------------------------------------------

#[tauri::command]
pub async fn agent_run_producer(
    state: State<'_, AppState>,
    project_id: String,
) -> AppResult<AgentRun> {
    let db = state.db.clone();
    let pid = project_id.clone();

    execute_agent_run(
        &db,
        &project_id,
        "producer",
        "analyse_budget",
        None,
        move |db| async move {
            let project = q::get_project(&db, &pid).await?;

            // Sum of confirmed cost_events
            let budget_used: i64 = sqlx::query_scalar(
                "SELECT COALESCE(SUM(credits), 0) FROM cost_events WHERE project_id = ? AND confirmed = 1",
            )
            .bind(&pid)
            .fetch_one(&db)
            .await
            .unwrap_or(0);

            let budget_cap = project.budget_credits;

            // Days until deadline
            let days_until_deadline: Option<i64> = if let Some(ref deadline) = project.deadline {
                if let Ok(dl) = chrono::DateTime::parse_from_rfc3339(deadline) {
                    let now = chrono::Utc::now();
                    let diff = dl.signed_duration_since(now);
                    Some(diff.num_days())
                } else {
                    None
                }
            } else {
                None
            };

            let mut issues: Vec<String> = Vec::new();
            let mut suggestions: Vec<String> = Vec::new();

            if let Some(cap) = budget_cap {
                let pct = if cap > 0 { budget_used * 100 / cap } else { 100 };
                if pct >= 90 {
                    issues.push(format!("Budget {pct}% consumed ({budget_used}/{cap} credits)"));
                    suggestions.push("Review and cancel pending generation jobs".to_string());
                } else if pct >= 70 {
                    issues.push(format!("Budget {pct}% consumed — approaching limit"));
                }
            }

            if let Some(days) = days_until_deadline {
                if days < 0 {
                    issues.push(format!("Deadline passed {} days ago", -days));
                } else if days < 3 {
                    issues.push(format!("Deadline in {days} day(s) — urgent"));
                    suggestions.push("Prioritise render and delivery".to_string());
                }
            }

            if project.phase == "planning" {
                suggestions.push("Move project to 'production' phase when shots are ready".to_string());
            }

            let confidence = if budget_cap.is_some() { Some(85) } else { Some(50) };

            let output = json!({
                "budget_used": budget_used,
                "budget_cap": budget_cap,
                "days_until_deadline": days_until_deadline,
                "phase": project.phase,
                "issues": issues,
                "suggestions": suggestions,
            });

            Ok((output, confidence, None))
        },
    )
    .await
}

// ---------------------------------------------------------------------------
// agent_run_qa_supervisor
// ---------------------------------------------------------------------------

#[tauri::command]
pub async fn agent_run_qa_supervisor(
    state: State<'_, AppState>,
    project_id: String,
) -> AppResult<AgentRun> {
    let db = state.db.clone();
    let pid = project_id.clone();

    execute_agent_run(
        &db,
        &project_id,
        "qa_supervisor",
        "qa_check",
        None,
        move |db| async move {
            let mut passed = 0i64;
            let mut total = 0i64;
            let mut issues: Vec<String> = Vec::new();

            // Check 1: render job exists
            total += 1;
            let render_done: i64 = sqlx::query_scalar(
                "SELECT COUNT(*) FROM render_jobs WHERE project_id = ? AND status = 'done'",
            )
            .bind(&pid)
            .fetch_one(&db)
            .await
            .unwrap_or(0);
            if render_done > 0 {
                passed += 1;
            } else {
                issues.push("No completed render job found".to_string());
            }

            // Check 2: shots have clips
            total += 1;
            let shots_total: i64 =
                sqlx::query_scalar("SELECT COUNT(*) FROM shots WHERE project_id = ?")
                    .bind(&pid)
                    .fetch_one(&db)
                    .await
                    .unwrap_or(0);
            let shots_with_clip: i64 = sqlx::query_scalar(
                "SELECT COUNT(*) FROM shots WHERE project_id = ? AND clip_id IS NOT NULL",
            )
            .bind(&pid)
            .fetch_one(&db)
            .await
            .unwrap_or(0);
            if shots_total > 0 && shots_with_clip == shots_total {
                passed += 1;
            } else {
                issues.push(format!(
                    "{}/{shots_total} shots have assigned clips",
                    shots_with_clip
                ));
            }

            // Check 3: captions exist
            total += 1;
            let caption_count: i64 =
                sqlx::query_scalar("SELECT COUNT(*) FROM captions WHERE project_id = ?")
                    .bind(&pid)
                    .fetch_one(&db)
                    .await
                    .unwrap_or(0);
            if caption_count > 0 {
                passed += 1;
            } else {
                issues.push("No captions generated".to_string());
            }

            // Check 4: timeline populated
            total += 1;
            let timeline_count: i64 =
                sqlx::query_scalar("SELECT COUNT(*) FROM timeline_items WHERE project_id = ?")
                    .bind(&pid)
                    .fetch_one(&db)
                    .await
                    .unwrap_or(0);
            if timeline_count > 0 {
                passed += 1;
            } else {
                issues.push("Timeline is empty".to_string());
            }

            // Check 5: no failed render jobs
            total += 1;
            let render_failed: i64 = sqlx::query_scalar(
                "SELECT COUNT(*) FROM render_jobs WHERE project_id = ? AND status = 'failed'",
            )
            .bind(&pid)
            .fetch_one(&db)
            .await
            .unwrap_or(0);
            if render_failed == 0 {
                passed += 1;
            } else {
                issues.push(format!("{render_failed} render job(s) failed"));
            }

            let score = if total > 0 { passed * 100 / total } else { 0 };

            let output = json!({
                "score": score,
                "passed": passed,
                "total": total,
                "issues": issues,
            });

            Ok((output, Some(score), None))
        },
    )
    .await
}

// ---------------------------------------------------------------------------
// agent_run_render_engineer
// ---------------------------------------------------------------------------

#[tauri::command]
pub async fn agent_run_render_engineer(
    state: State<'_, AppState>,
    project_id: String,
) -> AppResult<AgentRun> {
    let db = state.db.clone();
    let pid = project_id.clone();

    execute_agent_run(
        &db,
        &project_id,
        "render_engineer",
        "analyse_render_jobs",
        None,
        move |db| async move {
            let total_jobs: i64 = sqlx::query_scalar(
                "SELECT COUNT(*) FROM render_jobs WHERE project_id = ?",
            )
            .bind(&pid)
            .fetch_one(&db)
            .await
            .unwrap_or(0);

            // Stuck = running and started > 30 min ago
            let stuck_jobs: i64 = sqlx::query_scalar(
                "SELECT COUNT(*) FROM render_jobs
                 WHERE project_id = ? AND status = 'running'
                 AND started_at < datetime('now', '-30 minutes')",
            )
            .bind(&pid)
            .fetch_one(&db)
            .await
            .unwrap_or(0);

            let failed_jobs: i64 = sqlx::query_scalar(
                "SELECT COUNT(*) FROM render_jobs WHERE project_id = ? AND status = 'failed'",
            )
            .bind(&pid)
            .fetch_one(&db)
            .await
            .unwrap_or(0);

            let simulated_jobs: i64 = sqlx::query_scalar(
                "SELECT COUNT(*) FROM render_jobs WHERE project_id = ? AND render_mode = 'simulated_render'",
            )
            .bind(&pid)
            .fetch_one(&db)
            .await
            .unwrap_or(0);

            // Jobs with no output path despite 'done' status
            let missing_output: i64 = sqlx::query_scalar(
                "SELECT COUNT(*) FROM render_jobs WHERE project_id = ? AND status = 'done' AND out_path IS NULL",
            )
            .bind(&pid)
            .fetch_one(&db)
            .await
            .unwrap_or(0);

            let mut issues: Vec<String> = Vec::new();
            let mut suggestions: Vec<String> = Vec::new();

            if stuck_jobs > 0 {
                issues.push(format!("{stuck_jobs} render job(s) stuck (running > 30 min)"));
                suggestions.push("Cancel and restart stuck render jobs".to_string());
            }
            if failed_jobs > 0 {
                issues.push(format!("{failed_jobs} render job(s) failed"));
                suggestions.push("Inspect errors and retry failed renders".to_string());
            }
            if missing_output > 0 {
                issues.push(format!("{missing_output} completed render(s) have no output path"));
            }
            if simulated_jobs > 0 {
                issues.push(format!("{simulated_jobs} job(s) used simulated render mode"));
                suggestions.push("Switch to real render mode for final delivery".to_string());
            }

            let confidence = Some(if total_jobs > 0 { 90i64 } else { 40 });

            let output = json!({
                "total_jobs": total_jobs,
                "stuck_jobs": stuck_jobs,
                "failed_jobs": failed_jobs,
                "simulated_jobs": simulated_jobs,
                "missing_output_jobs": missing_output,
                "issues": issues,
                "suggestions": suggestions,
            });

            let proposed = if stuck_jobs > 0 || failed_jobs > 0 {
                Some(vec![json!({
                    "label": "Retry failed renders",
                    "cmd": "/render-retry",
                    "args": {},
                    "risky": false
                })])
            } else {
                None
            };

            Ok((output, confidence, proposed))
        },
    )
    .await
}

// ---------------------------------------------------------------------------
// agent_run_self_healing
// ---------------------------------------------------------------------------

#[tauri::command]
pub async fn agent_run_self_healing(
    state: State<'_, AppState>,
    project_id: String,
) -> AppResult<AgentRun> {
    let db = state.db.clone();
    let pid = project_id.clone();

    execute_agent_run(
        &db,
        &project_id,
        "self_healing",
        "diagnostic_scan",
        None,
        move |db| async move {
            let mut issues: Vec<serde_json::Value> = Vec::new();

            // Issue 1: shots with clip_id but no matching asset
            let orphan_shots: Vec<(String, String)> = sqlx::query_as(
                "SELECT s.id, s.clip_id FROM shots s
                 WHERE s.project_id = ? AND s.clip_id IS NOT NULL
                 AND NOT EXISTS (SELECT 1 FROM assets a WHERE a.id = s.clip_id)",
            )
            .bind(&pid)
            .fetch_all(&db)
            .await
            .unwrap_or_default();

            for (shot_id, clip_id) in &orphan_shots {
                issues.push(json!({
                    "kind": "orphan_clip_ref",
                    "severity": "warning",
                    "detail": format!("Shot {shot_id} references clip_id {clip_id} which has no asset row"),
                    "suggested_fix": format!("Clear clip_id on shot {shot_id} or re-import the asset")
                }));
            }

            // Issue 2: timeline items with ref_id missing from assets
            let orphan_timeline: Vec<(String, String)> = sqlx::query_as(
                "SELECT ti.id, ti.ref_id FROM timeline_items ti
                 WHERE ti.project_id = ? AND ti.ref_id IS NOT NULL
                 AND NOT EXISTS (SELECT 1 FROM assets a WHERE a.id = ti.ref_id)",
            )
            .bind(&pid)
            .fetch_all(&db)
            .await
            .unwrap_or_default();

            for (item_id, ref_id) in &orphan_timeline {
                issues.push(json!({
                    "kind": "orphan_timeline_ref",
                    "severity": "error",
                    "detail": format!("Timeline item {item_id} references asset {ref_id} which does not exist"),
                    "suggested_fix": format!("Remove timeline item {item_id} or restore the asset")
                }));
            }

            // Issue 3: captions with end > max shot duration (proxy)
            let max_shot_dur: f64 = sqlx::query_scalar(
                "SELECT COALESCE(MAX(t + dur), 0.0) FROM shots WHERE project_id = ?",
            )
            .bind(&pid)
            .fetch_one(&db)
            .await
            .unwrap_or(0.0);

            if max_shot_dur > 0.0 {
                let overflow_captions: Vec<(String, f64)> = sqlx::query_as(
                    "SELECT id, end FROM captions WHERE project_id = ? AND end > ?",
                )
                .bind(&pid)
                .bind(max_shot_dur)
                .fetch_all(&db)
                .await
                .unwrap_or_default();

                for (cap_id, end) in &overflow_captions {
                    issues.push(json!({
                        "kind": "caption_overflow",
                        "severity": "warning",
                        "detail": format!(
                            "Caption {cap_id} ends at {end:.2}s which exceeds timeline duration {max_shot_dur:.2}s"
                        ),
                        "suggested_fix": format!("Trim caption {cap_id} to fit within timeline")
                    }));
                }
            }

            // Issue 4: orphaned assets — shot_id set but shot doesn't exist
            let orphan_assets: Vec<(String, String)> = sqlx::query_as(
                "SELECT a.id, a.shot_id FROM assets a
                 WHERE a.project_id = ? AND a.shot_id IS NOT NULL
                 AND NOT EXISTS (SELECT 1 FROM shots s WHERE s.id = a.shot_id)",
            )
            .bind(&pid)
            .fetch_all(&db)
            .await
            .unwrap_or_default();

            for (asset_id, shot_id) in &orphan_assets {
                issues.push(json!({
                    "kind": "orphan_asset",
                    "severity": "info",
                    "detail": format!("Asset {asset_id} references deleted shot {shot_id}"),
                    "suggested_fix": format!("Set shot_id = NULL on asset {asset_id} or delete it")
                }));
            }

            // Write self_heal_report row
            let report_id = uuid::Uuid::new_v4().to_string();
            let now = chrono::Utc::now().to_rfc3339();
            let issues_found = issues.len() as i64;

            let report = SelfHealReport {
                id: report_id,
                project_id: pid.clone(),
                trigger: "agent_scan".to_string(),
                issues_found,
                issues_fixed: 0,
                issues_skipped: issues_found,
                report_json: serde_json::Value::Array(issues.clone()).to_string(),
                snapshot_id: None,
                created_at: now,
            };
            q::insert_heal_report(&db, &report).await?;

            let proposed = if issues_found > 0 {
                Some(vec![json!({
                    "label": "Run self-heal repair",
                    "cmd": "/self-heal",
                    "args": {},
                    "risky": false
                })])
            } else {
                None
            };

            let confidence = Some(if issues_found == 0 { 100i64 } else { 70 });

            let output = json!({
                "issues": issues,
                "issues_found": issues_found,
            });

            Ok((output, confidence, proposed))
        },
    )
    .await
}

// ---------------------------------------------------------------------------
// agent_run_editor — timeline structure, pacing, gap analysis
// ---------------------------------------------------------------------------

#[tauri::command]
pub async fn agent_run_editor(
    state: State<'_, AppState>,
    project_id: String,
) -> AppResult<AgentRun> {
    let db = state.db.clone();
    let pid = project_id.clone();

    execute_agent_run(
        &db,
        &project_id,
        "editor",
        "analyse_timeline",
        None,
        move |db| async move {
            // Count items per track kind
            let video_items: i64 = sqlx::query_scalar(
                "SELECT COUNT(*) FROM timeline_items ti
                 JOIN timeline_tracks tt ON ti.track_id = tt.id
                 WHERE ti.project_id = ? AND tt.kind = 'video'",
            )
            .bind(&pid)
            .fetch_one(&db)
            .await
            .unwrap_or(0);

            let audio_items: i64 = sqlx::query_scalar(
                "SELECT COUNT(*) FROM timeline_items ti
                 JOIN timeline_tracks tt ON ti.track_id = tt.id
                 WHERE ti.project_id = ? AND tt.kind IN ('voice','music','sfx')",
            )
            .bind(&pid)
            .fetch_one(&db)
            .await
            .unwrap_or(0);

            let caption_items: i64 = sqlx::query_scalar(
                "SELECT COUNT(*) FROM timeline_items ti
                 JOIN timeline_tracks tt ON ti.track_id = tt.id
                 WHERE ti.project_id = ? AND tt.kind = 'captions'",
            )
            .bind(&pid)
            .fetch_one(&db)
            .await
            .unwrap_or(0);

            // Approved shots vs shots with timeline items (video coverage)
            let approved_shots: i64 = sqlx::query_scalar(
                "SELECT COUNT(*) FROM shots WHERE project_id = ? AND status = 'approved'",
            )
            .bind(&pid)
            .fetch_one(&db)
            .await
            .unwrap_or(0);

            // Timeline duration (max start+dur on video track)
            let timeline_dur: f64 = sqlx::query_scalar(
                "SELECT COALESCE(MAX(ti.start + COALESCE(ti.dur, ti.trim_out - ti.trim_in, 4.0)), 0.0)
                 FROM timeline_items ti
                 JOIN timeline_tracks tt ON ti.track_id = tt.id
                 WHERE ti.project_id = ? AND tt.kind = 'video'",
            )
            .bind(&pid)
            .fetch_one(&db)
            .await
            .unwrap_or(0.0);

            // Timeline coverage: shots with assigned clips vs video items
            let coverage_gap = approved_shots.saturating_sub(video_items);

            let mut issues: Vec<String> = Vec::new();
            let mut suggestions: Vec<String> = Vec::new();

            if video_items == 0 {
                issues.push("Video track is empty — timeline not assembled".to_string());
                suggestions.push("Run timeline assembly from approved clips".to_string());
            } else if coverage_gap > 0 {
                issues.push(format!(
                    "{coverage_gap} approved clip(s) not on timeline — coverage gap"
                ));
                suggestions.push("Re-assemble timeline to include all approved clips".to_string());
            }
            if audio_items == 0 {
                issues.push("No audio items on timeline".to_string());
                suggestions.push("Add voice, music or SFX tracks in Audio Studio".to_string());
            }
            if caption_items == 0 {
                issues.push("No caption items on timeline".to_string());
                suggestions.push("Generate captions in Caption Studio".to_string());
            }

            // Pacing: flag if any shot dur < 1s or > 12s (approximate)
            let short_shots: i64 = sqlx::query_scalar(
                "SELECT COUNT(*) FROM shots WHERE project_id = ? AND dur < 1.0",
            )
            .bind(&pid)
            .fetch_one(&db)
            .await
            .unwrap_or(0);
            let long_shots: i64 = sqlx::query_scalar(
                "SELECT COUNT(*) FROM shots WHERE project_id = ? AND dur > 12.0",
            )
            .bind(&pid)
            .fetch_one(&db)
            .await
            .unwrap_or(0);
            if short_shots > 0 {
                issues.push(format!("{short_shots} shot(s) under 1 second — may cut too fast"));
            }
            if long_shots > 0 {
                issues.push(format!("{long_shots} shot(s) over 12 seconds — pacing may drag"));
            }

            let confidence = Some(match video_items {
                0 => 30i64,
                _ if issues.is_empty() => 92,
                _ => 65,
            });

            let output = serde_json::json!({
                "video_items": video_items,
                "audio_items": audio_items,
                "caption_items": caption_items,
                "approved_shots": approved_shots,
                "timeline_duration_s": timeline_dur,
                "coverage_gap": coverage_gap,
                "issues": issues,
                "suggestions": suggestions,
            });

            let proposed = if video_items == 0 {
                Some(vec![serde_json::json!({
                    "label": "Assemble timeline",
                    "cmd": "/build-timeline",
                    "args": {},
                    "risky": false
                })])
            } else {
                None
            };

            Ok((output, confidence, proposed))
        },
    )
    .await
}

// ---------------------------------------------------------------------------
// agent_run_security — security audit agent (Phase C)
// ---------------------------------------------------------------------------

#[tauri::command]
pub async fn agent_run_security(
    state: State<'_, AppState>,
    project_id: String,
) -> AppResult<AgentRun> {
    let db = state.db.clone();
    let pid = project_id.clone();

    execute_agent_run(
        &db,
        &project_id,
        "security",
        "security_audit",
        None,
        move |db| async move {
            let result = crate::commands::audit::audit_security_inner(&db, Some(&pid)).await?;

            let output = json!({
                "passed": result.passed,
                "checks_total": result.checks_total,
                "checks_passed": result.checks_passed,
                "audit_id": result.audit_id,
            });
            let confidence = if result.passed { 100i64 } else { 60i64 };
            let proposed: Option<Vec<serde_json::Value>> = if result.passed {
                None
            } else {
                Some(vec![json!({
                    "label": "View security audit findings",
                    "cmd": "/audit-security",
                    "risky": false,
                })])
            };

            Ok((output, Some(confidence), proposed))
        },
    )
    .await
}

// ---------------------------------------------------------------------------
// agent_run_cost_controller — cost audit agent (Phase C)
// ---------------------------------------------------------------------------

#[tauri::command]
pub async fn agent_run_cost_controller(
    state: State<'_, AppState>,
    project_id: String,
) -> AppResult<AgentRun> {
    let db = state.db.clone();
    let pid = project_id.clone();

    execute_agent_run(
        &db,
        &project_id,
        "cost_controller",
        "cost_audit",
        None,
        move |db| async move {
            let result = crate::commands::audit::audit_cost_inner(&db, &pid).await?;

            let risk_count = result.high_risk_actions.len();
            let output = json!({
                "confirmed_credits": result.confirmed_credits,
                "estimated_credits": result.estimated_credits,
                "budget_credits": result.budget_credits,
                "remaining_budget": result.remaining_budget,
                "high_risk_count": risk_count,
                "audit_id": result.audit_id,
            });
            let confidence = if risk_count == 0 { 95i64 } else { 70i64 };
            let proposed: Option<Vec<serde_json::Value>> = if !result.high_risk_actions.is_empty() {
                Some(vec![json!({
                    "label": "Review cost audit report",
                    "cmd": "/audit-cost",
                    "risky": false,
                })])
            } else {
                None
            };

            Ok((output, Some(confidence), proposed))
        },
    )
    .await
}

// ---------------------------------------------------------------------------
// list_agents — static registry of available agents
// ---------------------------------------------------------------------------

#[derive(serde::Serialize)]
pub struct AgentDescriptor {
    pub key: &'static str,
    pub label: &'static str,
    pub description: &'static str,
}

#[tauri::command]
pub fn list_agents() -> Vec<AgentDescriptor> {
    vec![
        AgentDescriptor {
            key: "director",
            label: "Director Agent",
            description: "Story structure, pacing, scene order, emotional arc",
        },
        AgentDescriptor {
            key: "producer",
            label: "Producer Agent",
            description: "Deadline, budget, quota, delivery readiness",
        },
        AgentDescriptor {
            key: "editor",
            label: "Editor Agent",
            description: "Timeline structure, cuts, transitions, pacing",
        },
        AgentDescriptor {
            key: "qa_supervisor",
            label: "QA Supervisor Agent",
            description: "Issue detection, scoring, fix proposals (never auto-executes)",
        },
        AgentDescriptor {
            key: "self_healing",
            label: "Self-Healing Agent",
            description: "Detects broken state in project data and reports issues",
        },
        AgentDescriptor {
            key: "security",
            label: "Security Agent",
            description: "Scans DB and env for leaked API keys; never spends credits",
        },
        AgentDescriptor {
            key: "cost_controller",
            label: "Cost Controller Agent",
            description: "Audits credit exposure and budget risk; never auto-spends",
        },
    ]
}

// ---------------------------------------------------------------------------
// run_agent — generic dispatcher: run any named agent by key
// ---------------------------------------------------------------------------

#[tauri::command]
pub async fn run_agent(
    state: State<'_, AppState>,
    project_id: String,
    agent: String,
) -> AppResult<AgentRun> {
    match agent.as_str() {
        "director" => agent_run_director(state, project_id).await,
        "producer" => agent_run_producer(state, project_id).await,
        "editor" => agent_run_editor(state, project_id).await,
        "qa_supervisor" => agent_run_qa_supervisor(state, project_id).await,
        "self_healing" => agent_run_self_healing(state, project_id).await,
        "security" => agent_run_security(state, project_id).await,
        "cost_controller" => agent_run_cost_controller(state, project_id).await,
        other => Err(crate::error::AppError::Other(format!(
            "unknown agent '{other}'. Valid: director, producer, editor, qa_supervisor, self_healing, security, cost_controller"
        ))),
    }
}

// ---------------------------------------------------------------------------
// agents_list_runs
// ---------------------------------------------------------------------------

#[tauri::command]
pub async fn agents_list_runs(
    state: State<'_, AppState>,
    project_id: String,
) -> AppResult<Vec<AgentRun>> {
    q::list_agent_runs(&state.db, &project_id, 50).await
}

// ---------------------------------------------------------------------------
// agents_run_all — convenience: runs all 5 agents sequentially
// ---------------------------------------------------------------------------

#[tauri::command]
pub async fn agents_run_all(
    state: State<'_, AppState>,
    project_id: String,
) -> AppResult<Vec<AgentRunSummary>> {
    let mut summaries: Vec<AgentRunSummary> = Vec::new();

    let agents: &[(&str, &str)] = &[
        ("director", "analyse_story"),
        ("producer", "analyse_budget"),
        ("editor", "analyse_timeline"),
        ("qa_supervisor", "qa_check"),
        ("self_healing", "diagnostic_scan"),
        ("security", "security_audit"),
        ("cost_controller", "cost_audit"),
    ];

    for &(agent_name, action) in agents {
        let result = match agent_name {
            "director" => agent_run_director(state.clone(), project_id.clone()).await,
            "producer" => agent_run_producer(state.clone(), project_id.clone()).await,
            "editor" => agent_run_editor(state.clone(), project_id.clone()).await,
            "qa_supervisor" => agent_run_qa_supervisor(state.clone(), project_id.clone()).await,
            "self_healing" => agent_run_self_healing(state.clone(), project_id.clone()).await,
            "security" => agent_run_security(state.clone(), project_id.clone()).await,
            "cost_controller" => agent_run_cost_controller(state.clone(), project_id.clone()).await,
            _ => Err(AppError::Other(format!("unknown agent: {agent_name}"))),
        };

        match result {
            Ok(run) => summaries.push(AgentRunSummary {
                agent: run.agent.clone(),
                last_status: run.status.clone(),
                last_action: run.action.clone(),
                confidence: run.confidence,
                finished_at: run.finished_at.clone(),
            }),
            Err(_) => summaries.push(AgentRunSummary {
                agent: agent_name.to_string(),
                last_status: "failed".to_string(),
                last_action: action.to_string(),
                confidence: None,
                finished_at: Some(chrono::Utc::now().to_rfc3339()),
            }),
        }
    }

    Ok(summaries)
}
