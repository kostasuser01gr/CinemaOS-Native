// commands::workflow — pipeline node graph for CinemaOS Ultra.
// Computes node statuses from project DB state, upserts workflow_nodes/edges,
// and returns the full graph to the frontend.

use crate::db::{models::*, queries as q};
use crate::error::AppResult;
use crate::state::AppState;
use tauri::State;

/// The 20 pipeline node kinds in pipeline order.
#[allow(dead_code)] // used by workflow graph UI and future node-ordering logic
const PIPELINE_NODES: &[&str] = &[
    "idea",
    "script",
    "adaptation",
    "scene_plan",
    "shot_list",
    "character_bible",
    "location_bible",
    "style_bible",
    "prompt_pack",
    "image_generation",
    "video_generation",
    "manual_import",
    "clip_review",
    "timeline",
    "captions",
    "audio_mix",
    "watermark",
    "render",
    "qa",
    "delivery_pack",
];

fn node_label(kind: &str) -> &'static str {
    match kind {
        "idea" => "Idea & Logline",
        "script" => "Script",
        "adaptation" => "Adaptation",
        "scene_plan" => "Scene Plan",
        "shot_list" => "Shot List",
        "character_bible" => "Character Bible",
        "location_bible" => "Location Bible",
        "style_bible" => "Style Bible",
        "prompt_pack" => "Prompt Pack",
        "image_generation" => "Image Generation",
        "video_generation" => "Video Generation",
        "manual_import" => "Manual Import",
        "clip_review" => "Clip Review",
        "timeline" => "Timeline",
        "captions" => "Captions",
        "audio_mix" => "Audio Mix",
        "watermark" => "Watermark",
        "render" => "Render",
        "qa" => "QA",
        "delivery_pack" => "Delivery Pack",
        _ => "Unknown",
    }
}

fn node_next_action(kind: &str, status: &str) -> Option<String> {
    if status == "complete" {
        return None;
    }
    Some(
        match kind {
            "idea" => "Write logline in Command Center",
            "script" => "Add scenes in Scene Planner",
            "adaptation" => "Break scenes into shots",
            "scene_plan" => "Define scene statuses",
            "shot_list" => "Add shots with framing in Shot List",
            "character_bible" => "Define characters",
            "location_bible" => "Define locations",
            "style_bible" => "Set visual style",
            "prompt_pack" => "Review AI prompts for all shots",
            "image_generation" => "Generate images via Imagen route",
            "video_generation" => "Generate clips via Veo route",
            "manual_import" => "Import clips manually",
            "clip_review" => "Review and approve generated clips",
            "timeline" => "Arrange approved clips in Timeline Editor",
            "captions" => "Add dialogue captions in Caption Studio",
            "audio_mix" => "Mix audio tracks in Audio Studio",
            "watermark" => "Watermark applied automatically at render",
            "render" => "Run Final Submission render",
            "qa" => "Run QA checks after render",
            "delivery_pack" => "Build Delivery Pack",
            _ => "Review this stage",
        }
        .to_string(),
    )
}

fn node_blocking_reason(kind: &str) -> Option<String> {
    Some(
        match kind {
            "adaptation" => "Needs scenes first",
            "shot_list" => "Needs adaptation complete",
            "prompt_pack" => "Needs shot list complete",
            "image_generation" => "Needs prompt pack complete",
            "timeline" => "Needs approved clips",
            "captions" => "Needs timeline items",
            "render" => "Needs timeline items",
            "qa" => "Needs completed render",
            "delivery_pack" => "Needs QA pass — run QA checks first",
            _ => "Waiting for upstream stages",
        }
        .to_string(),
    )
}

fn node_agent_owner(kind: &str) -> Option<&'static str> {
    match kind {
        "idea" | "script" | "adaptation" | "scene_plan" | "shot_list" => Some("director"),
        "character_bible" | "location_bible" | "style_bible" => Some("screenwriter"),
        "prompt_pack" => Some("prompt_engineer"),
        "image_generation" | "video_generation" => Some("cinematographer"),
        "manual_import" => Some("producer"),
        "clip_review" | "timeline" => Some("editor"),
        "captions" => Some("caption_designer"),
        "audio_mix" => Some("sound_designer"),
        "watermark" | "render" => Some("render_engineer"),
        "qa" => Some("qa_supervisor"),
        "delivery_pack" => Some("delivery"),
        _ => None,
    }
}

// ---------------------------------------------------------------------------
// workflow_refresh
// ---------------------------------------------------------------------------

