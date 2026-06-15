// google::drive — built-in Google Drive OAuth (PKCE) + resumable upload.
// Completely separate from the Gemini API key: Drive needs the `drive.file`
// scope, granted interactively, with tokens stored in the OS keychain.
//
// PLANNED: native backend required — flow + endpoints are final; wire the
// reqwest token exchange and resumable upload in Phase 5.
#![allow(dead_code)]

use crate::error::{AppError, AppResult};
use serde::{Deserialize, Serialize};

pub const SCOPE: &str = "https://www.googleapis.com/auth/drive.file";
pub const REDIRECT: &str = "cinemaos://oauth"; // registered deep link

#[derive(Debug, Serialize)]
pub struct OAuthBegin {
    /// URL to open in the system browser.
    pub auth_url: String,
    /// PKCE verifier kept in memory until the deep-link callback returns.
    pub verifier: String,
    pub state: String,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct DriveTokens {
    pub access_token: String,
    pub refresh_token: Option<String>, // stored in keychain
    pub expires_in: i64,
}

#[derive(Debug, Serialize)]
pub struct UploadResult {
    pub file_id: String,
    pub web_link: String,
}

/// Step 1 — build the consent URL with PKCE (S256). Caller opens it; Google
/// redirects to REDIRECT with `code`, captured by the deep-link plugin.
pub fn begin(client_id: &str) -> AppResult<OAuthBegin> {
    // PLANNED: generate code_verifier + S256 challenge + random state.
    let _ = client_id;
    Err(AppError::Other(
        "PLANNED: drive.begin (PKCE challenge)".into(),
    ))
}

/// Step 2 — exchange the authorization code for tokens.
/// `POST oauth2.googleapis.com/token`
pub async fn complete(_code: &str, _verifier: &str, _client_id: &str) -> AppResult<DriveTokens> {
    Err(AppError::Other(
        "PLANNED: drive.complete (token exchange)".into(),
    ))
}

/// Ensure a Drive folder path exists (creates the structure if missing),
/// returning the leaf folder id.
pub async fn ensure_folder(_access: &str, _path: &str) -> AppResult<String> {
    Err(AppError::Other("PLANNED: drive.ensure_folder".into()))
}

/// Resumable upload of one file into a folder; returns id + shareable link.
/// `POST /upload/drive/v3/files?uploadType=resumable`
pub async fn upload_file(
    _access: &str,
    _folder_id: &str,
    _abs_path: &str,
) -> AppResult<UploadResult> {
    Err(AppError::Other(
        "PLANNED: drive.upload_file (resumable)".into(),
    ))
}

/// Set sharing to "anyone with link can view" and return the link.
pub async fn set_anyone_link(_access: &str, _file_id: &str) -> AppResult<String> {
    Err(AppError::Other("PLANNED: drive.set_anyone_link".into()))
}
