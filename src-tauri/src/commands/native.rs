// commands::native — Phase F: First-run diagnostics.
//
// SECURITY invariants:
//   - Returns no Gemini key content — only key_exists bool.
//   - Returns no Drive tokens — only drive_connected bool.
//   - Returns no OAuth codes, no raw credentials.
//   - All paths are absolute strings; no file content is included.

use crate::credentials::CredentialStore;
use crate::error::AppResult;
use crate::render::health as bin_health;
use crate::state::AppState;
use serde::{Deserialize, Serialize};
use tauri::State;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct FirstRunDiagnostics {
    pub build_mode: String,
    pub db_path: String,
    pub db_connected: bool,
    pub migrations_applied: u32,
    pub storage_root: String,
    pub projects_folder_writable: bool,
    pub delivery_folder_writable: bool,
    pub debug_folder_writable: bool,
    pub ffmpeg_found: bool,
    pub ffprobe_found: bool,
    pub ffmpeg_path: Option<String>,
    pub ffprobe_path: Option<String>,
    pub keychain_reachable: bool,
    pub gemini_key_present: bool,
    pub drive_connected: bool,
    pub last_delivery_version: Option<String>,
    pub debug_bundle_dir: String,
}

#[tauri::command]
pub async fn first_run_diagnostics(state: State<'_, AppState>) -> AppResult<FirstRunDiagnostics> {
    let db = &state.db;
    let root = &state.storage_root;

    // Build mode
    let build_mode = if cfg!(debug_assertions) {
        "dev".to_string()
    } else {
        "release".to_string()
    };

    // DB path + connection check
    let db_path = root.join("cinemaos.db").to_str().unwrap_or("").to_string();
    let db_connected = sqlx::query_scalar::<_, i64>("SELECT 1")
        .fetch_one(db)
        .await
        .map(|v| v == 1)
        .unwrap_or(false);

    // Migration count
    let migrations_applied: u32 =
        sqlx::query_scalar::<_, i64>("SELECT COUNT(*) FROM _sqlx_migrations WHERE success = 1")
            .fetch_one(db)
            .await
            .unwrap_or(0) as u32;

    let storage_root = root.to_str().unwrap_or("").to_string();

    // Folder writability
    let projects_folder_writable = folder_writable(&root.join("projects"));
    let delivery_folder_writable = folder_writable(&root.join("delivery"));
    let debug_folder_writable = folder_writable(&root.join("debug"));

    // FFmpeg / ffprobe via PATH (sidecar is used at runtime via tauri-plugin-shell)
    let ffmpeg = bin_health::check("ffmpeg");
    let ffprobe = bin_health::check("ffprobe");

    // Keychain reachability — probe with known account. "item not found" = reachable.
    let keychain_reachable = {
        use security_framework::passwords::get_generic_password;
        match get_generic_password("com.cinemaos.native", "gemini-api-key") {
            Ok(_) => true,
            Err(e) => {
                let msg = e.to_string().to_lowercase();
                !msg.contains("denied")
                    && !msg.contains("locked")
                    && !msg.contains("interaction not allowed")
            }
        }
    };

    let creds = CredentialStore::default();
    let gemini_key_present = creds.exists();
    let drive_connected = creds.drive_token_exists();

    // Last delivery version
    let last_delivery_version: Option<String> =
        sqlx::query_scalar("SELECT version FROM delivery_packs ORDER BY created_at DESC LIMIT 1")
            .fetch_optional(db)
            .await
            .unwrap_or(None)
            .flatten();

    let debug_bundle_dir = root.join("debug").to_str().unwrap_or("").to_string();

    Ok(FirstRunDiagnostics {
        build_mode,
        db_path,
        db_connected,
        migrations_applied,
        storage_root,
        projects_folder_writable,
        delivery_folder_writable,
        debug_folder_writable,
        ffmpeg_found: ffmpeg.found,
        ffprobe_found: ffprobe.found,
        ffmpeg_path: ffmpeg.path,
        ffprobe_path: ffprobe.path,
        keychain_reachable,
        gemini_key_present,
        drive_connected,
        last_delivery_version,
        debug_bundle_dir,
    })
}

fn folder_writable(path: &std::path::Path) -> bool {
    if std::fs::create_dir_all(path).is_err() {
        return false;
    }
    let probe = path.join(".write_test");
    if std::fs::write(&probe, b"").is_err() {
        return false;
    }
    std::fs::remove_file(&probe).is_ok()
}
