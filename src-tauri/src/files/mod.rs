// files — local project-folder storage. The DB stores relative paths; this
// module owns the on-disk layout and all reads/writes under ~/CinemaOS.
//
//   projects/<id>/
//     project.json   references/   clips/   clips/norm/
//     audio/{vo,music,sfx}   captions/   overlays/
//
// Several helpers (resolve, write_version_snapshot, dir_size) are reserved
// for the export/backup and storage-budget features.
#![allow(dead_code)]
//     renders/{draft,final,master}   logs/   versions/

use crate::error::AppResult;
use std::path::{Path, PathBuf};

pub const SUBDIRS: &[&str] = &[
    "references",
    "media/seed",
    "clips",
    "clips/norm",
    "audio/vo",
    "audio/music",
    "audio/sfx",
    "captions",
    "overlays",
    "renders/draft",
    "renders/final",
    "renders/master",
    "logs",
    "versions",
];

/// Create the full folder tree for a new project. Idempotent.
pub fn scaffold_project(root: &Path) -> AppResult<()> {
    for sub in SUBDIRS {
        std::fs::create_dir_all(root.join(sub))?;
    }
    Ok(())
}

/// Copy an externally-generated asset (manual fallback or a downloaded Google
/// result) into the project's `clips/` (video) or `references/` (image) dir.
/// Returns the path relative to the project folder for storage in `assets.rel_path`.
pub fn import_asset(project_root: &Path, src: &Path, kind: &str) -> AppResult<String> {
    let dir = match kind {
        "image" => "references",
        "voice" => "audio/vo",
        "music" => "audio/music",
        "sfx" => "audio/sfx",
        _ => "clips",
    };
    let filename = src
        .file_name()
        .ok_or_else(|| crate::error::AppError::Invalid("source has no filename".into()))?;
    let dest = project_root.join(dir).join(filename);
    std::fs::copy(src, &dest)?;
    Ok(format!("{}/{}", dir, filename.to_string_lossy()))
}

/// Resolve a stored relative path to an absolute path for FFmpeg / probing.
pub fn resolve(project_root: &Path, rel: &str) -> PathBuf {
    project_root.join(rel)
}

/// Write the portable `project.json` manifest used for export/backup.
pub fn write_manifest(project_root: &Path, json: &str) -> AppResult<()> {
    std::fs::write(project_root.join("project.json"), json)?;
    Ok(())
}

/// Snapshot the current project state into versions/<label>.json.
pub fn write_version_snapshot(project_root: &Path, label: &str, json: &str) -> AppResult<String> {
    let rel = format!("versions/{label}.json");
    std::fs::write(project_root.join(&rel), json)?;
    Ok(rel)
}

/// Total bytes used by a project folder (for the "local disk" honest limit).
pub fn dir_size(path: &Path) -> u64 {
    let mut total = 0;
    if let Ok(entries) = std::fs::read_dir(path) {
        for e in entries.flatten() {
            let p = e.path();
            total += if p.is_dir() {
                dir_size(&p)
            } else {
                e.metadata().map(|m| m.len()).unwrap_or(0)
            };
        }
    }
    total
}
