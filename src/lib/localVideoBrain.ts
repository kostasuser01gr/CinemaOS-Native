// lib/localVideoBrain.ts — CinemaOS Local Free Video Brain.
// Encodes shot plans, model routing, continuity rules, and quality gates.
// Pure app intelligence — no API calls, no paid services, no secrets.

import type {
  LocalVideoModel,
  ShotDefinition,
  LocalVideoStatus,
  PreferredModel,
  MovieReadiness,
  ShotReadiness,
} from "./localVideoTypes";

// ── Model registry ────────────────────────────────────────────────────────────

export const FREE_VIDEO_MODELS: LocalVideoModel[] = [
  {
    id: "ltxv",
    name: "LTX-Video (LTXV)",
    license: "Apache 2.0",
    sizeGB: 9,
    quality: "good",
    speedOnMPS: "medium",
    mpsSafe: true,
    comfyUISupport: true,
    producesMP4: true,
    bestFor: ["environment", "interior", "exterior", "movement", "atmosphere"],
    status: "INSTALLABLE",
    downloadCommandHint: "hf_hub_download(repo_id='Lightricks/LTX-Video', filename='ltx-video-2b-v0.9.5.safetensors')",
  },
  {
    id: "svd",
    name: "Stable Video Diffusion (SVD)",
    license: "Stability AI Community",
    sizeGB: 10,
    quality: "good",
    speedOnMPS: "slow",
    mpsSafe: true,
    comfyUISupport: true,
    producesMP4: true,
    bestFor: ["image-to-video", "object-consistency", "close-up", "macro"],
    status: "INSTALLABLE",
    downloadCommandHint: "hf_hub_download(repo_id='stabilityai/stable-video-diffusion-img2vid-xt', filename='svd_xt.safetensors')",
  },
  {
    id: "animatediff",
    name: "AnimateDiff",
    license: "Apache 2.0",
    sizeGB: 4,
    quality: "draft",
    speedOnMPS: "medium",
    mpsSafe: true,
    comfyUISupport: true,
    producesMP4: true,
    bestFor: ["atmosphere", "ambient", "stylized-motion"],
    status: "INSTALLABLE",
    downloadCommandHint: "Download mm_sd_v15_v2.ckpt from guoyww/animatediff on HuggingFace",
  },
  {
    id: "wan",
    name: "Wan 2.1 1.3B",
    license: "Apache 2.0",
    sizeGB: 5,
    quality: "draft",
    speedOnMPS: "slow",
    mpsSafe: false,
    comfyUISupport: true,
    producesMP4: true,
    bestFor: ["text-to-video", "short-clips"],
    status: "MPS_RISK",
    downloadCommandHint: "snapshot_download(repo_id='Wan-AI/Wan2.1-T2V-1.3B')",
  },
  {
    id: "runway_manual",
    name: "Runway Gen-4 (web, free credits)",
    license: "Free signup credits",
    sizeGB: 0,
    quality: "high",
    speedOnMPS: "fast",
    mpsSafe: true,
    comfyUISupport: false,
    producesMP4: true,
    bestFor: ["face-shots", "character-consistency", "@Character-feature"],
    status: "AVAILABLE",
    downloadCommandHint: "Manual: runwayml.com — use @Mara character feature",
  },
  {
    id: "kling_manual",
    name: "Kling AI (web, free tier)",
    license: "Free daily credits",
    sizeGB: 0,
    quality: "high",
    speedOnMPS: "fast",
    mpsSafe: true,
    comfyUISupport: false,
    producesMP4: true,
    bestFor: ["interiors", "car-scenes", "environments", "night-shots"],
    status: "AVAILABLE",
    downloadCommandHint: "Manual: klingai.com",
  },
];

// ── Shot definitions ──────────────────────────────────────────────────────────

