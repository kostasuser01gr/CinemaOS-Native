// lib/render — frontend render helpers. Mirrors the Rust preset list, fetches
// the real FFmpeg command chain for the strategy panel, and drives render jobs
// while subscribing to progress events.

import { render } from "@commands/index";
import type { StartedRender, QaReport } from "@commands/types";

export const PRESETS = [
  { name: "Draft Preview", desc: "Fast CRF 26, captions + watermark", codec: "H.264", crf: 26 },
  { name: "Final Submission", desc: "MP4 H.264 1080×1920, CRF 18", codec: "H.264", crf: 18 },
  { name: "Archive Master", desc: "ProRes 422 HQ master", codec: "ProRes", crf: null },
  { name: "Audio-only mix", desc: "WAV 48kHz, −16 LUFS", codec: "PCM", crf: null },
  { name: "Captions SRT", desc: "SubRip sidecar export", codec: "SRT", crf: null },
] as const;

export type RenderProgress = { job_id: string; progress: number; stage: string };

/** Fetch the exact argv chain to show in the "FFmpeg Command Strategy" panel. */
export async function previewCommand(projectId: string, preset: string): Promise<string[][]> {
  return render.previewCommand(projectId, preset);
}

/** Pretty-print an argv chain into a copy-able shell-ish block. */
export function formatChain(chain: string[][]): string {
  return chain
    .map((argv) => "ffmpeg " + argv.map((a) => (a.includes(" ") ? `'${a}'` : a)).join(" "))
    .join("\n\n");
}

export async function startRender(projectId: string, preset: string, confirm: boolean): Promise<StartedRender> {
  return render.start(projectId, preset, confirm);
}

/** Subscribe to render progress events.
 *  PLANNED (native): listen("render://progress", cb) from @tauri-apps/api/event. */
export function onProgress(cb: (p: RenderProgress) => void): () => void {
  // Browser prototype simulates progress in the store; native wires real events.
  void cb;
  return () => {};
}

export async function runQA(projectId: string): Promise<QaReport> {
  return render.qa(projectId);
}
