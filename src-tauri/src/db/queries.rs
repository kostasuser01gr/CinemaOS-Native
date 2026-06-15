// db::queries — typed helpers used by command handlers. Kept small and
// composable; commands orchestrate these inside transactions.
//
// Several helpers are reserved for upcoming phases (audit, health, presets).
#![allow(dead_code)]

use super::models::*;
use crate::error::AppResult;
use sqlx::SqlitePool;

// ---------- projects ----------
pub async fn list_projects(db: &SqlitePool) -> AppResult<Vec<Project>> {
    Ok(sqlx::query_as::<_, Project>(
        "SELECT * FROM projects ORDER BY archived ASC, updated_at DESC",
    )
    .fetch_all(db)
    .await?)
}

pub async fn get_project(db: &SqlitePool, id: &str) -> AppResult<Project> {
    sqlx::query_as::<_, Project>("SELECT * FROM projects WHERE id = ?")
        .bind(id)
        .fetch_optional(db)
        .await?
        .ok_or_else(|| crate::error::AppError::NotFound(format!("project {id}")))
}

// ---------- shots ----------
pub async fn shots_for_project(db: &SqlitePool, project_id: &str) -> AppResult<Vec<Shot>> {
    Ok(
        sqlx::query_as::<_, Shot>("SELECT * FROM shots WHERE project_id = ? ORDER BY idx ASC")
            .bind(project_id)
            .fetch_all(db)
            .await?,
    )
}

pub async fn shots_planned_for_route(
    db: &SqlitePool,
    project_id: &str,
    route: &str,
) -> AppResult<Vec<Shot>> {
    Ok(sqlx::query_as::<_, Shot>(
        "SELECT * FROM shots WHERE project_id = ? AND route = ? AND status = 'planned' ORDER BY idx",
    )
    .bind(project_id)
    .bind(route)
    .fetch_all(db)
    .await?)
}

pub async fn set_shot_status(db: &SqlitePool, shot_id: &str, status: &str) -> AppResult<()> {
    sqlx::query("UPDATE shots SET status = ? WHERE id = ?")
        .bind(status)
        .bind(shot_id)
        .execute(db)
        .await?;
    Ok(())
}

pub async fn assign_clip(db: &SqlitePool, shot_id: &str, asset_id: &str) -> AppResult<()> {
    let mut tx = db.begin().await?;
    sqlx::query("UPDATE assets SET status = 'approved' WHERE id = ?")
        .bind(asset_id)
        .execute(&mut *tx)
        .await?;
    sqlx::query("UPDATE shots SET clip_id = ?, status = 'approved' WHERE id = ?")
        .bind(asset_id)
        .bind(shot_id)
        .execute(&mut *tx)
        .await?;
    tx.commit().await?;
    Ok(())
}

// ---------- assets ----------
pub async fn insert_asset(db: &SqlitePool, a: &Asset) -> AppResult<()> {
    sqlx::query(
        "INSERT INTO assets (id,project_id,shot_id,filename,type,source,rel_path,duration,
            resolution,fps,status,rating,version,seed,bytes,notes,created_at)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
    )
    .bind(&a.id)
    .bind(&a.project_id)
    .bind(&a.shot_id)
    .bind(&a.filename)
    .bind(&a.r#type)
    .bind(&a.source)
    .bind(&a.rel_path)
    .bind(a.duration)
    .bind(&a.resolution)
    .bind(a.fps)
    .bind(&a.status)
    .bind(a.rating)
    .bind(a.version)
    .bind(a.seed)
    .bind(a.bytes)
    .bind(&a.notes)
    .bind(&a.created_at)
    .execute(db)
    .await?;
    Ok(())
}

// ---------- logs ----------
pub async fn log(
    db: &SqlitePool,
    project_id: Option<&str>,
    level: &str,
    source: &str,
    command: Option<&str>,
    msg: &str,
) -> AppResult<()> {
    let ts = chrono::Local::now().format("%H:%M").to_string();
    sqlx::query(
        "INSERT INTO command_logs (project_id,ts,level,source,command,msg) VALUES (?,?,?,?,?,?)",
    )
    .bind(project_id)
    .bind(ts)
    .bind(level)
    .bind(source)
    .bind(command)
    .bind(msg)
    .execute(db)
    .await?;
    Ok(())
}

