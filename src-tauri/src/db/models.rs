// db::models — row structs shared across commands and serialized to the
// frontend. These mirror migrations/0001_init.sql and the TS types in
// src/lib/db/types.ts (keep the two in sync).
//
// Many structs are domain models reserved for future command handlers; the
// allow below keeps the compiler quiet without hiding real issues.
#![allow(dead_code)]

use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize, sqlx::FromRow)]
pub struct Project {
    pub id: String,
    pub title: String,
    pub episode: Option<String>,
    pub format: String,
    pub res_w: i64,
    pub res_h: i64,
    pub fps: i64,
    pub target_min: Option<i64>,
    pub target_max: Option<i64>,
    pub phase: String,
    pub deadline: Option<String>,
    pub style: Option<String>,
    pub logline: Option<String>,
    pub budget_credits: Option<i64>,
    pub archived: i64,
    pub created_at: String,
    pub updated_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, sqlx::FromRow)]
pub struct Scene {
    pub id: String,
    pub project_id: String,
    pub n: i64,
    pub title: Option<String>,
    pub dur: f64,
    pub purpose: Option<String>,
    pub beat: Option<String>,
    pub status: String,
    pub notes: Option<String>,
    pub ord: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize, sqlx::FromRow)]
pub struct Shot {
    pub id: String,
    pub scene_id: String,
    pub project_id: String,
    pub code: String,
    pub idx: i64,
    pub t: f64,
    pub dur: f64,
    pub characters: Option<String>, // JSON array
    pub location: Option<String>,
    pub action: Option<String>,
    pub framing: Option<String>,
    pub camera: Option<String>,
    pub lighting: Option<String>,
    pub dialogue: Option<String>,
    pub sound: Option<String>,
    pub route: String,
    pub status: String,
    pub clip_id: Option<String>,
    pub rating: i64,
    pub regen_count: i64,
    pub cost_credits: i64,
    pub notes: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, sqlx::FromRow)]
pub struct Asset {
    pub id: String,
    pub project_id: String,
    pub shot_id: Option<String>,
    pub filename: String,
    pub r#type: String,
    pub source: Option<String>,
    pub rel_path: String,
    pub duration: Option<f64>,
    pub resolution: Option<String>,
    pub fps: Option<i64>,
    pub status: String,
    pub rating: i64,
    pub version: i64,
    pub seed: Option<i64>,
    pub bytes: Option<i64>,
    pub notes: Option<String>,
    pub created_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, sqlx::FromRow)]
pub struct TimelineItem {
    pub id: String,
    pub track_id: String,
    pub project_id: String,
    pub ref_kind: String,
    pub ref_id: Option<String>,
    pub start: f64,
    pub trim_in: f64,
    pub trim_out: Option<f64>,
    pub dur: Option<f64>,
    pub vol: f64,
    pub muted: i64,
    pub fade_in: f64,
    pub fade_out: f64,
    pub transition: String,
    pub duck: i64,
    pub ord: i64,
    pub payload: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, sqlx::FromRow)]
pub struct RenderJobRow {
    pub id: String,
    pub project_id: String,
    pub preset: String,
    pub render_mode: String,
    pub status: String,
    pub progress: f64,
    pub stage: Option<String>,
    pub out_path: Option<String>,
    pub probe_json: Option<String>,
    pub error: Option<String>,
    pub started_at: Option<String>,
    pub finished_at: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, sqlx::FromRow)]
pub struct QuotaEvent {
    pub route: String,
    pub kind: String,
    pub credits: i64,
}

/// Aggregated credit picture for the Quota/Credit Tracker.
#[derive(Debug, Default, Serialize)]
pub struct CreditSummary {
    pub estimated: i64,
    pub confirmed: i64,
    pub failed: i64,
    pub refunded: i64,
    pub budget: Option<i64>,
}

#[derive(Debug, Clone, Serialize, Deserialize, sqlx::FromRow)]
pub struct Caption {
    pub id: String,
    pub project_id: String,
    pub shot_id: Option<String>,
    pub text: String,
    pub start: f64,
    pub end: f64,
    pub ord: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize, sqlx::FromRow)]
pub struct RouteStatusRow {
    pub route: String,
    pub model_id: Option<String>,
    pub status: String,
    pub detail: Option<String>,
    pub last_error: Option<String>,
    pub checked_at: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, sqlx::FromRow)]