#[tauri::command]
pub async fn workflow_refresh(
    state: State<'_, AppState>,
    project_id: String,
) -> AppResult<Vec<WorkflowNode>> {
    let db = &state.db;
    let pid = &project_id;

    // ---- gather DB counts ----
    let project = q::get_project(db, pid).await?;

    let scene_count: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM scenes WHERE project_id = ?")
        .bind(pid)
        .fetch_one(db)
        .await
        .unwrap_or(0);

    let scenes_complete_count: i64 = sqlx::query_scalar(
        "SELECT COUNT(*) FROM scenes WHERE project_id = ? AND status = 'complete'",
    )
    .bind(pid)
    .fetch_one(db)
    .await
    .unwrap_or(0);

    let scenes_not_planning: i64 = sqlx::query_scalar(
        "SELECT COUNT(*) FROM scenes WHERE project_id = ? AND status != 'planning'",
    )
    .bind(pid)
    .fetch_one(db)
    .await
    .unwrap_or(0);

    let shot_count: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM shots WHERE project_id = ?")
        .bind(pid)
        .fetch_one(db)
        .await
        .unwrap_or(0);

    let shots_with_framing: i64 = sqlx::query_scalar(
        "SELECT COUNT(*) FROM shots WHERE project_id = ? AND framing IS NOT NULL",
    )
    .bind(pid)
    .fetch_one(db)
    .await
    .unwrap_or(0);

    let approved_shots: i64 = sqlx::query_scalar(
        "SELECT COUNT(*) FROM shots WHERE project_id = ? AND status = 'approved'",
    )
    .bind(pid)
    .fetch_one(db)
    .await
    .unwrap_or(0);

    let character_count: i64 =
        sqlx::query_scalar("SELECT COUNT(*) FROM characters WHERE project_id = ?")
            .bind(pid)
            .fetch_one(db)
            .await
            .unwrap_or(0);

    let location_count: i64 =
        sqlx::query_scalar("SELECT COUNT(*) FROM locations WHERE project_id = ?")
            .bind(pid)
            .fetch_one(db)
            .await
            .unwrap_or(0);

    let prompt_count: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM prompts WHERE project_id = ?")
        .bind(pid)
        .fetch_one(db)
        .await
        .unwrap_or(0);

    let image_asset_count: i64 =
        sqlx::query_scalar("SELECT COUNT(*) FROM assets WHERE project_id = ? AND type = 'image'")
            .bind(pid)
            .fetch_one(db)
            .await
            .unwrap_or(0);

    let video_veo_count: i64 = sqlx::query_scalar(
        "SELECT COUNT(*) FROM assets WHERE project_id = ? AND type = 'video' AND source LIKE '%Veo%'",
    )
    .bind(pid)
    .fetch_one(db)
    .await
    .unwrap_or(0);

    let timeline_count: i64 =
        sqlx::query_scalar("SELECT COUNT(*) FROM timeline_items WHERE project_id = ?")
            .bind(pid)
            .fetch_one(db)
            .await
            .unwrap_or(0);

    let audio_timeline_count: i64 = sqlx::query_scalar(
        "SELECT COUNT(*) FROM timeline_items ti
         INNER JOIN timeline_tracks tt ON tt.id = ti.track_id
         WHERE ti.project_id = ? AND tt.kind IN ('voice','music','sfx')",
    )
    .bind(pid)
    .fetch_one(db)
    .await
    .unwrap_or(0);

    let caption_count: i64 =
        sqlx::query_scalar("SELECT COUNT(*) FROM captions WHERE project_id = ?")
            .bind(pid)
            .fetch_one(db)
            .await
            .unwrap_or(0);

    // Render job states
    let render_done: i64 = sqlx::query_scalar(
        "SELECT COUNT(*) FROM render_jobs WHERE project_id = ? AND status = 'done'",
    )
    .bind(pid)
    .fetch_one(db)
    .await
    .unwrap_or(0);

    let render_running: i64 = sqlx::query_scalar(
        "SELECT COUNT(*) FROM render_jobs WHERE project_id = ? AND status = 'running'",
    )
    .bind(pid)
    .fetch_one(db)
    .await
    .unwrap_or(0);

    let render_latest_failed: i64 = sqlx::query_scalar(
        "SELECT COUNT(*) FROM render_jobs
         WHERE project_id = ? AND id = (
             SELECT id FROM render_jobs WHERE project_id = ? ORDER BY started_at DESC LIMIT 1
         ) AND status = 'failed'",
    )
    .bind(pid)
    .bind(pid)
    .fetch_one(db)
    .await
    .unwrap_or(0);

    // QA score (re-use render qa table if present, else derive from shot counts)
    let qa_score: i64 = {
        let passed: i64 = sqlx::query_scalar(
            "SELECT COUNT(*) FROM shots WHERE project_id = ? AND status = 'approved'",
        )
        .bind(pid)
        .fetch_one(db)
        .await
        .unwrap_or(0);
        if shot_count > 0 {
            passed * 100 / shot_count
        } else {
            0
        }
    };

    // Phase D: delivery pack presence and Drive upload state.
    let local_delivery_count: i64 =
        sqlx::query_scalar("SELECT COUNT(*) FROM delivery_packs WHERE project_id = ?")
            .bind(pid)
            .fetch_one(db)
            .await
            .unwrap_or(0);

    let drive_verified_count: i64 = sqlx::query_scalar(
        "SELECT COUNT(*) FROM delivery_packs
         WHERE project_id = ? AND drive_upload_status = 'done' AND verified_at IS NOT NULL",
    )
    .bind(pid)
    .fetch_one(db)
    .await
    .unwrap_or(0);

    // Planned veo/image shot counts for cost estimation
    let planned_veo: i64 = sqlx::query_scalar(
        "SELECT COUNT(*) FROM shots WHERE project_id = ? AND route = 'veo' AND status = 'planned'",
    )
    .bind(pid)
    .fetch_one(db)
    .await
    .unwrap_or(0);

    let planned_image: i64 = sqlx::query_scalar(
        "SELECT COUNT(*) FROM shots WHERE project_id = ? AND route IN ('imagen','image') AND status = 'planned'",
    )
    .bind(pid)
    .fetch_one(db)
    .await
    .unwrap_or(0);

    // ---- compute statuses ----
    let s_idea = if project.logline.is_some() {
        "complete"
    } else {
        "ready"
    };
    let s_script = if scene_count > 0 { "complete" } else { "ready" };
    let s_adaptation = if shot_count > 0 {
        "complete"
    } else if scene_count > 0 {
        "ready"
    } else {
        "blocked"
    };
    let s_scene_plan =
        if scene_count > 0 && (scenes_complete_count == scene_count || scenes_not_planning >= 3) {
            "complete"
        } else {
            "ready"
        };
    let s_shot_list = if shot_count > 0 && shots_with_framing == shot_count {
        "complete"
    } else if s_adaptation == "complete" {
        "ready"
    } else {
        "blocked"
    };
    let s_character_bible = if character_count > 0 {
        "complete"
    } else {
        "ready"
    };
    let s_location_bible = if location_count > 0 {
        "complete"
    } else {
        "ready"
    };
    let s_style_bible = if project.style.is_some() {
        "complete"
    } else {
        "ready"
    };
    let s_prompt_pack = if prompt_count > 0 {
        "complete"
    } else if s_shot_list == "complete" {
        "ready"
    } else {
        "blocked"
    };
    let s_image_gen = if image_asset_count > 0 {
        "complete"
    } else if s_prompt_pack == "complete" {
        "ready"
    } else {
        "idle"
    };
    let s_video_gen = if video_veo_count > 0 {
        "complete"
    } else {
        "idle"
    };
    let s_manual_import = "ready";
    let s_clip_review = if approved_shots > 0 {
        "complete"
    } else {
        "ready"
    };
    let s_timeline = if timeline_count > 0 {
        "complete"
    } else if s_clip_review == "complete" {
        "ready"
    } else {
        "blocked"
    };
    let s_captions = if caption_count > 0 {
        "complete"
    } else if s_timeline == "complete" {
        "ready"
    } else {
        "blocked"
    };
    let s_audio_mix = if audio_timeline_count > 0 {
        "complete"
    } else {
        "ready"
    };
    let s_watermark = "complete"; // built into render
    let s_render = if render_done > 0 {
        "complete"
    } else if render_running > 0 {
        "running"
    } else if render_latest_failed > 0 {
        "failed"
    } else if s_timeline == "complete" {
        "ready"
    } else {
        "blocked"
    };
    let s_qa = if s_render != "complete" {
        "blocked"
    } else if qa_score >= 80 {
        "complete"
    } else {
        "ready"
    };
    // Phase D: complete only when Drive upload verified; ready when local pack exists.
    let s_delivery = if drive_verified_count > 0 {
        "complete"
    } else if local_delivery_count > 0 {
        "ready" // local pack built, Drive upload pending
    } else if s_qa == "complete" {
        "ready" // QA passed, can now build pack
    } else {
        "blocked"
    };

    let statuses: &[(&str, &str)] = &[
        ("idea", s_idea),
        ("script", s_script),
        ("adaptation", s_adaptation),
        ("scene_plan", s_scene_plan),
        ("shot_list", s_shot_list),
        ("character_bible", s_character_bible),
        ("location_bible", s_location_bible),
        ("style_bible", s_style_bible),
        ("prompt_pack", s_prompt_pack),
        ("image_generation", s_image_gen),
        ("video_generation", s_video_gen),
        ("manual_import", s_manual_import),
        ("clip_review", s_clip_review),
        ("timeline", s_timeline),
        ("captions", s_captions),
        ("audio_mix", s_audio_mix),
        ("watermark", s_watermark),
        ("render", s_render),
        ("qa", s_qa),
        ("delivery_pack", s_delivery),
    ];

    let now = chrono::Utc::now().to_rfc3339();

    // ---- upsert nodes ----
    for (kind, status) in statuses {
        let node_id = format!("{pid}::{kind}");
        let estimated_cost: Option<i64> = match *kind {
            "video_generation" => Some(planned_veo * 10),
            "image_generation" => Some(planned_image * 2),
            "prompt_pack" => Some(shot_count),
            _ => None,
        };

        let next = node_next_action(kind, status);
        let blocking = if *status == "blocked" {
            node_blocking_reason(kind)
        } else {
            None
        };
        let payload_json = next
            .as_ref()
            .map(|na| serde_json::json!({"next_action": na}).to_string());
        let node = WorkflowNode {
            id: node_id,
            project_id: pid.to_string(),
            kind: kind.to_string(),
            status: status.to_string(),
            label: node_label(kind).to_string(),
            agent_owner: node_agent_owner(kind).map(String::from),
            estimated_cost,
            error: blocking,
            payload_json,
            updated_at: now.clone(),
        };
        q::upsert_workflow_node(db, &node).await?;
    }

    // ---- upsert edges (standard pipeline order) ----
    let pipeline_edges: &[(&str, &str)] = &[
        ("idea", "script"),
        ("script", "adaptation"),
        ("adaptation", "scene_plan"),
        ("scene_plan", "shot_list"),
        ("shot_list", "character_bible"),
        ("shot_list", "location_bible"),
        ("shot_list", "style_bible"),
        ("shot_list", "prompt_pack"),
        ("prompt_pack", "image_generation"),
        ("prompt_pack", "video_generation"),
        ("manual_import", "clip_review"),
        ("image_generation", "clip_review"),
        ("video_generation", "clip_review"),
        ("clip_review", "timeline"),
        ("timeline", "captions"),
        ("timeline", "audio_mix"),
        ("captions", "render"),
        ("audio_mix", "render"),
        ("watermark", "render"),
        ("render", "qa"),
        ("qa", "delivery_pack"),
    ];

    for (from, to) in pipeline_edges {
        let edge_id = format!("{pid}::{from}->{to}");
        let edge = WorkflowEdge {
            id: edge_id,
            project_id: pid.to_string(),
            from_node: format!("{pid}::{from}"),
            to_node: format!("{pid}::{to}"),
        };
        q::upsert_workflow_edge(db, &edge).await?;
    }

    // Return all nodes for this project
    q::list_workflow_nodes(db, pid).await
}

