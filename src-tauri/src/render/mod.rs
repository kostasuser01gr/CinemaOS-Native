// render — local FFmpeg render engine. `ffmpeg` builds the exact argument
// vectors for each pass; `jobs` runs them as a sidecar and tracks lifecycle.

pub mod ffmpeg;
pub mod health;
pub mod jobs;

use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "snake_case")]
pub enum RenderMode {
    RealRender,
    SimulatedRender,
    MissingMedia,
    FfmpegUnavailable,
}

impl RenderMode {
    pub fn as_str(self) -> &'static str {
        match self {
            Self::RealRender => "real_render",
            Self::SimulatedRender => "simulated_render",
            Self::MissingMedia => "missing_media",
            Self::FfmpegUnavailable => "ffmpeg_unavailable",
        }
    }
}

/// Render presets exposed in the Render Engine UI.
#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq)]
pub enum Preset {
    DraftPreview,
    FinalSubmission,
    ArchiveMaster,
    AudioOnly,
    CaptionsSrt,
}

impl Preset {
    pub fn from_label(s: &str) -> Option<Self> {
        Some(match s {
            "Draft Preview" => Preset::DraftPreview,
            "Final Submission" => Preset::FinalSubmission,
            "Archive Master" => Preset::ArchiveMaster,
            "Audio-only mix" => Preset::AudioOnly,
            "Captions SRT" => Preset::CaptionsSrt,
            _ => return None,
        })
    }
    pub fn out_file(&self) -> &'static str {
        match self {
            Preset::DraftPreview => "renders/draft/draft.mp4",
            Preset::FinalSubmission => "renders/final/final.mp4",
            Preset::ArchiveMaster => "renders/master/master.mov",
            Preset::AudioOnly => "renders/final/mix.wav",
            Preset::CaptionsSrt => "captions/export.srt",
        }
    }
    /// CRF for x264 presets; None for non-x264 outputs.
    pub fn crf(&self) -> Option<u32> {
        match self {
            Preset::DraftPreview => Some(26),
            Preset::FinalSubmission => Some(18),
            _ => None,
        }
    }
}

/// A normalized, time-ordered description of the timeline that the command
/// builder consumes. Commands assemble this from the DB before rendering.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct RenderPlan {
    pub res_w: u32,
    pub res_h: u32,
    pub fps: u32,
    pub video: Vec<VideoSeg>,
    pub audio: Vec<AudioSeg>,
    pub srt_rel: Option<String>,
    pub caption_overlays: Vec<CaptionOverlay>,
    pub watermark_rel: Option<String>,
    pub caption_style: CaptionStyle,
    pub fade_out_at: Option<f64>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CaptionOverlay {
    pub abs_path: String,
    pub start: f64,
    pub end: f64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct VideoSeg {
    pub abs_path: String,
    pub trim_in: f64,
    pub trim_out: f64,
    pub transition: String, // cut|crossfade|dip-to-black|whip
    pub fade_in: f64,
    pub fade_out: f64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AudioSeg {
    pub abs_path: String,
    pub kind: String, // voice|music|sfx
    pub start: f64,
    pub dur: f64,
    pub vol_db: f64,
    pub duck: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CaptionStyle {
    pub fontsize: u32,
    pub outline: u32,
    pub boxed: bool,
    pub alignment: u32, // libass: 2=bottom-center
    pub margin_v: u32,
}

impl Default for CaptionStyle {
    fn default() -> Self {
        Self {
            fontsize: 64,
            outline: 3,
            boxed: false,
            alignment: 2,
            margin_v: 210,
        }
    }
}
