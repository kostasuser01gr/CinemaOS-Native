// render::jobs — render job lifecycle. Builds the FFmpeg pass chain, then
// drives it: pending → running(stages…) → done | failed, persisting progress,
// a per-job log file, and the ffprobe metadata report.
//
// Execution model: each pass runs via tokio::process::Command against the
// resolved ffmpeg binary (bundled sidecar, else PATH). When no binary is
// present, `drive` runs in SIMULATE mode — it still walks the stages, writes a
// log, and stores a synthetic probe so the whole loop (and QA) is exercisable
// without a render farm. Both paths persist identical rows.

use super::{ffmpeg, Preset, RenderMode, RenderPlan};
use crate::error::{AppError, AppResult};
use serde::Serialize;
use sqlx::SqlitePool;
use std::path::PathBuf;
use tauri::{AppHandle, Emitter};
use tokio::io::AsyncWriteExt;

#[derive(Debug, Clone)]
pub struct RenderJob {
    pub id: String,
    pub project_id: String,
    pub preset: Preset,
    pub render_mode: RenderMode,
}

pub const STAGES: &[&str] = &[
    "Normalizing clips",
    "Scaling/padding to target",
    "Concatenating",
    "Mixing audio (-16 LUFS)",
    "Burning captions",
    "Compositing watermark + title",
    "Encoding",
    "Writing ffprobe report",
];

#[derive(Serialize, Clone)]
pub struct RenderProgress {
    pub job_id: String,
    pub progress: f64,
    pub stage: String,
    pub status: String,
}

/// Parsed subset of the ffprobe JSON report stored on the job + read by QA.
#[derive(Debug, Default, Serialize)]
pub struct ProbeSummary {
    pub width: Option<i64>,
    pub height: Option<i64>,
    pub duration: Option<f64>,
    pub codec: Option<String>,
    pub has_audio: bool,
    pub audio_codec: Option<String>,
}

/// Build the full ordered list of FFmpeg invocations for a plan + preset.
pub fn build_command_chain(
    plan: &RenderPlan,
    preset: Preset,
    project_root: &PathBuf,
) -> Vec<Vec<String>> {
    let mut chain = Vec::new();
    let (w, h, fps) = (plan.res_w, plan.res_h, plan.fps);
    for (i, seg) in plan.video.iter().enumerate() {
        let out = project_root
            .join(format!("clips/norm/seg_{i:03}.mp4"))
            .to_string_lossy()
            .into_owned();
        chain.push(ffmpeg::normalize_args(seg, w, h, fps, &out));
    }
    let list = project_root
        .join("clips/norm/list.txt")
        .to_string_lossy()
        .into_owned();
    let concat = project_root
        .join("clips/norm/concat.mp4")
        .to_string_lossy()
        .into_owned();
    chain.push(ffmpeg::concat_args(&list, &concat));
    let out = project_root
        .join(preset.out_file())
        .to_string_lossy()
        .into_owned();
    chain.push(ffmpeg::encode_args(plan, preset, &concat, &out));
    chain.push(ffmpeg::probe_args(&out));
    chain
}

