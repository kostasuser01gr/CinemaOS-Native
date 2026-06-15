// Shared application state held by Tauri and injected into every command via
// `State<'_, AppState>`. Holds the DB pool, resolved storage root, the live
// Google route status cache, and an in-memory map of running render jobs.
//
// SECURITY (Phase D): DriveOAuthState lives exclusively in RAM — raw tokens are
// NEVER written to SQLite, logs, or the frontend.  The refresh token is stored
// in macOS Keychain via CredentialStore.  The access token is in-memory only
// and is never serialised.

use std::collections::HashMap;
use std::path::PathBuf;
use std::sync::Arc;
use tokio::sync::RwLock;

use crate::google::router::RouteStatusMap;
use crate::render::jobs::RenderJob;

/// In-memory Drive OAuth state.  Never serialised, never logged, never sent to frontend.
#[derive(Debug, Default)]
pub struct DriveOAuthState {
    /// PKCE code_verifier kept alive from `drive_oauth_start` until `drive_oauth_callback`.
    pub verifier: Option<String>,
    /// Live access token (in-memory only, not persisted).
    pub access_token: Option<String>,
    /// Human-readable display email (safe to show in UI).
    pub email: Option<String>,
    /// ISO timestamp of last successful connect.
    pub connected_at: Option<String>,
}

pub struct AppState {
    /// SQLite connection pool (sqlx). One DB at `~/CinemaOS/cinemaos.db`.
    pub db: sqlx::SqlitePool,
    /// Root of local project storage: `~/CinemaOS`.
    pub storage_root: PathBuf,
    /// Cached availability of each Google route (gemini/image/veo/drive).
    pub routes: Arc<RwLock<RouteStatusMap>>,
    /// Render jobs currently executing, keyed by job id, for progress + cancel.
    #[allow(dead_code)] // planned: progress tracking and cancel API
    pub renders: Arc<RwLock<HashMap<String, RenderJob>>>,
    /// Drive OAuth in-memory state. Tokens never leave this struct to disk/logs/frontend.
    pub drive_oauth: Arc<RwLock<DriveOAuthState>>,
}

impl AppState {
    pub fn new(db: sqlx::SqlitePool, storage_root: PathBuf) -> Self {
        Self {
            db,
            storage_root,
            routes: Arc::new(RwLock::new(RouteStatusMap::default())),
            renders: Arc::new(RwLock::new(HashMap::new())),
            drive_oauth: Arc::new(RwLock::new(DriveOAuthState::default())),
        }
    }

    /// Absolute path to a project folder: `~/CinemaOS/projects/<id>`.
    pub fn project_dir(&self, project_id: &str) -> PathBuf {
        self.storage_root.join("projects").join(project_id)
    }
}
