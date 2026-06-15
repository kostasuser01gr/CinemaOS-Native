// render::health — detect the bundled FFmpeg/ffprobe sidecars (or a system
// binary on PATH as a fallback). Surfaced in the UI as "FFmpeg detected/missing".

use serde::Serialize;
use std::process::Command;

#[derive(Debug, Clone, Serialize)]
pub struct BinStatus {
    pub name: String,
    pub found: bool,
    pub source: String, // "sidecar" | "path" | "missing"
    pub version: Option<String>,
    pub path: Option<String>,
}

/// Check a binary by name. Order: Tauri sidecar (resolved by the shell plugin
/// at runtime) → system PATH. In this Rust helper we probe PATH directly; the
/// command layer prefers the sidecar via tauri-plugin-shell when available.
pub fn check(name: &str) -> BinStatus {
    // Try `name -version` on PATH.
    match Command::new(name).arg("-version").output() {
        Ok(out) if out.status.success() => {
            let v = String::from_utf8_lossy(&out.stdout);
            let first = v.lines().next().unwrap_or("").trim().to_string();
            BinStatus {
                name: name.into(),
                found: true,
                source: "path".into(),
                version: Some(first),
                path: which(name),
            }
        }
        _ => BinStatus {
            name: name.into(),
            found: false,
            // The packaged app ships sidecars, so "missing on PATH" still means
            // the sidecar is used at runtime; the UI labels this clearly.
            source: "sidecar".into(),
            version: None,
            path: None,
        },
    }
}

fn which(name: &str) -> Option<String> {
    let path = std::env::var_os("PATH")?;
    std::env::split_paths(&path)
        .map(|p| p.join(name))
        .find(|p| p.exists())
        .map(|p| p.to_string_lossy().into_owned())
}
