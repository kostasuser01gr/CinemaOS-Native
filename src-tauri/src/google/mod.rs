// google — the only external network surface. All Gemini-compatible routes use
// the single user-supplied API key; Google Drive uses separate built-in OAuth.
//
// Base URL constants are reserved infrastructure; Drive OAuth wiring is planned.
#![allow(dead_code)]

pub mod drive;
pub mod gemini;
pub mod router;

/// Base endpoints. Image + video models are exposed through the same Gemini
/// API host with the same API-key auth; Drive is a different host with OAuth.
pub const GEMINI_BASE: &str = "https://generativelanguage.googleapis.com/v1beta";
pub const DRIVE_BASE: &str = "https://www.googleapis.com/drive/v3";
pub const DRIVE_UPLOAD: &str = "https://www.googleapis.com/upload/drive/v3/files";
pub const OAUTH_AUTH: &str = "https://accounts.google.com/o/oauth2/v2/auth";
pub const OAUTH_TOKEN: &str = "https://oauth2.googleapis.com/token";