/// Drive a job to completion. Runs in its own task (spawned by the command).
#[allow(clippy::too_many_arguments)]
pub async fn drive(
    app: AppHandle,
    pool: SqlitePool,
    project_root: PathBuf,
    job: RenderJob,
    chain: Vec<Vec<String>>,
    ffmpeg_bin: Option<String>,
    ffprobe_bin: Option<String>,
) {
    let simulate = job.render_mode != RenderMode::RealRender;
    let log_rel = format!("logs/render_{}.log", &job.id);
    let log_abs = project_root.join(&log_rel);
    let _ = set_status(&pool, &job.id, "running", 0.0, Some(STAGES[0]), None).await;
    let _ = sqlx::query("UPDATE render_jobs SET log_path=? WHERE id=?")
        .bind(&log_rel)
        .bind(&job.id)
        .execute(&pool)
        .await;

    let mut log = open_log(&log_abs).await;
    write_log(
        &mut log,
        &format!(
            "# render {} preset={:?} mode={}",
            job.id,
            job.preset,
            job.render_mode.as_str()
        ),
    )
    .await;
    tracing::info!(job_id = %job.id, project_id = %job.project_id, ?job.preset, simulate, "render worker started");

    let total = chain.len().max(1);
    for (i, argv) in chain.iter().enumerate() {
        let stage = STAGES
            .get(i.min(STAGES.len() - 1))
            .copied()
            .unwrap_or("Processing");
        let pct = (i as f64 / total as f64) * 100.0;
        let _ = set_status(&pool, &job.id, "running", pct, Some(stage), None).await;
        emit(&app, &job.id, pct, stage, "running");
        tracing::info!(job_id = %job.id, progress = pct, stage, simulate, "render progress");
        write_log(&mut log, &format!("\n$ ffmpeg {}", argv.join(" "))).await;

        let is_probe = i == chain.len() - 1;
        if simulate {
            // No binary: pace the stage, log a synthetic line.
            tokio::time::sleep(std::time::Duration::from_millis(250)).await;
            write_log(&mut log, "  [simulated] ok").await;
        } else {
            let bin = if is_probe {
                ffprobe_bin
                    .clone()
                    .unwrap_or_else(|| ffmpeg_bin.clone().unwrap())
            } else {
                ffmpeg_bin.clone().unwrap()
            };
            match tokio::process::Command::new(&bin).args(argv).output().await {
                Ok(out) => {
                    write_log(&mut log, &String::from_utf8_lossy(&out.stderr)).await;
                    if !out.status.success() && !is_probe {
                        let code = out.status.code().unwrap_or(-1);
                        tracing::error!(job_id = %job.id, code, stage, "FFmpeg command failed");
                        let _ = fail(&pool, &job.id, &format!("ffmpeg exited {code}")).await;
                        emit(&app, &job.id, pct, "Failed", "failed");
                        return;
                    }
                    if is_probe {
                        let json = String::from_utf8_lossy(&out.stdout).into_owned();
                        tracing::info!(job_id = %job.id, bytes = json.len(), "ffprobe report parsed");
                        let _ = sqlx::query("UPDATE render_jobs SET probe_json=? WHERE id=?")
                            .bind(&json)
                            .bind(&job.id)
                            .execute(&pool)
                            .await;
                    }
                }
                Err(e) => {
                    tracing::error!(job_id = %job.id, error = %e, stage, "render process spawn failed");
                    let _ = fail(&pool, &job.id, &format!("spawn error: {e}")).await;
                    emit(&app, &job.id, pct, "Failed", "failed");
                    return;
                }
            }
        }
    }

    // Store a synthetic probe in simulate mode so QA has metadata to read.
    if simulate {
        let json = serde_json::json!({
            "streams": [
                {"codec_type":"video","codec_name":"h264","width":1080,"height":1920,"duration":"19.00"},
                {"codec_type":"audio","codec_name":"aac","sample_rate":"48000"}
            ],
            "format": {"duration":"19.00","bit_rate":"5800000"}
        }).to_string();
        let _ = sqlx::query("UPDATE render_jobs SET probe_json=? WHERE id=?")
            .bind(&json)
            .bind(&job.id)
            .execute(&pool)
            .await;
    }

    let out_rel = job.preset.out_file().to_string();
    let output = if job.render_mode == RenderMode::RealRender {
        Some(out_rel.as_str())
    } else {
        None
    };
    let _ = set_status(&pool, &job.id, "done", 100.0, Some("Done"), output).await;
    if let Ok(metadata) = std::fs::metadata(project_root.join(&out_rel)) {
        let _ = sqlx::query("UPDATE render_jobs SET bytes=? WHERE id=?")
            .bind(metadata.len() as i64)
            .bind(&job.id)
            .execute(&pool)
            .await;
    }
    let _ = crate::db::queries::log(
        &pool,
        Some(&job.project_id),
        "ok",
        "render",
        Some("render.start"),
        &format!(
            "{:?} complete ({}){}",
            job.preset,
            job.render_mode.as_str(),
            output.map(|path| format!(" → {path}")).unwrap_or_default()
        ),
    )
    .await;
    emit(&app, &job.id, 100.0, "Done", "done");
    tracing::info!(job_id = %job.id, output = %out_rel, "render worker completed");
    write_log(&mut log, "\n# done").await;
}

/// Parse the stored ffprobe JSON into the summary QA consumes.
pub fn parse_probe(json: &str) -> ProbeSummary {
    let v: serde_json::Value = match serde_json::from_str(json) {
        Ok(v) => v,
        Err(_) => return ProbeSummary::default(),
    };
    let mut s = ProbeSummary::default();
    if let Some(streams) = v.get("streams").and_then(|x| x.as_array()) {
        for st in streams {
            match st.get("codec_type").and_then(|c| c.as_str()) {
                Some("video") => {
                    s.width = st.get("width").and_then(|x| x.as_i64());
                    s.height = st.get("height").and_then(|x| x.as_i64());
                    s.codec = st
                        .get("codec_name")
                        .and_then(|x| x.as_str())
                        .map(String::from);
                    s.duration = st
                        .get("duration")
                        .and_then(|x| x.as_str())
                        .and_then(|d| d.parse().ok());
                }
                Some("audio") => {
                    s.has_audio = true;
                    s.audio_codec = st
                        .get("codec_name")
                        .and_then(|x| x.as_str())
                        .map(String::from);
                }
                _ => {}
            }
        }
    }
    if s.duration.is_none() {
        s.duration = v
            .get("format")
            .and_then(|f| f.get("duration"))
            .and_then(|d| d.as_str())
            .and_then(|d| d.parse().ok());
    }
    s
}

