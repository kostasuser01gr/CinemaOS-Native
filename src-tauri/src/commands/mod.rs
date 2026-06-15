// commands — the #[tauri::command] surface invoked from the frontend. Each
// domain file groups related handlers. Every handler takes State<AppState>,
// returns AppResult<T>, and credit-spending handlers require `confirm: bool`.

pub mod agents;
pub mod ai_commit_intelligence;
pub mod ai_commit_observability;
pub mod ai_commit_orchestrator;
pub mod ai_draft_review;
pub mod ai_drafts;
pub mod audit;
pub mod capabilities;
pub mod chat;
pub mod creds;
pub mod debug;
pub mod delivery;
pub mod drive;
pub mod gemini_actions;
pub mod gen;
pub mod gen_gated;
pub mod health;
pub mod native;
pub mod native_workspace;
pub mod project;
pub mod qa_autofix;
pub mod release_candidate_gate;
pub mod release_control;
pub mod render;
pub mod snapshots;
pub mod system;
pub mod tauri_native_bridge;
pub mod runtime_diagnostics;
pub mod timeline;
pub mod workflow;
