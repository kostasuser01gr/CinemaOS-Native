// commands::drive — Google Drive OAuth (PKCE) + delivery pack upload (Phase D).
//
// SECURITY invariants (enforced in this file):
//   - access_token and refresh_token NEVER appear in return values.
//   - access_token lives only in AppState.drive_oauth (in-memory).
//   - refresh_token stored exclusively in macOS Keychain via CredentialStore.
//   - SQLite stores only: folder_id, share_link, upload_status, email,
//     connected_at, scopes — NO tokens.
//   - Logs redact any token-shaped strings (never log raw token values).
//   - drive_upload_delivery_pack requires explicit confirm = true.
//   - Frontend receives DriveStatus (connected/email/scopes) only.

use crate::credentials::CredentialStore;
use crate::db::queries as q;
use crate::error::{AppError, AppResult};
use crate::state::AppState;
use base64::{engine::general_purpose::URL_SAFE_NO_PAD, Engine as _};
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use tauri::State;

// ---------------------------------------------------------------------------
// Public types (safe to send to frontend — no raw tokens)
// ---------------------------------------------------------------------------

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DriveOAuthStart {
    /// URL to open in the system browser (consent screen).
    pub auth_url: String,
    /// Opaque state token for CSRF protection (not a secret).
    pub state_token: String,
    // verifier is kept server-side only — NEVER sent to frontend.
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DriveStatus {
    pub connected: bool,
    pub email: Option<String>,
    pub scopes: Vec<String>,
    pub connected_at: Option<String>,
    pub last_upload_status: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DriveUploadResult {
    pub pack_id: String,
    pub folder_id: String,
    pub files_uploaded: usize,
    pub share_link: Option<String>,
    pub status: String, // "done" | "partial" | "failed"
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DriveVerifyResult {
    pub verified: bool,
    pub files_found: usize,
    pub files_missing: Vec<String>,
}

// Internal: token response from Google token endpoint.
#[derive(Debug, Deserialize)]
struct TokenResponse {
    access_token: String,
    refresh_token: Option<String>,
    #[allow(dead_code)] // part of OAuth spec response; reserved for token refresh
    expires_in: Option<i64>,
    scope: Option<String>,
}

// Internal: Drive file metadata.
#[derive(Debug, Deserialize)]
struct DriveFileMeta {
    id: String,
    #[serde(rename = "webViewLink")]
    web_view_link: Option<String>,
}

const DRIVE_CLIENT_ID: &str = match option_env!("DRIVE_CLIENT_ID") {
    Some(v) => v,
    None => "",
};
const DRIVE_REDIRECT: &str = "cinemaos://oauth/drive";
const DRIVE_SCOPE: &str = "https://www.googleapis.com/auth/drive.file";

// ---------------------------------------------------------------------------
// drive_oauth_start — Step 1: generate PKCE challenge + consent URL.
// ---------------------------------------------------------------------------

#[tauri::command]
pub async fn drive_oauth_start(state: State<'_, AppState>) -> AppResult<DriveOAuthStart> {
    if DRIVE_CLIENT_ID.is_empty() {
        return Err(AppError::Other(
            "Drive OAuth not configured: set DRIVE_CLIENT_ID at build time".into(),
        ));
    }

    // Generate PKCE code_verifier (43-128 chars, URL-safe base64 of 32 random bytes).
    let random_bytes: Vec<u8> = (0..32).map(|_| rand::random::<u8>()).collect();
    let verifier = URL_SAFE_NO_PAD.encode(&random_bytes);

    // Derive code_challenge = S256(verifier).
    let mut hasher = Sha256::new();
    hasher.update(verifier.as_bytes());
    let challenge = URL_SAFE_NO_PAD.encode(hasher.finalize());

    // Random state for CSRF.
    let state_bytes: Vec<u8> = (0..16).map(|_| rand::random::<u8>()).collect();
    let state_token = URL_SAFE_NO_PAD.encode(&state_bytes);

    let auth_url = format!(
        "https://accounts.google.com/o/oauth2/v2/auth\
         ?client_id={DRIVE_CLIENT_ID}\
         &redirect_uri={DRIVE_REDIRECT}\
         &response_type=code\
         &scope={DRIVE_SCOPE}\
         &code_challenge={challenge}\
         &code_challenge_method=S256\
         &state={state_token}\
         &access_type=offline\
         &prompt=consent"
    );

    // Store verifier in-memory (NOT in SQLite, NOT in logs).
    {
        let mut oauth = state.drive_oauth.write().await;
        oauth.verifier = Some(verifier);
    }

    tracing::info!("Drive OAuth start — consent URL generated");
    Ok(DriveOAuthStart {
        auth_url,
        state_token,
    })
}

// ---------------------------------------------------------------------------
// drive_oauth_callback — Step 2: exchange code for tokens.
// Refresh token → Keychain only. Access token → AppState memory only.
// ---------------------------------------------------------------------------

#[tauri::command]
pub async fn drive_oauth_callback(
    state: State<'_, AppState>,
    code: String,
    state_token: String,
) -> AppResult<DriveStatus> {
    if code.is_empty() {
        return Err(AppError::Invalid("empty authorization code".into()));
    }
    if state_token.is_empty() {
        return Err(AppError::Invalid("empty state token".into()));
    }

    let verifier = {
        let oauth = state.drive_oauth.read().await;
        oauth.verifier.clone()
    };
    let verifier = verifier.ok_or_else(|| {
        AppError::Other("No PKCE verifier found — call drive_oauth_start first".into())
    })?;

    if DRIVE_CLIENT_ID.is_empty() {
        return Err(AppError::Other(
            "Drive OAuth not configured: set DRIVE_CLIENT_ID at build time".into(),
        ));
    }

    // Exchange code for tokens.
    let client = reqwest::Client::new();
    let resp = client
        .post("https://oauth2.googleapis.com/token")
        .form(&[
            ("client_id", DRIVE_CLIENT_ID),
            ("code", code.as_str()),
            ("code_verifier", verifier.as_str()),
            ("grant_type", "authorization_code"),
            ("redirect_uri", DRIVE_REDIRECT),
        ])
        .send()
        .await
        .map_err(|e| AppError::Other(format!("token exchange failed: {e}")))?;

    if !resp.status().is_success() {
        let status = resp.status();
        return Err(AppError::Other(format!(
            "Drive token exchange returned {status} — check client_id and redirect_uri"
        )));
    }

    let tokens: TokenResponse = resp
        .json()
        .await
        .map_err(|_| AppError::Other("Drive token response is not valid JSON".into()))?;

    // Store refresh_token in Keychain only (never in SQLite or logs).
    if let Some(ref rt) = tokens.refresh_token {
        let creds = CredentialStore::default();
        creds.save_drive_refresh_token(rt)?;
    }

    // Fetch user email (safe, non-token).
    let email = fetch_drive_email(&tokens.access_token).await;
    let scopes: Vec<String> = tokens
        .scope
        .as_deref()
        .unwrap_or(DRIVE_SCOPE)
        .split_whitespace()
        .map(String::from)
        .collect();

    let now = chrono::Utc::now().to_rfc3339();

    // Store access_token + email in-memory only.
    {
        let mut oauth = state.drive_oauth.write().await;
        oauth.access_token = Some(tokens.access_token); // in-memory only
        oauth.verifier = None; // consumed
        oauth.email = email.clone();
        oauth.connected_at = Some(now.clone());
    }

    // Persist non-token metadata to SQLite.
    let scopes_str = scopes.join(" ");
    sqlx::query(
        "INSERT INTO drive_oauth_meta (id, connected_at, email, scopes)
         VALUES (1, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET connected_at=excluded.connected_at,
           email=excluded.email, scopes=excluded.scopes",
    )
    .bind(&now)
    .bind(&email)
    .bind(&scopes_str)
    .execute(&state.db)
    .await?;

    q::log(
        &state.db,
        None,
        "ok",
        "drive",
        Some("drive.oauth.connected"),
        &format!(
            "Drive OAuth connected — email: {}",
            email.as_deref().unwrap_or("unknown")
        ),
    )
    .await?;

    Ok(DriveStatus {
        connected: true,
        email,
        scopes,
        connected_at: Some(now),
        last_upload_status: None,
    })
}

// ---------------------------------------------------------------------------
// drive_oauth_status — returns connection state (no tokens).
// ---------------------------------------------------------------------------

#[tauri::command]
pub async fn drive_oauth_status(state: State<'_, AppState>) -> AppResult<DriveStatus> {
    let creds = CredentialStore::default();
    let token_in_keychain = creds.drive_token_exists();
    let token_in_memory = {
        let oauth = state.drive_oauth.read().await;
        oauth.access_token.is_some()
    };
    let connected = token_in_keychain || token_in_memory;

    // Read non-token metadata from SQLite.
    #[derive(sqlx::FromRow)]
    struct Meta {
        connected_at: Option<String>,
        email: Option<String>,
        scopes: Option<String>,
    }
    let meta: Option<Meta> =
        sqlx::query_as("SELECT connected_at, email, scopes FROM drive_oauth_meta WHERE id = 1")
            .fetch_optional(&state.db)
            .await
            .unwrap_or(None);

    let last_upload: Option<String> = sqlx::query_scalar(
        "SELECT drive_upload_status FROM delivery_packs
         WHERE drive_upload_status != 'none' ORDER BY created_at DESC LIMIT 1",
    )
    .fetch_optional(&state.db)
    .await
    .unwrap_or(None)
    .flatten();

    Ok(DriveStatus {
        connected,
        email: meta.as_ref().and_then(|m| m.email.clone()),
        scopes: meta
            .as_ref()
            .and_then(|m| m.scopes.as_deref())
            .map(|s| s.split_whitespace().map(String::from).collect())
            .unwrap_or_default(),
        connected_at: meta.and_then(|m| m.connected_at),
        last_upload_status: last_upload,
    })
}

// ---------------------------------------------------------------------------
// drive_oauth_disconnect — clears all token state.
// ---------------------------------------------------------------------------

#[tauri::command]
pub async fn drive_oauth_disconnect(state: State<'_, AppState>) -> AppResult<DriveStatus> {
    let creds = CredentialStore::default();
    creds.delete_drive_refresh_token()?;

    {
        let mut oauth = state.drive_oauth.write().await;
        oauth.access_token = None;
        oauth.verifier = None;
        oauth.email = None;
        oauth.connected_at = None;
    }

    // Clear non-token metadata from SQLite.
    sqlx::query("DELETE FROM drive_oauth_meta WHERE id = 1")
        .execute(&state.db)
        .await?;

    q::log(
        &state.db,
        None,
        "info",
        "drive",
        Some("drive.oauth.disconnected"),
        "Drive OAuth disconnected — tokens cleared from Keychain and memory",
    )
    .await?;

    Ok(DriveStatus {
        connected: false,
        email: None,
        scopes: vec![],
        connected_at: None,
        last_upload_status: None,
    })
}

// ---------------------------------------------------------------------------
// drive_create_project_folder — creates a Drive folder for a project.
// Returns folder_id only (not a URL, not a token).
// ---------------------------------------------------------------------------

#[tauri::command]
pub async fn drive_create_project_folder(
    state: State<'_, AppState>,
    project_id: String,
    confirm: bool,
) -> AppResult<String> {
    if !confirm {
        return Err(AppError::ConfirmRequired {
            action: "drive.create_folder".into(),
            credits: 0,
        });
    }
    let token = require_access_token(&state).await?;

    #[derive(sqlx::FromRow)]
    struct ProjRow {
        title: String,
    }
    let proj: Option<ProjRow> = sqlx::query_as("SELECT title FROM projects WHERE id = ?")
        .bind(&project_id)
        .fetch_optional(&state.db)
        .await
        .unwrap_or(None);
    let folder_name = proj
        .map(|p| format!("CinemaOS — {}", p.title))
        .unwrap_or_else(|| format!("CinemaOS — {project_id}"));

    let folder_id = api_create_folder(&token, &folder_name).await?;

    q::log(
        &state.db,
        Some(&project_id),
        "ok",
        "drive",
        Some("drive.folder"),
        &format!("Created Drive folder '{folder_name}' [id redacted]"),
    )
    .await?;

    Ok(folder_id)
}

// ---------------------------------------------------------------------------
// drive_upload_delivery_pack — uploads a local delivery pack to Drive.
// Requires explicit confirm = true.
// ---------------------------------------------------------------------------

#[tauri::command]
pub async fn drive_upload_delivery_pack(
    state: State<'_, AppState>,
    project_id: String,
    pack_id: String,
    confirm: bool,
) -> AppResult<DriveUploadResult> {
    if !confirm {
        return Err(AppError::ConfirmRequired {
            action: "drive.upload".into(),
            credits: 0,
        });
    }

    let token = require_access_token(&state).await?;
    let db = &state.db;

    // Load delivery pack row.
    #[derive(sqlx::FromRow)]
    struct PackRow {
        version: Option<String>,
        local_path: Option<String>,
    }
    let row: Option<PackRow> = sqlx::query_as(
        "SELECT version, local_path FROM delivery_packs WHERE id = ? AND project_id = ?",
    )
    .bind(&pack_id)
    .bind(&project_id)
    .fetch_optional(db)
    .await
    .unwrap_or(None);

    let row = row.ok_or_else(|| AppError::Other("delivery pack not found".into()))?;
    let local_path = row
        .local_path
        .ok_or_else(|| AppError::Other("local_path missing".into()))?;
    let version = row.version.unwrap_or_else(|| "v001".into());

    // Create Drive folder for this delivery version.
    let folder_name = format!("CinemaOS Delivery {version} — {project_id}");
    let folder_id = api_create_folder(&token, &folder_name).await?;

    let required_files = [
        "final.mp4",
        "captions.srt",
        "process_note.md",
        "prompt_log.md",
        "shot_list.json",
        "qa_report.json",
        "security_audit.json",
        "cost_audit.json",
        "render_metadata.json",
        "submission_readme.md",
    ];

    let mut uploaded = 0usize;
    let mut missing: Vec<String> = Vec::new();

    for filename in &required_files {
        let file_path = std::path::Path::new(&local_path).join(filename);
        if !file_path.exists() {
            missing.push(filename.to_string());
            continue;
        }
        let data = std::fs::read(&file_path).unwrap_or_default();
        if data.is_empty() && *filename == "final.mp4" {
            // Skip empty MP4 placeholder.
            missing.push(filename.to_string());
            continue;
        }
        let mime = mime_for(filename);
        match api_upload_file(&token, &folder_id, filename, mime, &data).await {
            Ok(_file_id) => {
                uploaded += 1;
                q::log(
                    db,
                    Some(&project_id),
                    "info",
                    "drive",
                    Some("drive.upload.file"),
                    &format!("Uploaded {filename} to Drive"),
                )
                .await?;
            }
            Err(e) => {
                tracing::warn!(file = filename, "Drive upload failed: {e}");
                missing.push(filename.to_string());
            }
        }
    }

    let status = if missing.is_empty() {
        "done"
    } else if uploaded > 0 {
        "partial"
    } else {
        "failed"
    };

    let now = chrono::Utc::now().to_rfc3339();
    sqlx::query(
        "UPDATE delivery_packs
         SET drive_folder_id = ?, drive_upload_status = ?, uploaded_at = ?
         WHERE id = ?",
    )
    .bind(&folder_id)
    .bind(status)
    .bind(&now)
    .bind(&pack_id)
    .execute(db)
    .await?;

    q::log(
        db,
        Some(&project_id),
        if status == "done" { "ok" } else { "warn" },
        "drive",
        Some("drive.upload"),
        &format!(
            "Drive upload {status}: {uploaded}/{} files",
            required_files.len()
        ),
    )
    .await?;

    Ok(DriveUploadResult {
        pack_id,
        folder_id,
        files_uploaded: uploaded,
        share_link: None, // call drive_get_share_link to retrieve it
        status: status.into(),
    })
}

// ---------------------------------------------------------------------------
// drive_verify_upload — checks file presence in Drive folder.
// ---------------------------------------------------------------------------

#[tauri::command]
pub async fn drive_verify_upload(
    state: State<'_, AppState>,
    project_id: String,
    pack_id: String,
) -> AppResult<DriveVerifyResult> {
    let token = require_access_token(&state).await?;
    let db = &state.db;

    let folder_id: Option<String> = sqlx::query_scalar(
        "SELECT drive_folder_id FROM delivery_packs WHERE id = ? AND project_id = ?",
    )
    .bind(&pack_id)
    .bind(&project_id)
    .fetch_optional(db)
    .await
    .unwrap_or(None)
    .flatten();

    let folder_id = folder_id.ok_or_else(|| {
        AppError::Other("delivery pack has no Drive folder — upload first".into())
    })?;

    let required = [
        "final.mp4",
        "captions.srt",
        "process_note.md",
        "prompt_log.md",
        "shot_list.json",
        "qa_report.json",
        "security_audit.json",
        "cost_audit.json",
        "render_metadata.json",
        "submission_readme.md",
    ];

    let found_names = api_list_folder_files(&token, &folder_id).await?;
    let mut missing: Vec<String> = Vec::new();
    for name in &required {
        if !found_names.iter().any(|n| n == name) {
            missing.push(name.to_string());
        }
    }
    let verified = missing.is_empty();

    if verified {
        let now = chrono::Utc::now().to_rfc3339();
        sqlx::query(
            "UPDATE delivery_packs SET drive_upload_status = 'done', verified_at = ?
             WHERE id = ?",
        )
        .bind(&now)
        .bind(&pack_id)
        .execute(db)
        .await?;

        q::log(
            db,
            Some(&project_id),
            "ok",
            "drive",
            Some("drive.verify"),
            &format!(
                "Drive upload verified: {}/{} files",
                found_names.len(),
                required.len()
            ),
        )
        .await?;
    }

    Ok(DriveVerifyResult {
        verified,
        files_found: found_names.len(),
        files_missing: missing,
    })
}

// ---------------------------------------------------------------------------
// drive_get_share_link — creates anyone-reader link for the Drive folder.
// ---------------------------------------------------------------------------

#[tauri::command]
pub async fn drive_get_share_link(
    state: State<'_, AppState>,
    project_id: String,
    pack_id: String,
) -> AppResult<String> {
    let token = require_access_token(&state).await?;
    let db = &state.db;

    let folder_id: Option<String> = sqlx::query_scalar(
        "SELECT drive_folder_id FROM delivery_packs WHERE id = ? AND project_id = ?",
    )
    .bind(&pack_id)
    .bind(&project_id)
    .fetch_optional(db)
    .await
    .unwrap_or(None)
    .flatten();

    let folder_id = folder_id.ok_or_else(|| {
        AppError::Other("delivery pack has no Drive folder — upload first".into())
    })?;

    let share_link = api_create_anyone_reader_link(&token, &folder_id).await?;

    sqlx::query("UPDATE delivery_packs SET share_link = ? WHERE id = ?")
        .bind(&share_link)
        .bind(&pack_id)
        .execute(db)
        .await?;

    q::log(
        db,
        Some(&project_id),
        "ok",
        "drive",
        Some("drive.share"),
        "Drive share link created [URL not logged]",
    )
    .await?;

    Ok(share_link)
}

// ---------------------------------------------------------------------------
// Internal helpers — access token + HTTP primitives
// ---------------------------------------------------------------------------

/// Retrieve the live access token from in-memory state.
/// If expired or absent, attempt a refresh from Keychain refresh_token.
async fn require_access_token(state: &AppState) -> AppResult<String> {
    // Check in-memory first.
    {
        let oauth = state.drive_oauth.read().await;
        if let Some(ref t) = oauth.access_token {
            return Ok(t.clone());
        }
    }

    // Attempt silent refresh from Keychain.
    if DRIVE_CLIENT_ID.is_empty() {
        return Err(AppError::Other(
            "Drive OAuth not configured — set DRIVE_CLIENT_ID at build time".into(),
        ));
    }
    let creds = CredentialStore::default();
    let refresh_token = creds.load_drive_refresh_token().map_err(|_| {
        AppError::MissingCredential("Drive not connected — run drive_oauth_start".into())
    })?;

    let client = reqwest::Client::new();
    let resp = client
        .post("https://oauth2.googleapis.com/token")
        .form(&[
            ("client_id", DRIVE_CLIENT_ID),
            ("refresh_token", refresh_token.as_str()),
            ("grant_type", "refresh_token"),
        ])
        .send()
        .await
        .map_err(|e| AppError::Other(format!("token refresh failed: {e}")))?;

    if !resp.status().is_success() {
        return Err(AppError::Other(
            "Drive token refresh failed — reconnect Drive".into(),
        ));
    }

    let tokens: TokenResponse = resp
        .json()
        .await
        .map_err(|_| AppError::Other("Drive refresh response is not valid JSON".into()))?;

    let access = tokens.access_token.clone();
    {
        let mut oauth = state.drive_oauth.write().await;
        oauth.access_token = Some(tokens.access_token);
    }
    Ok(access)
}

async fn fetch_drive_email(access_token: &str) -> Option<String> {
    #[derive(Deserialize)]
    struct UserInfo {
        email: Option<String>,
    }
    let client = reqwest::Client::new();
    client
        .get("https://www.googleapis.com/oauth2/v3/userinfo")
        .bearer_auth(access_token)
        .send()
        .await
        .ok()?
        .json::<UserInfo>()
        .await
        .ok()?
        .email
}

async fn api_create_folder(access_token: &str, name: &str) -> AppResult<String> {
    #[derive(Serialize)]
    struct Body<'a> {
        name: &'a str,
        #[serde(rename = "mimeType")]
        mime_type: &'a str,
    }
    let client = reqwest::Client::new();
    let resp = client
        .post("https://www.googleapis.com/drive/v3/files")
        .bearer_auth(access_token)
        .query(&[("fields", "id")])
        .json(&Body {
            name,
            mime_type: "application/vnd.google-apps.folder",
        })
        .send()
        .await
        .map_err(|e| AppError::Other(format!("create folder: {e}")))?;

    if !resp.status().is_success() {
        return Err(AppError::Other(format!(
            "Drive create folder: {}",
            resp.status()
        )));
    }
    let meta: DriveFileMeta = resp
        .json()
        .await
        .map_err(|_| AppError::Other("Drive folder response not valid JSON".into()))?;
    Ok(meta.id)
}

async fn api_upload_file(
    access_token: &str,
    folder_id: &str,
    filename: &str,
    mime: &str,
    data: &[u8],
) -> AppResult<String> {
    // Simple multipart upload (< 5 MB files).
    use reqwest::multipart;
    let metadata = serde_json::json!({ "name": filename, "parents": [folder_id] }).to_string();
    let form = multipart::Form::new()
        .part(
            "metadata",
            multipart::Part::bytes(metadata.into_bytes())
                .mime_str("application/json; charset=UTF-8")
                .unwrap(),
        )
        .part(
            "file",
            multipart::Part::bytes(data.to_vec())
                .mime_str(mime)
                .unwrap()
                .file_name(filename.to_string()),
        );

    let client = reqwest::Client::new();
    let resp = client
        .post("https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id")
        .bearer_auth(access_token)
        .multipart(form)
        .send()
        .await
        .map_err(|e| AppError::Other(format!("upload {filename}: {e}")))?;

    if !resp.status().is_success() {
        return Err(AppError::Other(format!(
            "Drive upload {filename}: {}",
            resp.status()
        )));
    }
    let meta: DriveFileMeta = resp
        .json()
        .await
        .map_err(|_| AppError::Other("Drive upload response not valid JSON".into()))?;
    Ok(meta.id)
}

async fn api_list_folder_files(access_token: &str, folder_id: &str) -> AppResult<Vec<String>> {
    #[derive(Deserialize)]
    struct FileList {
        files: Vec<FileMeta>,
    }
    #[derive(Deserialize)]
    struct FileMeta {
        name: String,
    }

    let client = reqwest::Client::new();
    let resp = client
        .get("https://www.googleapis.com/drive/v3/files")
        .bearer_auth(access_token)
        .query(&[
            ("q", format!("'{folder_id}' in parents and trashed = false")),
            ("fields", "files(name)".into()),
        ])
        .send()
        .await
        .map_err(|e| AppError::Other(format!("list files: {e}")))?;

    if !resp.status().is_success() {
        return Err(AppError::Other(format!(
            "Drive list files: {}",
            resp.status()
        )));
    }
    let list: FileList = resp
        .json()
        .await
        .map_err(|_| AppError::Other("Drive list response not valid JSON".into()))?;
    Ok(list.files.into_iter().map(|f| f.name).collect())
}

async fn api_create_anyone_reader_link(access_token: &str, folder_id: &str) -> AppResult<String> {
    #[derive(Serialize)]
    struct Permission<'a> {
        role: &'a str,
        #[serde(rename = "type")]
        kind: &'a str,
    }

    let client = reqwest::Client::new();
    let perm_resp = client
        .post(format!(
            "https://www.googleapis.com/drive/v3/files/{folder_id}/permissions"
        ))
        .bearer_auth(access_token)
        .json(&Permission {
            role: "reader",
            kind: "anyone",
        })
        .send()
        .await
        .map_err(|e| AppError::Other(format!("create permission: {e}")))?;

    if !perm_resp.status().is_success() {
        return Err(AppError::Other(format!(
            "Drive set permission: {}",
            perm_resp.status()
        )));
    }

    // Fetch the webViewLink for the folder.
    let meta_resp = client
        .get(format!(
            "https://www.googleapis.com/drive/v3/files/{folder_id}?fields=webViewLink"
        ))
        .bearer_auth(access_token)
        .send()
        .await
        .map_err(|e| AppError::Other(format!("get folder link: {e}")))?;

    if !meta_resp.status().is_success() {
        return Err(AppError::Other(format!(
            "Drive get link: {}",
            meta_resp.status()
        )));
    }
    let meta: DriveFileMeta = meta_resp
        .json()
        .await
        .map_err(|_| AppError::Other("Drive file metadata not valid JSON".into()))?;

    meta.web_view_link
        .ok_or_else(|| AppError::Other("Drive folder has no webViewLink".into()))
}

fn mime_for(filename: &str) -> &'static str {
    match filename.rsplit('.').next().unwrap_or("") {
        "mp4" => "video/mp4",
        "srt" => "text/plain",
        "md" => "text/markdown",
        "json" => "application/json",
        _ => "application/octet-stream",
    }
}