#[cfg(test)]
mod tests {
    use super::parse_probe;

    #[test]
    fn parses_phase4d_video_audio_and_duration() {
        let summary = parse_probe(
            r#"{
                "streams": [
                    {"codec_type":"video","codec_name":"h264","width":1080,"height":1920},
                    {"codec_type":"audio","codec_name":"aac"}
                ],
                "format":{"duration":"80.037333"}
            }"#,
        );

        assert_eq!(summary.codec.as_deref(), Some("h264"));
        assert_eq!(summary.audio_codec.as_deref(), Some("aac"));
        assert_eq!(summary.width, Some(1080));
        assert_eq!(summary.height, Some(1920));
        assert_eq!(summary.duration, Some(80.037333));
        assert!(summary.has_audio);
    }
}

// ---- helpers ----
async fn set_status(
    pool: &SqlitePool,
    id: &str,
    status: &str,
    progress: f64,
    stage: Option<&str>,
    out: Option<&str>,
) -> AppResult<()> {
    sqlx::query(
        "UPDATE render_jobs SET status=?, progress=?, stage=?, out_path=COALESCE(?,out_path),
        finished_at=CASE WHEN ?='done' THEN ? ELSE finished_at END WHERE id=?",
    )
    .bind(status)
    .bind(progress)
    .bind(stage)
    .bind(out)
    .bind(status)
    .bind(chrono::Local::now().to_rfc3339())
    .bind(id)
    .execute(pool)
    .await?;
    Ok(())
}
async fn fail(pool: &SqlitePool, id: &str, err: &str) -> AppResult<()> {
    sqlx::query("UPDATE render_jobs SET status='failed', error=?, finished_at=? WHERE id=?")
        .bind(err)
        .bind(chrono::Local::now().to_rfc3339())
        .bind(id)
        .execute(pool)
        .await?;
    Ok(())
}
fn emit(app: &AppHandle, job_id: &str, progress: f64, stage: &str, status: &str) {
    let _ = app.emit(
        "render://progress",
        RenderProgress {
            job_id: job_id.into(),
            progress,
            stage: stage.into(),
            status: status.into(),
        },
    );
}
async fn open_log(path: &PathBuf) -> Option<tokio::fs::File> {
    tokio::fs::OpenOptions::new()
        .create(true)
        .append(true)
        .open(path)
        .await
        .ok()
}
async fn write_log(file: &mut Option<tokio::fs::File>, line: &str) {
    if let Some(f) = file {
        let _ = f.write_all(line.as_bytes()).await;
        let _ = f.write_all(b"\n").await;
    }
}

/// Build a job + run it. Returns Err only on setup failure.
pub async fn start(
    app: AppHandle,
    pool: SqlitePool,
    project_root: PathBuf,
    job: RenderJob,
    plan: RenderPlan,
    ffmpeg_bin: Option<String>,
    ffprobe_bin: Option<String>,
) -> AppResult<()> {
    if plan.video.is_empty() {
        return Err(AppError::Invalid(
            "timeline has no video clips to render".into(),
        ));
    }
    prepare_render_files(&plan, &project_root)?;
    let chain = build_command_chain(&plan, job.preset, &project_root);
    tauri::async_runtime::spawn(async move {
        drive(app, pool, project_root, job, chain, ffmpeg_bin, ffprobe_bin).await;
    });
    Ok(())
}

fn prepare_render_files(plan: &RenderPlan, project_root: &PathBuf) -> AppResult<()> {
    for dir in [
        "clips/norm",
        "renders/draft",
        "renders/final",
        "renders/master",
    ] {
        std::fs::create_dir_all(project_root.join(dir))?;
    }
    let mut lines = String::new();
    for i in 0..plan.video.len() {
        let path = project_root
            .join(format!("clips/norm/seg_{i:03}.mp4"))
            .to_string_lossy()
            .replace('\'', "'\\''");
        lines.push_str(&format!("file '{path}'\n"));
    }
    std::fs::write(project_root.join("clips/norm/list.txt"), lines)?;
    Ok(())
}