export const SHOT_PLAN: ShotDefinition[] = [
  {
    id: "01", name: "Mara's Decision", durationTarget: 7, type: "t2v",
    preferredModel: "manual",
    criticalRules: ["Mara's face visible and consistent", "phone screen glow from below", "no watermarks"],
    continuityChecks: ["dark jacket consistent", "amber dashboard light at jaw"],
    webToolFallback: "Runway Gen-4 @Mara",
  },
  {
    id: "02", name: "Dorne Approaches", durationTarget: 7, type: "t2v",
    preferredModel: "ltxv",
    criticalRules: ["Dorne face obscured/shadowed", "duffel visible", "no bright lighting"],
    continuityChecks: ["same duffel bag as all shots", "same car exterior"],
    webToolFallback: "Kling AI",
  },
  {
    id: "03", name: "Dorne Enters", durationTarget: 6, type: "t2v",
    preferredModel: "ltxv",
    criticalRules: ["duffel placed on seat", "door closes", "Dorne face in shadow"],
    continuityChecks: ["same duffel", "same car interior"],
    webToolFallback: "Kling AI",
  },
  {
    id: "04", name: "Dashboard Route", durationTarget: 8, type: "t2v",
    preferredModel: "ltxv",
    criticalRules: ["dashboard POV", "woman's hands on wheel", "city to industrial"],
    continuityChecks: ["same car dashboard", "no daylight"],
    webToolFallback: "Kling AI / Hailuo",
  },
  {
    id: "05", name: "Rearview Suspicion", durationTarget: 7, type: "t2v",
    preferredModel: "manual",
    criticalRules: ["rearview mirror center frame", "Mara eyes in mirror", "Dorne silhouette behind"],
    continuityChecks: ["Mara eye match", "duffel bag outline visible"],
    webToolFallback: "Runway Gen-4 @Mara",
  },
  {
    id: "06", name: "Mara Reacts", durationTarget: 6, type: "t2v",
    preferredModel: "manual",
    criticalRules: ["profile close-up", "neon light sweep from side", "subtle jaw tighten"],
    continuityChecks: ["Mara face consistent", "dark jacket"],
    webToolFallback: "Runway Gen-4 @Mara",
  },
  {
    id: "07", name: "Pier 9 Arrival", durationTarget: 9, type: "t2v",
    preferredModel: "ltxv",
    criticalRules: ["exterior only", "no people", "flickering streetlamp", "wet concrete"],
    continuityChecks: ["same black sedan", "industrial location"],
    webToolFallback: "Kling AI / Luma",
  },
  {
    id: "08", name: "Dorne Exits", durationTarget: 8, type: "t2v",
    preferredModel: "ltxv",
    criticalRules: ["DUFFEL STAYS IN CAR", "Dorne exits WITHOUT bag", "door closes"],
    continuityChecks: ["same duffel on seat after door closes", "same car interior"],
    webToolFallback: "Kling AI",
  },
  {
    id: "09", name: "Duffel Alone", durationTarget: 6, type: "i2v",
    preferredModel: "svd",
    criticalRules: ["HAND IS GLOVED", "hand HOVERS — does NOT touch", "duffel in lower 2/3"],
    continuityChecks: ["same duffel", "same dark interior"],
    webToolFallback: "Kling AI / Pika",
  },
  {
    id: "10", name: "Mara's Internal Battle", durationTarget: 7, type: "t2v",
    preferredModel: "manual",
    criticalRules: ["Mara face close-up", "eyes moving", "psychological tension"],
    continuityChecks: ["Mara face consistent", "amber + phone screen lighting"],
    webToolFallback: "Runway Gen-4 @Mara",
  },
  {
    id: "11", name: "Zipper Touch", durationTarget: 6, type: "i2v",
    preferredModel: "svd",
    criticalRules: ["BARE finger (no glove)", "touches zipper", "ZIPPER STAYS CLOSED"],
    continuityChecks: ["same duffel zipper", "cold cyan light only"],
    webToolFallback: "Pika / Kling AI",
  },
  {
    id: "12", name: "Cliffhanger Glimpse", durationTarget: 4, type: "i2v",
    preferredModel: "svd",
    criticalRules: ["bag opens", "CONTENTS NOT VISIBLE — pure shadow", "hard cut to black"],
    continuityChecks: ["same duffel", "no identifiable contents"],
    webToolFallback: "Pika / Kling AI",
  },
];

// ── Brain functions ───────────────────────────────────────────────────────────

export function getShotPlan(): ShotDefinition[] {
  return SHOT_PLAN;
}

export function getRecommendedModelForShot(shotId: string): LocalVideoModel | undefined {
  const shot = SHOT_PLAN.find(s => s.id === shotId.padStart(2, "0"));
  if (!shot) return undefined;
  return FREE_VIDEO_MODELS.find(m => m.id === shot.preferredModel) ??
    FREE_VIDEO_MODELS.find(m => m.id === "ltxv");
}

export function getContinuityRulesForShot(shotId: string): string[] {
  const shot = SHOT_PLAN.find(s => s.id === shotId.padStart(2, "0"));
  return shot ? [...shot.criticalRules, ...shot.continuityChecks] : [];
}

export function getNegativePrompt(): string {
  return [
    "no text, no subtitles, no captions, no logos, no watermarks, no brand names",
    "no UI elements, no bright daylight, no sunlight, no warm white lighting",
    "no comedy tone, no fantasy elements, no magic effects, no cartoon style",
    "no anime, no illustrated look, no glossy commercial lighting",
    "no clean studio fill lights, no smiling characters",
    "no action movie explosions, no blood, no gore",
    "no visible weapons, no police badges, no crime scene tape",
    "no full reveal of duffel bag contents",
    "no distorted hands, no extra fingers, no warped faces",
    "no duplicated characters, no inconsistent car color",
    "no duffel bag color changing, no random bystanders, no crowds",
  ].join(", ");
}