// ---------- quota / credits ----------
pub async fn record_quota(
    db: &SqlitePool,
    project_id: &str,
    route: &str,
    kind: &str,
    shot_id: Option<&str>,
    credits: i64,
    note: &str,
) -> AppResult<()> {
    let ts = chrono::Local::now().to_rfc3339();
    sqlx::query(
        "INSERT INTO quota_events (project_id,ts,route,kind,shot_id,credits,note)
         VALUES (?,?,?,?,?,?,?)",
    )
    .bind(project_id)
    .bind(ts)
    .bind(route)
    .bind(kind)
    .bind(shot_id)
    .bind(credits)
    .bind(note)
    .execute(db)
    .await?;
    Ok(())
}

pub async fn credit_summary(db: &SqlitePool, project_id: &str) -> AppResult<CreditSummary> {
    let rows = sqlx::query_as::<_, (String, i64)>(
        "SELECT kind, COALESCE(SUM(credits),0) FROM quota_events
         WHERE project_id = ? GROUP BY kind",
    )
    .bind(project_id)
    .fetch_all(db)
    .await?;

    let mut s = CreditSummary::default();
    for (kind, total) in rows {
        match kind.as_str() {
            "estimate" => s.estimated = total,
            "confirmed" => s.confirmed = total,
            "failed" => s.failed = total,
            "refund" => s.refunded = total,
            _ => {}
        }
    }
    s.budget = get_project(db, project_id)
        .await
        .ok()
        .and_then(|p| p.budget_credits);
    Ok(s)
}

// ---------- agent_runs ----------

pub async fn insert_agent_run(db: &SqlitePool, r: &AgentRun) -> AppResult<()> {
    sqlx::query(
        "INSERT INTO agent_runs
         (id,project_id,agent,action,status,confidence,input_json,output_json,
          proposed_actions,confirmed,error,started_at,finished_at)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)",
    )
    .bind(&r.id)
    .bind(&r.project_id)
    .bind(&r.agent)
    .bind(&r.action)
    .bind(&r.status)
    .bind(r.confidence)
    .bind(&r.input_json)
    .bind(&r.output_json)
    .bind(&r.proposed_actions)
    .bind(r.confirmed)
    .bind(&r.error)
    .bind(&r.started_at)
    .bind(&r.finished_at)
    .execute(db)
    .await?;
    Ok(())
}

pub async fn update_agent_run_status(
    db: &SqlitePool,
    id: &str,
    status: &str,
    output_json: Option<&str>,
    confidence: Option<i64>,
    proposed_actions: Option<&str>,
    error: Option<&str>,
    finished_at: Option<&str>,
) -> AppResult<()> {
    sqlx::query(
        "UPDATE agent_runs
         SET status=?, output_json=?, confidence=?, proposed_actions=?, error=?, finished_at=?
         WHERE id=?",
    )
    .bind(status)
    .bind(output_json)
    .bind(confidence)
    .bind(proposed_actions)
    .bind(error)
    .bind(finished_at)
    .bind(id)
    .execute(db)
    .await?;
    Ok(())
}

pub async fn list_agent_runs(
    db: &SqlitePool,
    project_id: &str,
    limit: i64,
) -> AppResult<Vec<AgentRun>> {
    Ok(sqlx::query_as::<_, AgentRun>(
        "SELECT * FROM agent_runs WHERE project_id = ? ORDER BY started_at DESC LIMIT ?",
    )
    .bind(project_id)
    .bind(limit)
    .fetch_all(db)
    .await?)
}

// ---------- project_snapshots ----------

pub async fn insert_snapshot(db: &SqlitePool, s: &ProjectSnapshot) -> AppResult<()> {
    sqlx::query(
        "INSERT INTO project_snapshots (id,project_id,label,snapshot_json,trigger,created_at)
         VALUES (?,?,?,?,?,?)",
    )
    .bind(&s.id)
    .bind(&s.project_id)
    .bind(&s.label)
    .bind(&s.snapshot_json)
    .bind(&s.trigger)
    .bind(&s.created_at)
    .execute(db)
    .await?;
    Ok(())
}

pub async fn list_snapshots(db: &SqlitePool, project_id: &str) -> AppResult<Vec<ProjectSnapshot>> {
    Ok(sqlx::query_as::<_, ProjectSnapshot>(
        "SELECT * FROM project_snapshots WHERE project_id = ? ORDER BY created_at DESC",
    )
    .bind(project_id)
    .fetch_all(db)
    .await?)
}

// ---------- workflow_nodes ----------

