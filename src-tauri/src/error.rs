// CinemaOS Native — application error type.
// One error enum crosses the command boundary; it serializes to a tagged
// JSON object the frontend maps to toasts, retry buttons, and fallback prompts.

use serde::Serialize;

#[derive(Debug, thiserror::Error)]
pub enum AppError {
    #[error("database error: {0}")]
    Db(#[from] sqlx::Error),

    #[error("filesystem error: {0}")]
    Io(#[from] std::io::Error),

    #[error("http error: {0}")]
    Http(#[from] reqwest::Error),

    #[error("ffmpeg failed (code {code}): {stderr}")]
    #[allow(dead_code)] // planned: returned by render pipeline when ffmpeg exits non-zero
    Ffmpeg { code: i32, stderr: String },

    /// A Google route exists but the account cannot use it right now.
    /// The frontend turns this into the manual-import fallback flow.
    #[error("google route unavailable: {route} — {reason}")]
    RouteUnavailable { route: String, reason: String },

    /// Caller tried to spend credits without confirm=true.
    #[error("confirmation required: {action} (~{credits} credits)")]
    ConfirmRequired { action: String, credits: u32 },

    #[error("missing credential: {0}")]
    MissingCredential(String),

    #[error("not found: {0}")]
    NotFound(String),

    #[error("invalid input: {0}")]
    Invalid(String),

    #[error("Gemini returned invalid structured JSON for {action}")]
    InvalidStructured { action: String },

    #[error("{0}")]
    Other(String),
}

/// Wire shape consumed by the TS client (`src/commands/types.ts`).
#[derive(Serialize)]
pub struct ErrorPayload {
    pub kind: String,
    pub message: String,
    /// True when the UI should offer "retry".
    pub retryable: bool,
    /// True when the UI should offer "switch to manual import".
    pub fallback: bool,
}

impl Serialize for AppError {
    fn serialize<S: serde::Serializer>(&self, s: S) -> Result<S::Ok, S::Error> {
        let (kind, retryable, fallback) = match self {
            AppError::Db(_) => ("db", false, false),
            AppError::Io(_) => ("io", true, false),
            AppError::Http(_) => ("http", true, true),
            AppError::Ffmpeg { .. } => ("ffmpeg", true, false),
            AppError::RouteUnavailable { .. } => ("route_unavailable", false, true),
            AppError::ConfirmRequired { .. } => ("confirm_required", false, false),
            AppError::MissingCredential(_) => ("missing_credential", false, false),
            AppError::NotFound(_) => ("not_found", false, false),
            AppError::Invalid(_) => ("invalid", false, false),
            AppError::InvalidStructured { .. } => ("invalid_structured", true, true),
            AppError::Other(_) => ("other", true, false),
        };
        ErrorPayload {
            kind: kind.into(),
            message: self.to_string(),
            retryable,
            fallback,
        }
        .serialize(s)
    }
}

pub type AppResult<T> = Result<T, AppError>;
