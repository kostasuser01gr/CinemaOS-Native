// CinemaOS Native — Tauri entry point.
// Registers plugins, opens/migrates the SQLite DB, builds AppState, and wires
// the full #[tauri::command] surface that the frontend invokes.

#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod chat;
mod commands;
mod credentials;
mod db;
mod error;
mod files;
mod google;
mod render;
mod state;

use state::AppState;
use std::path::PathBuf;
use tauri::{Emitter, Manager};

fn storage_root() -> PathBuf {
    // ~/CinemaOS — created on first run.
    let home = dirs_home();
    home.join("CinemaOS")
}

fn dirs_home() -> PathBuf {
    std::env::var_os("HOME")
        .map(PathBuf::from)
        .unwrap_or_else(|| PathBuf::from("."))
}

#[tokio::main]
async fn main() {
    tracing_subscriber::fmt()
        .with_env_filter("cinemaos_native=debug,info")
        .init();

    let root = storage_root();
    tracing::info!(storage_root = %root.display(), "app startup");
    std::fs::create_dir_all(root.join("projects")).ok();

    // Open SQLite and run migrations (see migrations/0001_init.sql).
    let db_url = format!("sqlite://{}?mode=rwc", root.join("cinemaos.db").display());
    let pool = db::open_and_migrate(&db_url).await.expect("db init");
    tracing::info!(db_path = %root.join("cinemaos.db").display(), "database ready");

    // Seed the Last Fare demo on first run (idempotent).
    match db::seed_if_empty(&pool).await {
        Ok(true) => {
            if let Err(error) =
                files::scaffold_project(&root.join("projects").join("last_fare_ep1"))
            {
                tracing::warn!("project folders not created: {error}");
            }
            tracing::info!("seeded Last Fare demo");
        }
        Ok(false) => {}
        Err(e) => tracing::warn!("seed skipped: {e}"),
    }

    let app_state = AppState::new(pool, root);
    if let Some(project_id) = std::env::args()
        .skip_while(|arg| arg != "--qa-project")
        .nth(1)
    {
        match commands::render::qa_compute(&app_state, &project_id).await {
            Ok(report) => {
                println!(
                    "QA {}/{} passed ({}%)",
                    report.passed, report.total, report.score
                );
                return;
            }
            Err(error) => {
                eprintln!("QA failed: {error}");
                std::process::exit(1);
            }
        }
    }

    tauri::Builder::default()
        .plugin(tauri_plugin_sql::Builder::default().build())
        .plugin(tauri_plugin_shell::init())
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_http::init())
        .plugin(tauri_plugin_deep_link::init())
        .setup(|app| {
            use tauri::menu::{MenuBuilder, MenuItemBuilder, SubmenuBuilder};

            let workspace_palette = MenuItemBuilder::new("Open Command Palette")
                .id("workspace_palette")
                .accelerator("CmdOrCtrl+K")
                .build(app)?;
            let workspace_save_layout = MenuItemBuilder::new("Save Layout")
                .id("workspace_save_layout")
                .build(app)?;
            let workspace_recovery_panel = MenuItemBuilder::new("Recovery Panel")
                .id("workspace_recovery_panel")
                .build(app)?;

            let workspace_menu = SubmenuBuilder::new(app, "Workspace")
                .item(&workspace_palette)
                .item(&workspace_save_layout)
                .separator()
                .item(&workspace_recovery_panel)
                .build()?;

            let float_release = MenuItemBuilder::new("Float Release Panel")
                .id("window_float_release")
                .accelerator("CmdOrCtrl+Option+F")
                .build(app)?;
            let float_rc = MenuItemBuilder::new("Float RC Gate Panel")
                .id("window_float_rc")
                .accelerator("CmdOrCtrl+Option+R")
                .build(app)?;

            let window_menu = SubmenuBuilder::new(app, "Window")
                .item(&float_release)
                .item(&float_rc)
                .build()?;

            let menu = MenuBuilder::new(app)
                .item(&workspace_menu)
                .item(&window_menu)
                .build()?;

            app.set_menu(menu)?;

            let app_handle = app.handle().clone();
            app.on_menu_event(move |_app, event| {
                if let Some(win) = app_handle.get_webview_window("main") {
                    let payload: serde_json::Value = serde_json::json!({
                        "menu_id": event.id().0,
                    });
                    let _ = win.emit("tauri://menu-event", payload);
                }
            });

            Ok(())
        })
        .manage(app_state)
        .invoke_handler(tauri::generate_handler![
            // ---- system / health / load* ----
            commands::system::system_health,
            commands::system::db_init,
            commands::system::db_health,
            commands::system::db_seed,
            commands::system::seed_if_empty,
            commands::system::load_project,
            commands::system::load_scenes,
            commands::system::load_shots,
            commands::system::load_assets,
            commands::system::load_captions,
            commands::system::load_timeline,
            commands::system::load_render_jobs,
            commands::system::load_qa,
            commands::system::load_logs,
            commands::system::load_routes,
            commands::system::load_credits,
            // ---- project / story ----
            commands::project::project_list,
            commands::project::project_create,
            commands::project::project_duplicate,
            commands::project::project_archive,
            commands::project::project_export_json,
            commands::project::project_restore_version,
            commands::project::script_adapt,
            commands::project::scenes_plan,
            commands::project::shots_generate,
            commands::project::shot_update,
            commands::project::prompts_generate,
            // ---- generation ----
            commands::gen::gen_estimate,
            commands::gen::gen_queue_images,
            commands::gen::gen_queue_veo,
            commands::gen::gen_run_item,
            commands::gen::gen_retry,
            commands::gen::gen_import_asset,
            commands::gen::asset_rate,
            commands::gen::asset_assign,
            // ---- gated generation ----
            commands::gen_gated::generate_text_gated,
            commands::gen_gated::generate_structured_json_gated,
            // ---- Release Control Center + Runbooks + Recovery Drills (Phase O) ----
            commands::release_control::run_release_readiness_checks,
            commands::release_control::list_release_readiness_checks,
            commands::release_control::create_release_manifest,
            commands::release_control::get_latest_release_manifest,
            commands::release_control::list_release_manifests,
            commands::release_control::create_release_runbook,
            commands::release_control::list_release_runbooks,
            commands::release_control::run_release_recovery_drill,
            commands::release_control::list_release_recovery_drills,
            commands::release_control::create_release_gate_decision,
            commands::release_control::export_release_control_report,
            commands::release_control::explain_release_blockers,
            // ---- Release Candidate Gate (Phase P) ----
            commands::release_candidate_gate::create_release_candidate_run,
            commands::release_candidate_gate::run_release_candidate_checks,
            commands::release_candidate_gate::get_release_candidate_run,
            commands::release_candidate_gate::list_release_candidate_runs,
            commands::release_candidate_gate::create_release_candidate_approval,
            commands::release_candidate_gate::export_release_candidate_report,
            commands::release_candidate_gate::explain_release_candidate_blockers,
            // ---- Commit Observability + Review Analytics + Failure Replay (Phase N) ----
            commands::ai_commit_observability::create_ai_commit_metrics_snapshot,
            commands::ai_commit_observability::list_ai_commit_metrics_snapshots,
            commands::ai_commit_observability::get_ai_commit_metrics_snapshot,
            commands::ai_commit_observability::refresh_ai_commit_review_analytics,
            commands::ai_commit_observability::get_ai_commit_review_analytics,
            commands::ai_commit_observability::run_ai_commit_health_checks,
            commands::ai_commit_observability::list_ai_commit_health_checks,
            commands::ai_commit_observability::record_ai_commit_failure,
            commands::ai_commit_observability::create_ai_commit_failure_replay,
            commands::ai_commit_observability::run_ai_commit_failure_replay,
            commands::ai_commit_observability::resolve_ai_commit_failure_replay,
            commands::ai_commit_observability::list_ai_commit_failure_replays,
            commands::ai_commit_observability::explain_ai_commit_blockers,
            commands::ai_commit_observability::export_ai_commit_observability_report,
            // ---- Commit Intelligence + Plan Merge + Human Review Queue (Phase M) ----
            commands::ai_commit_intelligence::enqueue_ai_commit_plan,
            commands::ai_commit_intelligence::list_ai_commit_review_queue,
            commands::ai_commit_intelligence::update_ai_commit_queue_status,
            commands::ai_commit_intelligence::compare_ai_commit_plans,
            commands::ai_commit_intelligence::inspect_ai_commit_plan_links,
            commands::ai_commit_intelligence::generate_ai_commit_resolution_suggestions,
            commands::ai_commit_intelligence::apply_ai_commit_resolution_suggestion,
            commands::ai_commit_intelligence::create_ai_commit_merge_group,
            commands::ai_commit_intelligence::validate_ai_commit_merge_group,
            commands::ai_commit_intelligence::apply_ai_commit_merge_group,
            commands::ai_commit_intelligence::reject_ai_commit_merge_group,
            commands::ai_commit_intelligence::export_ai_commit_queue_report,
            // ---- Safe Commit Orchestrator (Phase L) ----
            commands::ai_commit_orchestrator::plan_ai_draft_commit,
            commands::ai_commit_orchestrator::get_ai_commit_plan,
            commands::ai_commit_orchestrator::list_ai_commit_plans,
            commands::ai_commit_orchestrator::apply_ai_commit_plan,
            commands::ai_commit_orchestrator::revert_ai_commit_plan,
            commands::ai_commit_orchestrator::get_ai_commit_snapshot,
            commands::ai_commit_orchestrator::get_ai_commit_undo_record,
            commands::ai_commit_orchestrator::validate_ai_commit_plan,
            commands::ai_commit_orchestrator::inspect_ai_commit_conflicts,
            commands::ai_commit_orchestrator::export_ai_commit_audit_pack,
            // ---- AI draft review + versioning (Phase K) ----
            commands::ai_draft_review::list_ai_draft_versions,
            commands::ai_draft_review::get_ai_draft_version,
            commands::ai_draft_review::create_ai_draft_version,
            commands::ai_draft_review::rollback_ai_draft_to_version,
            commands::ai_draft_review::fork_ai_draft_artifact,
            commands::ai_draft_review::duplicate_ai_draft_artifact,
            commands::ai_draft_review::add_ai_draft_review_note,
            commands::ai_draft_review::list_ai_draft_review_events,
            commands::ai_draft_review::diff_ai_draft_versions,
            commands::ai_draft_review::preview_ai_draft_commit,
            // ---- AI workflow authoring (Phase J) ----
            commands::ai_drafts::generate_scene_plan_draft,
            commands::ai_drafts::generate_prompt_pack_draft,
            commands::ai_drafts::generate_character_bible_draft,
            commands::ai_drafts::generate_location_bible_draft,
            commands::ai_drafts::generate_qa_suggestions_draft,
            commands::ai_drafts::list_ai_draft_artifacts,
            commands::ai_drafts::get_ai_draft_artifact,
            commands::ai_drafts::approve_ai_draft_artifact,
            commands::ai_drafts::reject_ai_draft_artifact,
            commands::ai_drafts::commit_ai_draft_artifact,
            // ---- timeline / captions / audio ----
            commands::timeline::timeline_assemble,
            commands::timeline::timeline_update_clip,
            commands::timeline::timeline_split,
            commands::timeline::timeline_reorder,
            commands::timeline::captions_generate,
            commands::timeline::captions_export_srt,
            commands::timeline::audio_mix,
            // ---- render ----
            commands::render::render_preview_command,
            commands::render::render_start,
            commands::render::render_cancel,
            commands::render::render_probe,
            // ---- qa ----
            commands::render::qa_run,
            // ---- google / creds / drive ----
            commands::creds::creds_set_gemini_key,
            commands::creds::creds_test,
            commands::creds::save_gemini_key,
            commands::creds::rotate_gemini_key,
            commands::creds::delete_gemini_key,
            commands::creds::test_gemini_key,
            commands::creds::test_gemini_key_live,
            commands::creds::gemini_key_status,
            commands::creds::list_gemini_models,
            commands::creds::list_gemini_models_live,
            commands::creds::generate_text,
            commands::creds::generate_text_live_smoke,
            commands::creds::generate_structured_json,
            commands::creds::generate_structured_json_live_smoke,
            commands::creds::routes_detect,
            // ---- delivery pack (Phase D) ----
            commands::delivery::build_delivery_pack,
            commands::delivery::open_delivery_folder,
            commands::delivery::list_delivery_packs,
            commands::delivery::get_delivery_status,
            // ---- Drive OAuth + upload (Phase D) ----
            commands::drive::drive_oauth_start,
            commands::drive::drive_oauth_callback,
            commands::drive::drive_oauth_status,
            commands::drive::drive_oauth_disconnect,
            commands::drive::drive_create_project_folder,
            commands::drive::drive_upload_delivery_pack,
            commands::drive::drive_verify_upload,
            commands::drive::drive_get_share_link,
            // ---- chat ----
            commands::chat::chat_resolve,
            commands::chat::chat_execute,
            // ---- agents ----
            commands::agents::list_agents,
            commands::agents::run_agent,
            commands::agents::agent_run_director,
            commands::agents::agent_run_producer,
            commands::agents::agent_run_editor,
            commands::agents::agent_run_qa_supervisor,
            commands::agents::agent_run_render_engineer,
            commands::agents::agent_run_self_healing,
            commands::agents::agents_list_runs,
            commands::agents::agents_run_all,
            // ---- workflow graph ----
            commands::workflow::workflow_refresh,
            commands::workflow::derive_workflow_graph_status,
            commands::workflow::workflow_nodes_list,
            commands::workflow::workflow_edges_list,
            commands::workflow::update_workflow_node_status,
            // ---- snapshots / health ----
            commands::snapshots::create_project_snapshot,
            commands::snapshots::list_project_snapshots,
            commands::snapshots::record_health_check,
            // ---- self-heal (Phase B) ----
            commands::health::diagnose_project,
            commands::health::self_heal_project,
            commands::health::scan_asset_health,
            commands::health::list_self_heal_reports,
            commands::health::list_health_checks,
            // ---- QA autofix + audits (Phase C) ----
            commands::qa_autofix::qa_autofix_project,
            commands::audit::audit_security,
            commands::audit::audit_cost,
            commands::agents::agent_run_security,
            commands::agents::agent_run_cost_controller,
            // ---- debug bundle + live acceptance probes (Phase E) ----
            commands::debug::export_debug_bundle,
            commands::debug::live_gemini_check,
            commands::debug::live_drive_check,
            // ---- native packaging + first-run diagnostics (Phase F) ----
            commands::native::first_run_diagnostics,
            // ---- Gemini capability discovery (Phase H) ----
            commands::capabilities::discover_gemini_capabilities,
            commands::capabilities::get_gemini_capabilities,
            // ---- Native Workspace Layer (Phase Q) ----
            commands::native_workspace::save_native_workspace_layout,
            commands::native_workspace::list_native_workspace_layouts,
            commands::native_workspace::load_native_workspace_layout,
            commands::native_workspace::save_native_workspace_window,
            commands::native_workspace::list_native_workspace_windows,
            commands::native_workspace::create_native_workspace_recovery_point,
            commands::native_workspace::restore_native_workspace_recovery_point,
            commands::native_workspace::register_native_workspace_shortcut,
            commands::native_workspace::list_native_workspace_shortcuts,
            commands::native_workspace::export_native_workspace_report,
            // ---- Tauri Native Bridge (Phase R) ----
            commands::tauri_native_bridge::detect_tauri_native_capabilities,
            commands::tauri_native_bridge::list_tauri_native_capabilities,
            commands::tauri_native_bridge::save_tauri_window_state,
            commands::tauri_native_bridge::list_tauri_window_states,
            commands::tauri_native_bridge::register_tauri_shortcut,
            commands::tauri_native_bridge::list_tauri_shortcuts,
            commands::tauri_native_bridge::record_tauri_menu_event,
            commands::tauri_native_bridge::export_tauri_native_bridge_report,
            // Phase V: runtime diagnostics
            commands::runtime_diagnostics::run_runtime_diagnostics,
            commands::runtime_diagnostics::export_diagnostics_report,
            commands::runtime_diagnostics::clear_diagnostics_events,
        ])
        .run(tauri::generate_context!())
        .expect("error while running CinemaOS Native");
}