pub async fn upsert_workflow_node(db: &SqlitePool, n: &WorkflowNode) -> AppResult<()> {
    sqlx::query(
        "INSERT INTO workflow_nodes
         (id,project_id,kind,status,label,agent_owner,estimated_cost,error,payload_json,updated_at)
         VALUES (?,?,?,?,?,?,?,?,?,?)
         ON CONFLICT(id) DO UPDATE SET
           status=excluded.status,
           label=excluded.label,
           agent_owner=excluded.agent_owner,
           estimated_cost=excluded.estimated_cost,
           error=excluded.error,
           payload_json=excluded.payload_json,
           updated_at=excluded.updated_at",
    )
    .bind(&n.id)
    .bind(&n.project_id)
    .bind(&n.kind)
    .bind(&n.status)
    .bind(&n.label)
    .bind(&n.agent_owner)
    .bind(n.estimated_cost)
    .bind(&n.error)
    .bind(&n.payload_json)
    .bind(&n.updated_at)
    .execute(db)
    .await?;
    Ok(())
}

pub async fn list_workflow_nodes(
    db: &SqlitePool,
    project_id: &str,
) -> AppResult<Vec<WorkflowNode>> {
    Ok(sqlx::query_as::<_, WorkflowNode>(
        "SELECT * FROM workflow_nodes WHERE project_id = ? ORDER BY rowid ASC",
    )
    .bind(project_id)
    .fetch_all(db)
    .await?)
}

pub async fn upsert_workflow_edge(db: &SqlitePool, e: &WorkflowEdge) -> AppResult<()> {
    sqlx::query(
        "INSERT INTO workflow_edges (id,project_id,from_node,to_node)
         VALUES (?,?,?,?)
         ON CONFLICT(id) DO NOTHING",
    )
    .bind(&e.id)
    .bind(&e.project_id)
    .bind(&e.from_node)
    .bind(&e.to_node)
    .execute(db)
    .await?;
    Ok(())
}

pub async fn list_workflow_edges(
    db: &SqlitePool,
    project_id: &str,
) -> AppResult<Vec<WorkflowEdge>> {
    Ok(
        sqlx::query_as::<_, WorkflowEdge>("SELECT * FROM workflow_edges WHERE project_id = ?")
            .bind(project_id)
            .fetch_all(db)
            .await?,
    )
}

// ---------- self_heal_reports ----------

pub async fn insert_heal_report(db: &SqlitePool, r: &SelfHealReport) -> AppResult<()> {
    sqlx::query(
        "INSERT INTO self_heal_reports
         (id,project_id,trigger,issues_found,issues_fixed,issues_skipped,report_json,snapshot_id,created_at)
         VALUES (?,?,?,?,?,?,?,?,?)",
    )
    .bind(&r.id)
    .bind(&r.project_id)
    .bind(&r.trigger)
    .bind(r.issues_found)
    .bind(r.issues_fixed)
    .bind(r.issues_skipped)
    .bind(&r.report_json)
    .bind(&r.snapshot_id)
    .bind(&r.created_at)
    .execute(db)
    .await?;
    Ok(())
}

pub async fn list_heal_reports(
    db: &SqlitePool,
    project_id: &str,
) -> AppResult<Vec<SelfHealReport>> {
    Ok(sqlx::query_as::<_, SelfHealReport>(
        "SELECT * FROM self_heal_reports WHERE project_id = ? ORDER BY created_at DESC",
    )
    .bind(project_id)
    .fetch_all(db)
    .await?)
}

// ---------- security_audits ----------

pub async fn insert_security_audit(db: &SqlitePool, a: &SecurityAudit) -> AppResult<()> {
    sqlx::query(
        "INSERT INTO security_audits
         (id,project_id,passed,checks_total,checks_passed,findings_json,created_at)
         VALUES (?,?,?,?,?,?,?)",
    )
    .bind(&a.id)
    .bind(&a.project_id)
    .bind(a.passed)
    .bind(a.checks_total)
    .bind(a.checks_passed)
    .bind(&a.findings_json)
    .bind(&a.created_at)
    .execute(db)
    .await?;
    Ok(())
}

pub async fn list_security_audits(
    db: &SqlitePool,
    project_id: &str,
    limit: i64,
) -> AppResult<Vec<SecurityAudit>> {
    Ok(sqlx::query_as::<_, SecurityAudit>(
        "SELECT * FROM security_audits
         WHERE project_id = ? OR project_id IS NULL
         ORDER BY created_at DESC LIMIT ?",
    )
    .bind(project_id)
    .bind(limit)
    .fetch_all(db)
    .await?)
}