pub struct LogRow {
    pub ts: String,
    pub level: String,
    pub source: Option<String>,
    pub command: Option<String>,
    pub msg: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, sqlx::FromRow)]
pub struct TimelineTrack {
    pub id: String,
    pub project_id: String,
    pub kind: String,
    pub ord: i64,
    pub enabled: i64,
}

// ---------- Ultra (0004_ultra.sql) structs ----------

#[derive(Debug, Clone, Serialize, Deserialize, sqlx::FromRow)]
pub struct AgentRun {
    pub id: String,
    pub project_id: String,
    pub agent: String,
    pub action: String,
    pub status: String,
    pub confidence: Option<i64>,
    pub input_json: Option<String>,
    pub output_json: Option<String>,
    pub proposed_actions: Option<String>,
    pub confirmed: i64,
    pub error: Option<String>,
    pub started_at: Option<String>,
    pub finished_at: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, sqlx::FromRow)]
pub struct ProjectSnapshot {
    pub id: String,
    pub project_id: String,
    pub label: String,
    pub snapshot_json: String,
    pub trigger: Option<String>,
    pub created_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, sqlx::FromRow)]
pub struct WorkflowNode {
    pub id: String,
    pub project_id: String,
    pub kind: String,
    pub status: String,
    pub label: String,
    pub agent_owner: Option<String>,
    pub estimated_cost: Option<i64>,
    pub error: Option<String>,
    pub payload_json: Option<String>,
    pub updated_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, sqlx::FromRow)]
pub struct WorkflowEdge {
    pub id: String,
    pub project_id: String,
    pub from_node: String,
    pub to_node: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, sqlx::FromRow)]
pub struct SelfHealReport {
    pub id: String,
    pub project_id: String,
    pub trigger: String,
    pub issues_found: i64,
    pub issues_fixed: i64,
    pub issues_skipped: i64,
    pub report_json: String,
    pub snapshot_id: Option<String>,
    pub created_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, sqlx::FromRow)]
pub struct SecurityAudit {
    pub id: String,
    pub project_id: Option<String>,
    pub passed: i64,
    pub checks_total: i64,
    pub checks_passed: i64,
    pub findings_json: Option<String>,
    pub created_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, sqlx::FromRow)]
pub struct RenderPreset {
    pub id: String,
    pub project_id: Option<String>,
    pub name: String,
    pub preset_json: String,
    pub is_default: i64,
    pub is_builtin: i64,
    pub created_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, sqlx::FromRow)]
pub struct Macro {
    pub id: String,
    pub project_id: Option<String>,
    pub name: String,
    pub description: Option<String>,
    pub steps_json: String,
    pub created_at: String,
}

// ---------- health_checks ----------

#[derive(Debug, Clone, Serialize, Deserialize, sqlx::FromRow)]
pub struct HealthCheck {
    pub id: String,
    pub db_connected: i64,
    pub ffmpeg_found: i64,
    pub ffprobe_found: i64,
    pub storage_mb: Option<i64>,
    pub db_size_kb: Option<i64>,
    pub checked_at: String,
}

// ---------- performance_events ----------

#[derive(Debug, Clone, Serialize, Deserialize, sqlx::FromRow)]
pub struct PerformanceEvent {
    pub id: String,
    pub project_id: Option<String>,
    pub kind: String,
    pub duration_ms: i64,
    pub detail: Option<String>,
    pub created_at: String,
}

// ---------- asset_health ----------

#[derive(Debug, Clone, Serialize, Deserialize, sqlx::FromRow)]
pub struct AssetHealth {
    pub id: String,
    pub asset_id: String,
    pub project_id: String,
    pub file_exists: i64,
    pub size_bytes: Option<i64>,
    pub is_orphaned: i64,
    pub has_duplicate: i64,
    pub ffprobe_ok: Option<i64>,
    pub issue: Option<String>,
    pub checked_at: String,
}

/// Non-FromRow summary for agent run listings.
#[derive(Debug, Clone, Serialize)]
pub struct AgentRunSummary {
    pub agent: String,
    pub last_status: String,
    pub last_action: String,
    pub confidence: Option<i64>,
    pub finished_at: Option<String>,
}