export function getImportPath(): string {
  return "/Users/user/CinemaOS/projects/last_fare_ep1/real_delivery/assets/manual_imports";
}

export function getReadinessStatus(foundCount: number, finalExists: boolean): LocalVideoStatus {
  if (finalExists) return "READY";
  if (foundCount === 12) return "READY_CANDIDATE";
  if (foundCount > 0) return "PARTIAL_IMPORT";
  return "NOT_READY_FOR_FINAL_UPLOAD";
}

export function explainCurrentBlocker(health: { comfyuiRunning: boolean; mpsAvailable: boolean; modelsInstalled: string[]; realClipCount: number }): string {
  if (!health.mpsAvailable) {
    return "MPS (Metal Performance Shaders) not available — cannot use GPU acceleration. LOCAL_GENERATION_BLOCKED.";
  }
  if (!health.comfyuiRunning) {
    return "ComfyUI server not running. Start it with: npm run local-video:start";
  }
  if (health.modelsInstalled.length === 0) {
    return "No video models installed. Download LTX-Video (~9GB) or SVD (~10GB). See docs/LOCAL_FREE_VIDEO_MODEL_MATRIX.md";
  }
  if (health.realClipCount < 12) {
    return `Only ${health.realClipCount}/12 real clips in manual_imports. Generate remaining with local ComfyUI or free web tools.`;
  }
  return "All 12 clips ready. Run: npm run free-movie:finalize-real-only -- --confirm";
}

export function generateManualPromptForShot(shotId: string): string {
  const shot = SHOT_PLAN.find(s => s.id === shotId.padStart(2, "0"));
  if (!shot) return `Shot ${shotId} not found.`;
  return [
    `## Shot ${shot.id} — ${shot.name}`,
    `Duration: ${shot.durationTarget}s | Type: ${shot.type} | Best tool: ${shot.webToolFallback}`,
    "",
    "### Critical rules:",
    ...shot.criticalRules.map(r => `- ${r}`),
    "",
    "### Continuity:",
    ...shot.continuityChecks.map(r => `- ${r}`),
    "",
    `Prompt file: free_generation_pack/ultra_prompts/shot_${shot.id}_ultra.txt`,
  ].join("\n");
}

export function generateLocalWorkflowHint(shotId: string): string {
  const shot = SHOT_PLAN.find(s => s.id === shotId.padStart(2, "0"));
  if (!shot) return `Unknown shot: ${shotId}`;

  const model = getRecommendedModelForShot(shotId);
  const cmd = shot.preferredModel === "manual"
    ? `# Manual web generation recommended for ${shot.name}\n# Tool: ${shot.webToolFallback}`
    : `npm run local-video:generate-shot -- --shot ${shot.id}`;

  return [
    `# Shot ${shot.id} — ${shot.name}`,
    `# Local model: ${model?.name ?? "manual"} | Type: ${shot.type}`,
    `# ${cmd}`,
  ].join("\n");
}

export function buildMovieReadiness(
  clips: ShotReadiness[],
  finalRealExists: boolean,
  fallbackExists: boolean,
  youtubePackType: MovieReadiness["youtubePackType"],
): MovieReadiness {
  const found = clips.filter(c => c.found).length;
  const missing = clips.filter(c => !c.found).map(c => `shot_${c.shotId}.mp4`);
  const status = getReadinessStatus(found, finalRealExists);

  const nextAction = finalRealExists
    ? "Upload Last_Fare_Episode_1_FINAL.mp4 via studio.youtube.com"
    : found === 12
    ? "npm run free-movie:finalize-real-only -- --confirm"
    : `Generate ${12 - found} more clips (${missing.slice(0, 3).join(", ")}${missing.length > 3 ? "..." : ""})`;

  return {
    totalShots: 12,
    foundShots: found,
    missingShots: missing,
    finalRealExists,
    fallbackExists,
    youtubePackType,
    status,
    nextAction,
  };
}

export function getPreferredLocalModel(type: PreferredModel): string {
  switch (type) {
    case "ltxv": return "LTX-Video — best general t2v for environment/car shots";
    case "svd": return "SVD — best i2v for object/macro shots (duffel, zipper)";
    case "animatediff": return "AnimateDiff — fallback for atmosphere shots";
    case "manual": return "Manual web generation recommended (face consistency required)";
    default: return "LTX-Video";
  }
}
