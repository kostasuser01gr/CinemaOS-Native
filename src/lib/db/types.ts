// lib/db/types.ts — TypeScript row types mirroring src-tauri/src/db/models.rs
// and migrations/0001_init.sql. Single source of truth for the frontend shape.

export interface Project {
  id: string; title: string; episode?: string | null;
  format: string; res_w: number; res_h: number; fps: number;
  target_min?: number | null; target_max?: number | null;
  phase: string; deadline?: string | null; style?: string | null;
  logline?: string | null; budget_credits?: number | null;
  archived: number; created_at: string; updated_at: string;
}

export type Beat = "Hook" | "Inciting" | "Rising" | "Escalation" | "Climax" | "Cliffhanger";

export interface Scene {
  id: string; project_id: string; n: number; title?: string | null;
  dur: number; purpose?: string | null; beat?: Beat | null;
  status: string; notes?: string | null; ord: number;
}

export type Route = "veo" | "image" | "manual";
export type ShotStatus = "planned" | "queued" | "generated" | "approved" | "rejected";

export interface Shot {
  id: string; scene_id: string; project_id: string; code: string;
  idx: number; t: number; dur: number;
  characters?: string | null; location?: string | null;
  action?: string | null; framing?: string | null; camera?: string | null;
  lighting?: string | null; dialogue?: string | null; sound?: string | null;
  route: Route; status: ShotStatus; clip_id?: string | null;
  rating: number; regen_count: number; cost_credits: number; notes?: string | null;
}

export type AssetType = "video" | "image" | "voice" | "music" | "sfx" | "export" | "note";

export interface Asset {
  id: string; project_id: string; shot_id?: string | null;
  filename: string; type: AssetType; source?: string | null; rel_path: string;
  duration?: number | null; resolution?: string | null; fps?: number | null;
  status: string; rating: number; version: number; seed?: number | null;
  bytes?: number | null; notes?: string | null; created_at: string;
}

export type TrackKind = "video" | "voice" | "music" | "sfx" | "captions" | "overlay";

export interface TimelineItem {
  id: string; track_id: string; project_id: string;
  ref_kind: "asset" | "caption" | "title" | "black"; ref_id?: string | null;
  start: number; trim_in: number; trim_out?: number | null; dur?: number | null;
  vol: number; muted: number; fade_in: number; fade_out: number;
  transition: string; duck: number; ord: number; payload?: string | null;
}

export interface Caption { id: string; project_id: string; shot_id?: string | null; text: string; start: number; end: number; ord: number }
export interface RenderJob { id: string; project_id: string; preset: string; render_mode: "real_render" | "simulated_render" | "missing_media" | "ffmpeg_unavailable"; status: string; progress: number; stage?: string | null; out_path?: string | null; probe_json?: string | null; error?: string | null }
export interface Character { id: string; project_id: string; name: string; role?: string; face?: string; hair?: string; build?: string; wardrobe?: string; arc?: string; ref_prompt?: string; rules?: string; approved: number }
export interface Location { id: string; project_id: string; name: string; lighting?: string; weather?: string; props?: string; ambience?: string; img_prompt?: string; rules?: string }

// ---- Phase A: Ultra pipeline types ----

export type AgentStatus = 'pending' | 'running' | 'done' | 'failed' | 'skipped';
export type NodeStatus = 'idle' | 'ready' | 'running' | 'blocked' | 'failed' | 'complete';

export interface AgentRun {
  id: string; project_id: string; agent: string; action: string;
  status: AgentStatus; confidence: number | null;
  input_json: string | null; output_json: string | null;
  proposed_actions: string | null;
  confirmed: number; error: string | null;
  started_at: string | null; finished_at: string | null;
}

export interface AgentRunSummary {
  agent: string; last_status: string; last_action: string;
  confidence: number | null; finished_at: string | null;
}

export interface WorkflowNode {
  id: string; project_id: string; kind: string;
  status: NodeStatus; label: string; agent_owner: string | null;
  estimated_cost: number | null; error: string | null;
  payload_json: string | null; updated_at: string;
}

export interface WorkflowEdge {
  id: string; project_id: string; from_node: string; to_node: string;
}

export interface ProjectSnapshot {
  id: string; project_id: string; label: string;
  snapshot_json: string; trigger: string | null; created_at: string;
}

export interface HealthCheck {
  id: string; db_connected: number; ffmpeg_found: number; ffprobe_found: number;
  storage_mb: number | null; db_size_kb: number | null; checked_at: string;
}

export interface PerformanceEvent {
  id: string; project_id: string | null; kind: string;
  duration_ms: number; detail: string | null; created_at: string;
}

export interface SelfHealReport {
  id: string; project_id: string; trigger: string;
  issues_found: number; issues_fixed: number; issues_skipped: number;
  report_json: string; snapshot_id: string | null; created_at: string;
}

export interface SecurityAudit {
  id: string; project_id: string | null; passed: number;
  checks_total: number; checks_passed: number;
  findings_json: string | null; created_at: string;
}

export interface RenderPreset {
  id: string; project_id: string | null; name: string;
  preset_json: string; is_default: number; is_builtin: number; created_at: string;
}

export interface MacroRecord {
  id: string; project_id: string | null; name: string;
  description: string | null; steps_json: string; created_at: string;
}

export interface AssetHealth {
  id: string; asset_id: string; project_id: string;
  file_exists: number; size_bytes: number | null;
  is_orphaned: number; has_duplicate: number;
  ffprobe_ok: number | null; issue: string | null; checked_at: string;
}