// ---------- render_presets ----------

pub async fn list_render_presets(db: &SqlitePool) -> AppResult<Vec<RenderPreset>> {
    Ok(sqlx::query_as::<_, RenderPreset>(
        "SELECT * FROM render_presets ORDER BY is_builtin DESC, name ASC",
    )
    .fetch_all(db)
    .await?)
}

// ---------- cost_events ----------

pub async fn insert_cost_event(
    db: &SqlitePool,
    project_id: &str,
    route: &str,
    action: &str,
    credits: i64,
    confirmed: i64,
    shot_id: Option<&str>,
    agent: Option<&str>,
) -> AppResult<()> {
    let id = uuid::Uuid::new_v4().to_string();
    let created_at = chrono::Utc::now().to_rfc3339();
    sqlx::query(
        "INSERT INTO cost_events (id,project_id,route,action,credits,confirmed,shot_id,agent,created_at)
         VALUES (?,?,?,?,?,?,?,?,?)",
    )
    .bind(&id)
    .bind(project_id)
    .bind(route)
    .bind(action)
    .bind(credits)
    .bind(confirmed)
    .bind(shot_id)
    .bind(agent)
    .bind(&created_at)
    .execute(db)
    .await?;
    Ok(())
}

// ---------- health_checks ----------

pub async fn insert_health_check(db: &SqlitePool, hc: &HealthCheck) -> AppResult<()> {
    sqlx::query(
        "INSERT OR IGNORE INTO health_checks
         (id,db_connected,ffmpeg_found,ffprobe_found,storage_mb,db_size_kb,checked_at)
         VALUES (?,?,?,?,?,?,?)",
    )
    .bind(&hc.id)
    .bind(hc.db_connected)
    .bind(hc.ffmpeg_found)
    .bind(hc.ffprobe_found)
    .bind(hc.storage_mb)
    .bind(hc.db_size_kb)
    .bind(&hc.checked_at)
    .execute(db)
    .await?;
    Ok(())
}

pub async fn list_health_checks(db: &SqlitePool, limit: i64) -> AppResult<Vec<HealthCheck>> {
    Ok(sqlx::query_as::<_, HealthCheck>(
        "SELECT * FROM health_checks ORDER BY checked_at DESC LIMIT ?",
    )
    .bind(limit)
    .fetch_all(db)
    .await?)
}

// ---------- performance_events ----------

pub async fn insert_perf_event(
    db: &SqlitePool,
    project_id: Option<&str>,
    kind: &str,
    duration_ms: i64,
    detail: Option<&str>,
) -> AppResult<()> {
    let id = uuid::Uuid::new_v4().to_string();
    let created_at = chrono::Utc::now().to_rfc3339();
    sqlx::query(
        "INSERT INTO performance_events (id,project_id,kind,duration_ms,detail,created_at)
         VALUES (?,?,?,?,?,?)",
    )
    .bind(&id)
    .bind(project_id)
    .bind(kind)
    .bind(duration_ms)
    .bind(detail)
    .bind(&created_at)
    .execute(db)
    .await?;
    Ok(())
}

// ---------- macros ----------

pub async fn list_macros(db: &SqlitePool, project_id: Option<&str>) -> AppResult<Vec<Macro>> {
    match project_id {
        Some(pid) => Ok(sqlx::query_as::<_, Macro>(
            "SELECT * FROM macros WHERE project_id = ? OR project_id IS NULL ORDER BY name ASC",
        )
        .bind(pid)
        .fetch_all(db)
        .await?),
        None => Ok(sqlx::query_as::<_, Macro>(
            "SELECT * FROM macros WHERE project_id IS NULL ORDER BY name ASC",
        )
        .fetch_all(db)
        .await?),
    }
}

pub async fn insert_macro(db: &SqlitePool, m: &Macro) -> AppResult<()> {
    sqlx::query(
        "INSERT INTO macros (id,project_id,name,description,steps_json,created_at)
         VALUES (?,?,?,?,?,?)",
    )
    .bind(&m.id)
    .bind(&m.project_id)
    .bind(&m.name)
    .bind(&m.description)
    .bind(&m.steps_json)
    .bind(&m.created_at)
    .execute(db)
    .await?;
    Ok(())
}
