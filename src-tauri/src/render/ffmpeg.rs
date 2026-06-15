// render::ffmpeg — pure functions that turn a RenderPlan into concrete FFmpeg
// argument vectors. No I/O here, so the builder is unit-testable and the UI can
// preview the exact command (Render Engine "FFmpeg Command Strategy" panel).
//
// caption_force_style and audio_filtergraph are reserved for the render pipeline.
#![allow(dead_code)]

use super::{CaptionStyle, Preset, RenderPlan, VideoSeg};

/// Pass 1 — normalize + reframe a single clip to target WxH @ fps.
/// `scale=…increase, crop=WxH` = fill (no letterbox); swap to a pad filter for "fit".
pub fn normalize_args(seg: &VideoSeg, w: u32, h: u32, fps: u32, out: &str) -> Vec<String> {
    let vf = format!(
        "scale={w}:{h}:force_original_aspect_ratio=increase,crop={w}:{h},fps={fps},setsar=1"
    );
    let mut a = vec!["-y".into(), "-i".into(), seg.abs_path.clone()];
    if seg.trim_in > 0.0 {
        a.push("-ss".into());
        a.push(fmt(seg.trim_in));
    }
    let len = (seg.trim_out - seg.trim_in).max(0.1);
    a.extend([
        "-t".into(),
        fmt(len),
        "-vf".into(),
        vf,
        "-map".into(),
        "0:v:0".into(),
        "-map".into(),
        "0:a?".into(),
        "-c:v".into(),
        "libx264".into(),
        "-preset".into(),
        "veryfast".into(),
        "-c:a".into(),
        "aac".into(),
        "-b:a".into(),
        "128k".into(),
        out.into(),
    ]);
    a
}

/// Pass 2 — concat the normalized intermediates listed in `list.txt`.
pub fn concat_args(list_file: &str, out: &str) -> Vec<String> {
    vec![
        "-y".into(),
        "-f".into(),
        "concat".into(),
        "-safe".into(),
        "0".into(),
        "-i".into(),
        list_file.into(),
        "-c".into(),
        "copy".into(),
        out.into(),
    ]
}

/// libass force_style string from the active caption preset.
pub fn caption_force_style(s: &CaptionStyle) -> String {
    let border_style = if s.boxed { 3 } else { 1 };
    format!(
        "Fontsize={},Outline={},BorderStyle={},Alignment={},MarginV={}",
        s.fontsize, s.outline, border_style, s.alignment, s.margin_v
    )
}

/// Audio graph — mix VO/music/SFX, duck music under VO, loudnorm to -16 LUFS.
/// Inputs are added in `kind` order; VO is the side-chain key.
pub fn audio_filtergraph(plan: &RenderPlan) -> String {
    // Simplified, illustrative graph; commands wire real input indices.
    let has_music = plan.audio.iter().any(|a| a.kind == "music" && a.duck);
    if has_music {
        "[music][vo]sidechaincompress=threshold=0.05:ratio=8[mduck];\
         [vo][mduck][sfx]amix=inputs=3:normalize=0,loudnorm=I=-16:TP=-1.5:LRA=11[aout]"
            .into()
    } else {
        "[vo][music][sfx]amix=inputs=3:normalize=0,loudnorm=I=-16:TP=-1.5:LRA=11[aout]".into()
    }
}

/// Final composite + encode pass: burn captions, overlay watermark, fade, encode.
pub fn encode_args(plan: &RenderPlan, preset: Preset, concat_in: &str, out: &str) -> Vec<String> {
    let mut video_filters: Vec<String> = vec!["fade=t=in:st=0:d=0.5".into()];
    if let Some(at) = plan.fade_out_at {
        video_filters.push(format!("fade=t=out:st={}:d=2", fmt(at)));
    }
    let vf = video_filters.join(",");

    let mut a = vec!["-y".into(), "-i".into(), concat_in.into()];
    let mut overlays: Vec<(String, Option<(f64, f64)>)> = Vec::new();
    if let Some(watermark) = &plan.watermark_rel {
        overlays.push((watermark.clone(), None));
    }
    overlays.extend(
        plan.caption_overlays
            .iter()
            .map(|caption| (caption.abs_path.clone(), Some((caption.start, caption.end)))),
    );
    for (path, _) in &overlays {
        a.extend(["-loop".into(), "1".into(), "-i".into(), path.clone()]);
    }
    if overlays.is_empty() {
        a.extend(["-vf".into(), vf, "-map".into(), "0:v:0".into()]);
    } else {
        let mut graph = format!("[0:v]{vf}[v0]");
        let mut previous = "v0".to_string();
        for (index, (_, window)) in overlays.iter().enumerate() {
            let next = format!("v{}", index + 1);
            let input = index + 1;
            let (x, y, enable) = match window {
                Some((start, end)) => (
                    "(W-w)/2",
                    "H-h-150",
                    format!(":enable='between(t,{},{})'", fmt(*start), fmt(*end)),
                ),
                None => ("W-w-32", "H-h-48", String::new()),
            };
            graph.push_str(&format!(
                ";[{previous}][{input}:v]overlay={x}:{y}:format=auto{enable}[{next}]"
            ));
            previous = next;
        }
        a.extend([
            "-filter_complex".into(),
            graph,
            "-map".into(),
            format!("[{previous}]"),
        ]);
    }
    a.extend(["-map".into(), "0:a?".into()]);

    match preset {
        Preset::ArchiveMaster => {
            a.extend([
                "-c:v".into(),
                "prores_ks".into(),
                "-profile:v".into(),
                "3".into(),
            ]);
        }
        _ => {
            a.extend([
                "-c:v".into(),
                "libx264".into(),
                "-crf".into(),
                preset.crf().unwrap_or(20).to_string(),
                "-pix_fmt".into(),
                "yuv420p".into(),
                "-movflags".into(),
                "+faststart".into(),
            ]);
        }
    }
    a.extend([
        "-c:a".into(),
        "aac".into(),
        "-b:a".into(),
        "192k".into(),
        "-shortest".into(),
        out.into(),
    ]);
    a
}

/// ffprobe metadata report (stored in render_jobs.probe_json).
pub fn probe_args(file: &str) -> Vec<String> {
    vec![
        "-v".into(),
        "quiet".into(),
        "-print_format".into(),
        "json".into(),
        "-show_format".into(),
        "-show_streams".into(),
        file.into(),
    ]
}

fn fmt(t: f64) -> String {
    format!("{t:.3}")
}
