// chat — the central operating layer. Slash commands and natural language both
// resolve to the SAME typed action ids that UI buttons call, so state stays
// consistent regardless of entry point.

pub mod registry;

use serde::{Deserialize, Serialize};

/// Command groups shown in the chat command menu + palette.
#[derive(Debug, Clone, Copy, Serialize, Deserialize)]
pub enum Group {
    Story,
    Shot,
    Prompt,
    Generation,
    Timeline,
    Caption,
    Audio,
    Render,
    Qa,
    Delivery,
    System,
}

/// A resolved command ready to preview/execute.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ResolvedCommand {
    pub slash: String,  // "/queue-veo"
    pub action: String, // "videos.generate" — the routed action id
    pub group: String,
    pub args: serde_json::Value,
    pub expensive: bool, // requires confirm gate
    pub credits_estimate: u32,
    pub inputs: String,
    pub output: String,
    pub target_module: String, // module to navigate to after run
}

/// Outcome of executing a resolved command — fed back into the chat + logs.
#[derive(Debug, Clone, Serialize)]
pub struct ExecResult {
    pub ok: bool,
    pub message: String,
    pub retryable: bool,
    pub fallback: bool, // offer manual import
    /// Inverse op id for undo/rollback, when the action is reversible.
    pub undo: Option<String>,
}
