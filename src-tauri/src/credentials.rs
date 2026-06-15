// credentials.rs — macOS Keychain wrapper for CinemaOS secrets.
//
// SECURITY: raw tokens (Gemini API key, Drive refresh token) are stored
// ONLY here, in the OS Keychain.  They are never written to SQLite, never
// logged, and never sent to the frontend.
//
// Accounts:
//   "gemini-api-key"       — Gemini/Vertex AI key (starts with AIza…)
//   "drive-refresh-token"  — Google Drive OAuth refresh token (starts with 1//…)

use crate::error::{AppError, AppResult};
use security_framework::passwords::{
    delete_generic_password, get_generic_password, set_generic_password,
};

const SERVICE: &str = "com.cinemaos.native";
const ACCOUNT_GEMINI: &str = "gemini-api-key";
const ACCOUNT_DRIVE: &str = "drive-refresh-token";

#[derive(Default)]
pub struct CredentialStore;

impl CredentialStore {
    // ---- Gemini ----

    pub fn save_gemini_key(&self, key: &str) -> AppResult<()> {
        if key.trim().is_empty() {
            return Err(AppError::Invalid("empty Gemini key".into()));
        }
        set_generic_password(SERVICE, ACCOUNT_GEMINI, key.trim().as_bytes())
            .map_err(|_| AppError::Other("macOS Keychain rejected the Gemini credential".into()))
    }

    pub fn load_gemini_key(&self) -> AppResult<String> {
        let bytes = get_generic_password(SERVICE, ACCOUNT_GEMINI)
            .map_err(|_| AppError::MissingCredential("Gemini key is not saved".into()))?;
        let key = String::from_utf8(bytes)
            .map_err(|_| AppError::Other("Gemini credential is not valid UTF-8".into()))?;
        if key.is_empty() {
            Err(AppError::MissingCredential(
                "Gemini key is not saved".into(),
            ))
        } else {
            Ok(key)
        }
    }

    pub fn delete_gemini_key(&self) -> AppResult<()> {
        match delete_generic_password(SERVICE, ACCOUNT_GEMINI) {
            Ok(()) => Ok(()),
            Err(_) if !self.exists() => Ok(()),
            Err(_) => Err(AppError::Other(
                "could not delete Gemini key from macOS Keychain".into(),
            )),
        }
    }

    pub fn exists(&self) -> bool {
        get_generic_password(SERVICE, ACCOUNT_GEMINI).is_ok()
    }

    // ---- Drive refresh token ----

    /// Store the Drive OAuth refresh token in Keychain.
    /// NEVER call this with an access_token — only the long-lived refresh_token.
    pub fn save_drive_refresh_token(&self, token: &str) -> AppResult<()> {
        if token.trim().is_empty() {
            return Err(AppError::Invalid("empty Drive refresh token".into()));
        }
        set_generic_password(SERVICE, ACCOUNT_DRIVE, token.trim().as_bytes())
            .map_err(|_| AppError::Other("macOS Keychain rejected the Drive credential".into()))
    }

    pub fn load_drive_refresh_token(&self) -> AppResult<String> {
        let bytes = get_generic_password(SERVICE, ACCOUNT_DRIVE)
            .map_err(|_| AppError::MissingCredential("Drive refresh token not saved".into()))?;
        String::from_utf8(bytes)
            .map_err(|_| AppError::Other("Drive credential is not valid UTF-8".into()))
    }

    pub fn delete_drive_refresh_token(&self) -> AppResult<()> {
        match delete_generic_password(SERVICE, ACCOUNT_DRIVE) {
            Ok(()) => Ok(()),
            Err(_) if !self.drive_token_exists() => Ok(()),
            Err(_) => Err(AppError::Other(
                "could not delete Drive token from macOS Keychain".into(),
            )),
        }
    }

    pub fn drive_token_exists(&self) -> bool {
        get_generic_password(SERVICE, ACCOUNT_DRIVE).is_ok()
    }
}