// ---------------------------------------------------------------------------
// workflow_nodes_list
// ---------------------------------------------------------------------------

#[tauri::command]
pub async fn workflow_nodes_list(
    state: State<'_, AppState>,
    project_id: String,
) -> AppResult<Vec<WorkflowNode>> {
    q::list_workflow_nodes(&state.db, &project_id).await
}

// ---------------------------------------------------------------------------
// workflow_edges_list
// ---------------------------------------------------------------------------

#[tauri::command]
pub async fn workflow_edges_list(
    state: State<'_, AppState>,
    project_id: String,
) -> AppResult<Vec<WorkflowEdge>> {
    q::list_workflow_edges(&state.db, &project_id).await
}

// ---------------------------------------------------------------------------
// derive_workflow_graph_status — alias for workflow_refresh (spec name)
// ---------------------------------------------------------------------------

#[tauri::command]
pub async fn derive_workflow_graph_status(
    state: State<'_, AppState>,
    project_id: String,
) -> AppResult<Vec<WorkflowNode>> {
    workflow_refresh(state, project_id).await
}

// ---------------------------------------------------------------------------
// update_workflow_node_status — manually set a node's status (e.g. running)
// ---------------------------------------------------------------------------

#[tauri::command]
pub async fn update_workflow_node_status(
    state: State<'_, AppState>,
    project_id: String,
    kind: String,
    status: String,
    error: Option<String>,
) -> AppResult<()> {
    let now = chrono::Utc::now().to_rfc3339();
    sqlx::query(
        "UPDATE workflow_nodes SET status = ?, error = ?, updated_at = ?
         WHERE project_id = ? AND kind = ?",
    )
    .bind(&status)
    .bind(&error)
    .bind(&now)
    .bind(&project_id)
    .bind(&kind)
    .execute(&state.db)
    .await?;
    Ok(())
}
