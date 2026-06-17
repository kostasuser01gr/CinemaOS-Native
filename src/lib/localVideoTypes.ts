// lib/localVideoTypes.ts — Type definitions for the Local Free Video Brain.
// Pure TypeScript config/intelligence — no external calls, no API keys.

export type LocalVideoStatus =
  | "READY"
  | "READY_CANDIDATE"
  | "LOCAL_DRAFT_READY"
  | "LOCAL_GENERATION_BLOCKED"
  | "PARTIAL_IMPORT"
  | "NOT_READY_FOR_FINAL_UPLOAD"
  | "FALLBACK_PROOF_ONLY"
  | "UNKNOWN";

export type LocalModelStatus =
  | "AVAILABLE"
  | "INSTALLABLE"
  | "TOO_LARGE"
  | "MPS_RISK"
  | "BLOCKED"
  | "UNKNOWN";

export type ShotType = "t2v" | "i2v";

export type PreferredModel = "ltxv" | "svd" | "animatediff" | "wan" | "manual";

export interface LocalVideoModel {
  id: string;
  name: string;
  license: string;
  sizeGB: number;
  quality: "draft" | "good" | "high";
  speedOnMPS: "fast" | "medium" | "slow" | "unknown";
  mpsSafe: boolean;
  comfyUISupport: boolean;
  producesMP4: boolean;
  bestFor: string[];
  status: LocalModelStatus;
  downloadCommandHint: string;
}

export interface ShotDefinition {
  id: string;
  name: string;
  durationTarget: number;
  type: ShotType;
  preferredModel: PreferredModel;
  criticalRules: string[];
  continuityChecks: string[];
  webToolFallback: string;
}

export interface LocalVideoHealthSnapshot {
  comfyuiRunning: boolean;
  mpsAvailable: boolean;
  venvReady: boolean;
  ffmpegAvailable: boolean;
  modelsInstalled: string[];
  realClipCount: number;
  localGeneratedCount: number;
  status: LocalVideoStatus;
  blocker: string | null;
}

export interface ShotReadiness {
  shotId: string;
  found: boolean;
  path: string;
  source: "manual_import" | "local_generated" | "missing";
}

export interface MovieReadiness {
  totalShots: 12;
  foundShots: number;
  missingShots: string[];
  finalRealExists: boolean;
  fallbackExists: boolean;
  youtubePackType: "REAL_FINAL" | "FALLBACK_PROOF" | "NONE";
  status: LocalVideoStatus;
  nextAction: string;
}
