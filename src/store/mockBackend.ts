// store/mockBackend.ts — in-memory stand-in for the Rust command surface so the
// React app runs in a plain browser (non-Tauri preview). It mirrors the SQLite
// seed (migrations/0002) and the command contracts: load* reads, a real render
// job lifecycle (pending→running→done) with persisted logs + a synthetic
// ffprobe report, and QA computed from live state. The authoritative behaviour
// is the Rust code; this only exists so the same store + components run offline.
//
// The standalone "Native Foundation Harness" page uses this exact logic.

import { seedDb, type MockDb } from "./mockSeed";

const db: MockDb = seedDb();
let mockGeminiKey: string | null = null;
let mockGeminiLastTested: string | null = null;
const mockAIDrafts: Record<string, unknown>[] = [];
const mockAIDraftVersions: Record<string, unknown>[] = [];
const mockAIDraftReviewEvents: Record<string, unknown>[] = [];
// Phase L: commit orchestrator
const mockCommitPlans: Record<string, unknown>[] = [];
// Phase M: commit intelligence + review queue + merge groups
const mockCommitQueue: Record<string, unknown>[] = [];
const mockCommitPlanLinks: Record<string, unknown>[] = [];
const mockCommitResolutionSuggestions: Record<string, unknown>[] = [];
const mockCommitMergeGroups: Record<string, unknown>[] = [];
const mockCommitMergeItems: Record<string, unknown>[] = [];
const mockCommitOperations: Record<string, unknown>[] = [];
const mockCommitSnapshots: Record<string, unknown>[] = [];
const mockCommitUndoRecords: Record<string, unknown>[] = [];
// Phase N: commit observability + review analytics + failure replay
const mockMetricsSnapshots: Record<string, unknown>[] = [];
// Phase Q: native workspace layer
const mockWorkspaceLayouts: Record<string, unknown>[] = [];
const mockWorkspaceWindows: Record<string, unknown>[] = [];
const mockWorkspaceShortcuts: Record<string, unknown>[] = [];
const mockWorkspaceRecoveryPoints: Record<string, unknown>[] = [];
const mockWorkspaceEvents: Record<string, unknown>[] = [];
// Phase R: Tauri Native Bridge
const mockNativeCapabilities: Record<string, unknown>[] = [];
const mockNativeWindowStates: Record<string, unknown>[] = [];
const mockNativeShortcuts: Record<string, unknown>[] = [];
const mockNativeMenuEvents: Record<string, unknown>[] = [];
const mockNativeBridgeEvents: Record<string, unknown>[] = [];
// Phase V: runtime diagnostics
const mockDiagnosticsEvents: Record<string, unknown>[] = [];
// Phase P: release candidate gate
const mockRcRuns: Record<string, unknown>[] = [];
const mockRcCheckResults: Record<string, unknown>[] = [];
const mockRcGateEvents: Record<string, unknown>[] = [];
const mockRcApprovals: Record<string, unknown>[] = [];
// Phase O: release control + runbooks + recovery drills
const mockReleaseReadinessChecks: Record<string, unknown>[] = [];
const mockReleaseManifests: Record<string, unknown>[] = [];
const mockReleaseRunbooks: Record<string, unknown>[] = [];
const mockReleaseRecoveryDrills: Record<string, unknown>[] = [];
const mockReleaseGateDecisions: Record<string, unknown>[] = [];
const mockReleaseOperatorEvents: Record<string, unknown>[] = [];
const mockFailureReplays: Record<string, unknown>[] = [];
const mockObsEvents: Record<string, unknown>[] = [];
const mockReviewAnalytics: Record<string, unknown>[] = [];
const mockHealthChecks: Record<string, unknown>[] = [];

function geminiStatus() {
  return {
    key_exists: mockGeminiKey !== null,
    status: mockGeminiKey ? (mockGeminiLastTested ? "available" : "saved") : "missing",
    last_tested: mockGeminiLastTested,
    available_models: mockGeminiLastTested ? ["gemini-mock"] : [],
  };
}

const nowHM = () => new Date().toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });

function log(level: string, source: string, command: string | null, msg: string) {
  db.logs.unshift({ ts: nowHM(), level, source, command, msg, project_id: "last_fare_ep1" });
}

function timelineDuration(): number {
  return db.timeline_items
    .filter((i) => db.tracks.find((t) => t.id === i.track_id)?.kind === "video")
    .reduce((a, i) => a + ((i.trim_out ?? i.dur ?? 0) - i.trim_in), 0);
}

function syntheticProbe(): string {
  return JSON.stringify({
    streams: [
      { codec_type: "video", codec_name: "h264", width: 1080, height: 1920, duration: timelineDuration().toFixed(2) },
      { codec_type: "audio", codec_name: "aac", sample_rate: "48000" },
    ],
    format: { duration: timelineDuration().toFixed(2), bit_rate: "5800000" },
  });
}

// Render lifecycle — advances a job through stages on a timer, appending logs.
const STAGES = ["Normalizing clips", "Scaling/padding", "Concatenating", "Mixing audio (-16 LUFS)", "Burning captions", "Compositing watermark", "Encoding", "ffprobe report"];
function startRenderJob(preset: string): { job_id: string; stages: string[]; simulate: boolean; render_mode: "simulated_render" } {
  const id = "r" + Date.now();
  const job = { id, project_id: "last_fare_ep1", preset, render_mode: "simulated_render" as const, status: "running", progress: 0, stage: STAGES[0], out_path: null as string | null, probe_json: null as string | null, error: null, started_at: nowHM(), finished_at: null as string | null, log: [] as string[] };
  db.render_jobs.unshift(job);
  log("info", "chat", "render.start", `Render started: ${preset} (simulated — FFmpeg not detected in browser)`);
  let step = 0;
  const tick = setInterval(() => {
    step++;
    job.progress = Math.min(100, (step / STAGES.length) * 100);
    job.stage = STAGES[Math.min(step, STAGES.length - 1)];
    job.log.push(`[${nowHM()}] ${job.stage}`);
    if (step >= STAGES.length) {
      clearInterval(tick);
      job.progress = 100; job.status = "done"; job.stage = "Done";
      job.out_path = preset.includes("Final") ? "renders/final/final.mp4" : "renders/draft/draft.mp4";
      job.probe_json = syntheticProbe();
      job.finished_at = nowHM();
      log("ok", "render", "render.start", `${preset} complete → ${job.out_path}`);
    }
  }, 420);
  return { job_id: id, stages: STAGES, simulate: true, render_mode: "simulated_render" };
}

function qaCompute() {
  const finalDone = db.render_jobs.some((r) => r.preset.includes("Final") && r.status === "done");
  const probeJob = db.render_jobs.find((r) => r.probe_json);
  const probe = probeJob?.probe_json ? JSON.parse(probeJob.probe_json) : null;
  const dur = probe ? parseFloat(probe.format.duration) : null;
  const approved = db.shots.filter((s) => s.clip_id).length;
  const total = db.shots.length;
  const caps = db.captions.length;
  const audio = db.timeline_items.filter((i) => ["voice", "music", "sfx"].includes(db.tracks.find((t) => t.id === i.track_id)?.kind ?? "")).length;
  const wm = db.timeline_items.some((i) => (i.payload ?? "").includes("watermark"));
  const driveVerified = db.deliveryPacks.some((p: any) => p.drive_upload_status === "done" && p.verified_at);
  const localPackExists = db.deliveryPacks.length > 0;
  let driveDetail = "no delivery pack built — run Build Delivery Pack first";
  if (driveVerified) { driveDetail = "uploaded and verified"; }
  else if (localPackExists) { driveDetail = "local delivery pack ready — upload to Drive to pass"; }
  const checks = [
    { id: "final", label: "Final render job completed", ok: finalDone, detail: finalDone ? "done (simulated_render)" : "no final export yet", fix: "render.final" },
    { id: "media", label: "Real media files exist", ok: false, detail: "browser mock has no local media files", fix: "seed.media" },
    { id: "real", label: "Final render used real files", ok: false, detail: "simulated_render", fix: "render.final" },
    { id: "file", label: "Final MP4 exists", ok: false, detail: "browser mock has no native MP4", fix: "render.final" },
    { id: "res", label: "Resolution 1080×1920", ok: probe ? probe.streams[0].width === 1080 : true, detail: probe ? `${probe.streams[0].width}×${probe.streams[0].height} (ffprobe)` : "1080×1920 (target)", fix: null },
    { id: "aspect", label: "Aspect ratio 9:16", ok: true, detail: "9:16", fix: null },
    { id: "dur", label: "Duration 75–90s", ok: dur != null ? dur >= 75 && dur <= 90 : false, detail: dur != null ? `${dur.toFixed(1)}s (ffprobe)` : "render to measure", fix: "timeline" },
    { id: "shots", label: "All required shots approved", ok: approved === total, detail: `${approved}/${total} approved`, fix: "shots" },
    { id: "caps", label: "Captions present", ok: caps > 0, detail: `${caps} cues`, fix: "captions.generate" },
    { id: "audio", label: "Audio present", ok: audio > 0, detail: `${audio} audio items`, fix: "audio.mix" },
    { id: "wm", label: "Watermark configured", ok: wm, detail: wm ? "CinemaOS • Last Fare" : "none", fix: "watermark" },
    { id: "heygen", label: "No HeyGen / 3rd-party avatars", ok: true, detail: "Compliance: clean", fix: null },
    { id: "drive", label: "Google Drive delivery verified", ok: driveVerified, detail: driveDetail, fix: "drive.upload" },
  ];
  const passed = checks.filter((c) => c.ok).length;
  const score = Math.round((passed / checks.length) * 100);
  log(score >= 90 ? "ok" : "warn", "chat", "qa.run", `QA: ${passed}/${checks.length} passed · ${score}%`);
  const report = { checks, passed, total: checks.length, score };
  db.qa = report;
  return report;
}

function deliveryNodeStatus(mockDb: typeof db): string {
  const verified = mockDb.deliveryPacks.some((p: any) => p.drive_upload_status === "done" && p.verified_at);
  if (verified) return "complete";
  if (mockDb.deliveryPacks.length > 0) return "ready";
  return "blocked";
}

export async function mockInvoke<T>(cmd: string, args?: Record<string, unknown>): Promise<T> {
  const r = <X,>(x: X) => x as unknown as T;
  switch (cmd) {
    case "system_health":
      return r({ db_connected: true, db_path: "~/CinemaOS/cinemaos.db", seeded: true,
        ffmpeg: { name: "ffmpeg", found: false, source: "sidecar" }, ffprobe: { name: "ffprobe", found: false },
        storage_root: "~/CinemaOS" });
    case "db_seed": return r(false);
    case "load_project": return r(args?.id ? { ...db.project, id: args.id as string } : db.project);
    case "load_characters": return r(db.characters);
    case "load_locations": return r(db.locations);
    case "load_scenes": return r(db.scenes);
    case "load_shots": return r(db.shots);
    case "load_assets": return r(db.assets);
    case "load_captions": return r(db.captions);
    case "load_timeline": return r({ tracks: db.tracks, items: db.timeline_items });
    case "load_render_jobs": return r(db.render_jobs);
    case "load_qa": return r(db.qa ?? { checks: [], passed: 0, total: 0, score: 0 });
    case "load_logs": return r(db.logs);
    case "load_routes": return r(db.routes);
    case "load_credits": return r({ estimated: 38, confirmed: 312, failed: 0, refunded: 0, budget: 1000 });
    case "gemini_key_status": return r(geminiStatus());
    case "save_gemini_key":
    case "creds_set_gemini_key":
      mockGeminiKey = String(args?.key ?? "");
      mockGeminiLastTested = null;
      log("ok", "system", "gemini.key.save", "Gemini key saved to macOS Keychain");
      return r(geminiStatus());
    case "rotate_gemini_key":
      mockGeminiKey = String(args?.key ?? "");
      mockGeminiLastTested = null;
      log("ok", "system", "gemini.key.rotate", "Gemini key rotated in macOS Keychain");
      return r(geminiStatus());
    case "delete_gemini_key":
      mockGeminiKey = null;
      mockGeminiLastTested = null;
      log("ok", "system", "gemini.key.delete", "Gemini key deleted from macOS Keychain");
      return r(geminiStatus());
    case "test_gemini_key":
    case "creds_test":
      if (!mockGeminiKey) throw { kind: "missing_credential", message: "Gemini key is not saved", retryable: false, fallback: true };
      mockGeminiLastTested = new Date().toISOString();
      log("ok", "system", "gemini.key.test", "Gemini key validated; 1 model available");
      return r({ ok: true, status: geminiStatus(), message: "Gemini key is valid" });
    case "list_gemini_models": return r(mockGeminiKey ? ["gemini-mock"] : []);
    case "test_gemini_key_live":
    case "list_gemini_models_live":
      if (args?.confirm !== true) throw { kind: "confirm_required", message: "explicit confirmation required", retryable: false, fallback: false };
      mockGeminiLastTested = new Date().toISOString();
      log("ok", "system", String(cmd).replaceAll("_", "."), "Mock live Gemini model check passed");
      return r({ ok: true, status: geminiStatus(), message: "Live Gemini model check passed", available_models: ["gemini-mock"], fallback: false });
    case "generate_text_live_smoke":
      if (args?.confirm !== true) throw { kind: "confirm_required", message: "explicit confirmation required", retryable: false, fallback: false };
      mockGeminiLastTested = new Date().toISOString();
      log("ok", "system", "gemini.live.text_smoke", "Mock live Gemini text smoke passed");
      return r({ ok: true, status: geminiStatus(), message: "CinemaOS Gemini live smoke OK", available_models: ["gemini-mock"], fallback: false });
    case "generate_structured_json_live_smoke":
      if (args?.confirm !== true) throw { kind: "confirm_required", message: "explicit confirmation required", retryable: false, fallback: false };
      mockGeminiLastTested = new Date().toISOString();
      log("ok", "system", "gemini.live.structured_smoke", "Mock live Gemini structured JSON smoke passed");
      return r({ ok: true, status: geminiStatus(), message: "CinemaOS structured JSON live smoke OK", available_models: ["gemini-mock"], fallback: false });
    case "routes_detect": return r(db.routes);
    case "render_preview_command":
      return r([
        ["-y", "-i", "clips/S1-01_v1.mp4", "-vf", "scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,fps=24,setsar=1", "-an", "norm/seg_000.mp4"],
        ["-f", "concat", "-safe", "0", "-i", "list.txt", "-c", "copy", "concat.mp4"],
        ["-i", "concat.mp4", "-i", "wm.png", "-i", "mix.wav", "-filter_complex", "subtitles=export.srt,overlay=W-w-32:H-h-48,fade=t=out:st=17:d=2", "-c:v", "libx264", "-crf", String(args?.preset === "Final Submission" ? 18 : 26), "-pix_fmt", "yuv420p", "-movflags", "+faststart", "-c:a", "aac", "final.mp4"],
        ["-v", "quiet", "-print_format", "json", "-show_format", "-show_streams", "final.mp4"],
      ]);
    case "render_start": return r(startRenderJob(String(args?.preset ?? "Draft Preview")));
    case "qa_run": return r(qaCompute());
    case "chat_resolve": {
      const text = String(args?.text ?? "");
      let slash = text.trim().split(/\s+/)[0];
      const map: Record<string, { action: string; expensive: boolean; credits: number; module: string }> = {
        "/build-shotlist": { action: "shots.generate", expensive: false, credits: 0, module: "shots" },
        "/generate-prompts": { action: "prompts.generate", expensive: true, credits: 2 * db.shots.filter((s) => s.status === "planned").length, module: "prompts" },
        "/adapt-script": { action: "script.adapt", expensive: true, credits: 1, module: "script" },
        "/create-character-bible": { action: "characters.create_bible", expensive: true, credits: 1, module: "characters" },
        "/create-location-bible": { action: "locations.create_bible", expensive: true, credits: 1, module: "locations" },
        "/run-qa-ai-review": { action: "qa.ai_review", expensive: true, credits: 1, module: "qa" },
        "/build-timeline": { action: "timeline.assemble", expensive: false, credits: 0, module: "timeline" },
        "/create-captions": { action: "captions.generate", expensive: false, credits: 0, module: "captions" },
        "/render-draft": { action: "render.start", expensive: true, credits: 0, module: "render" },
        "/render-final": { action: "render.start", expensive: true, credits: 0, module: "render" },
        "/run-qa": { action: "qa.run", expensive: false, credits: 0, module: "qa" },
        "/queue-veo": { action: "videos.generate", expensive: true, credits: 18 * db.shots.filter((s) => s.route === "veo" && s.status === "planned").length, module: "queue" },
      };
      if (!map[slash]) {
        const lower = text.toLowerCase();
        slash = lower.includes("prompt") ? "/generate-prompts"
          : lower.includes("character") ? "/create-character-bible"
          : lower.includes("location") ? "/create-location-bible"
          : lower.includes("review") || lower.includes("qa") ? "/run-qa-ai-review"
          : lower.includes("script") || lower.includes("adapt") ? "/adapt-script" : slash;
      }
      const m = map[slash];
      if (!m) throw { kind: "invalid", message: `could not resolve: ${text}`, retryable: false, fallback: false };
      return r({ slash, action: m.action, group: "", args: { raw: text.slice(slash.length).trim(), preset: slash === "/render-final" ? "Final Submission" : "Draft Preview" }, expensive: m.expensive, credits_estimate: m.credits, inputs: "—", output: m.module, target_module: m.module });
    }
    case "chat_execute": {
      const action = String(args?.action ?? "");
      const a = (args?.args ?? {}) as Record<string, unknown>;
      switch (action) {
        case "shots.generate": log("ok", "chat", action, "Shot list ready"); return r({ ok: true, message: `Shot list ready: ${db.shots.length} shots.`, retryable: false, fallback: false });
        case "timeline.assemble": log("ok", "chat", action, "Timeline assembled"); return r({ ok: true, message: "Timeline assembled from approved clips.", retryable: false, fallback: false });
        case "captions.generate": log("ok", "chat", action, "Captions generated"); return r({ ok: true, message: `${db.captions.length} caption cues from dialogue timing.`, retryable: false, fallback: false });
        case "qa.run": { const q = qaCompute(); return r({ ok: true, message: `QA: ${q.passed}/${q.total} passed · ${q.score}%`, retryable: false, fallback: false }); }
        case "render.start": { const j = startRenderJob(String(a.preset ?? "Draft Preview")); return r({ ok: true, message: `${a.preset} started (job ${j.job_id.slice(0, 8)}, simulated_render).`, retryable: false, fallback: false }); }
        case "script.adapt":
        case "prompts.generate":
        case "characters.create_bible":
        case "locations.create_bible":
        case "qa.ai_review": {
          const raw = String(a.raw ?? "");
          if (raw.includes("--invalid-json")) {
            log("err", "chat", action, "Gemini returned invalid JSON; project state was not changed");
            return r({ ok: false, message: "Gemini returned invalid JSON. Project state is unchanged. Retry, fix, or use manual prompt mode.", retryable: true, fallback: true });
          }
          if (raw.includes("--route-unavailable")) {
            log("warn", "chat", action, "Gemini unavailable; manual prompt fallback offered");
            return r({ ok: false, message: "Gemini route unavailable. Use manual prompt mode.", retryable: true, fallback: true });
          }
          if (raw.includes("--dry-run") || raw.includes("--manual")) {
            log("info", "chat", action, "Gemini request previewed");
            return r({ ok: true, message: "Preview ready. No Gemini request was sent.", retryable: false, fallback: raw.includes("--manual") });
          }
          log("ok", "chat", action, "Mock Gemini action completed");
          return r({ ok: true, message: action === "prompts.generate" ? `Gemini completed prompts.generate: ${db.shots.length} records updated.` : `Gemini completed ${action}.`, retryable: false, fallback: false });
        }
        case "videos.generate": case "images.generate":
          return r({ ok: false, message: "Veo/image route is limited today (PLANNED native call). Use manual import as a first-class fallback.", retryable: true, fallback: true });
        default: return r({ ok: false, message: `PLANNED: ${action}`, retryable: true, fallback: false });
      }
    }
    case "drive_upload": db.delivery_link = "https://drive.google.com/drive/folders/1xLastFareEp1"; log("ok", "chat", "drive.upload", "Uploaded to Google Drive"); return r({ link: db.delivery_link, folder: "CinemaOS/Last Fare/Ep1", files: ["final.mp4"] });

    // ---- agents ----
    case "list_agents": return r([
      { key: "director",        label: "Director Agent",          description: "Story structure, pacing, scene order, emotional arc" },
      { key: "producer",        label: "Producer Agent",          description: "Deadline, budget, quota, delivery readiness" },
      { key: "editor",          label: "Editor Agent",            description: "Timeline structure, cuts, transitions, pacing" },
      { key: "qa_supervisor",   label: "QA Supervisor Agent",     description: "Issue detection, scoring, fix proposals (never auto-executes)" },
      { key: "self_healing",    label: "Self-Healing Agent",      description: "Detects broken state in project data and reports issues" },
      { key: "security",        label: "Security Agent",          description: "Scans DB and env for leaked API keys; never spends credits" },
      { key: "cost_controller", label: "Cost Controller Agent",   description: "Audits credit exposure and budget risk; never auto-spends" },
    ]);

    case "run_agent":
    case "agent_run_director":
    case "agent_run_producer":
    case "agent_run_editor":
    case "agent_run_qa_supervisor":
    case "agent_run_self_healing":
    case "agent_run_security":
    case "agent_run_cost_controller": {
      const agentKey = cmd === "run_agent"
        ? String(args?.agent ?? "director")
        : cmd.replace("agent_run_", "");
      const now = new Date().toISOString();
      const ACTION_MAP: Record<string, string> = {
        director: "analyse_story", producer: "analyse_budget",
        editor: "analyse_timeline", qa_supervisor: "qa_check",
        self_healing: "diagnostic_scan", security: "security_audit",
        cost_controller: "cost_audit",
      };
      const CONF_MAP: Record<string, number> = {
        director: 75, producer: 85, editor: 85,
        qa_supervisor: 90, self_healing: 100, security: 100, cost_controller: 95,
      };
      const directorProposed = agentKey === "director"
        ? JSON.stringify([{ label: "Generate shots", cmd: "/generate", args: { route: "veo" }, risky: false }])
        : null;
      const securityOutput = agentKey === "security"
        ? JSON.stringify({ passed: true, checks_total: 6, checks_passed: 6, audit_id: `sec-mock-${Date.now()}` })
        : null;
      const costOutput = agentKey === "cost_controller"
        ? JSON.stringify({ confirmed_credits: 312, estimated_credits: 38, budget_credits: 1000, remaining_budget: 688, high_risk_count: 0 })
        : null;
      const mockRun = {
        id: `mock-run-${Date.now()}`,
        project_id: "last_fare_ep1",
        agent: agentKey,
        action: ACTION_MAP[agentKey] ?? "analyse",
        status: "done",
        confidence: CONF_MAP[agentKey] ?? 80,
        input_json: null,
        output_json: securityOutput ?? costOutput ?? JSON.stringify({ issues: [], suggestions: [] }),
        proposed_actions: directorProposed,
        confirmed: 0,
        error: null,
        started_at: now,
        finished_at: now,
      };
      db.agentRuns = [mockRun, ...(db.agentRuns ?? [])];
      log("ok", agentKey, `${agentKey}.run`, `Agent ${agentKey} completed`);
      return r(mockRun);
    }

    case "agents_list_runs":
      return r(db.agentRuns ?? []);

    case "agents_run_all": {
      const now = new Date().toISOString();
      const DEFS: { agent: string; action: string; confidence: number }[] = [
        { agent: "director",        action: "analyse_story",    confidence: 75  },
        { agent: "producer",        action: "analyse_budget",   confidence: 85  },
        { agent: "editor",          action: "analyse_timeline", confidence: 90  },
        { agent: "qa_supervisor",   action: "qa_check",         confidence: 80  },
        { agent: "self_healing",    action: "diagnostic_scan",  confidence: 100 },
        { agent: "security",        action: "security_audit",   confidence: 100 },
        { agent: "cost_controller", action: "cost_audit",       confidence: 95  },
      ];
      const runs = DEFS.map((d, i) => ({
        id: `mock-run-all-${d.agent}-${i}`,
        project_id: "last_fare_ep1",
        agent: d.agent,
        action: d.action,
        status: "done",
        confidence: d.confidence,
        input_json: null,
        output_json: JSON.stringify({ issues: [], suggestions: [] }),
        proposed_actions: null,
        confirmed: 0,
        error: null,
        started_at: now,
        finished_at: now,
      }));
      db.agentRuns = [...runs, ...(db.agentRuns ?? [])];
      return r(runs.map((run) => ({
        agent: run.agent, last_status: run.status, last_action: run.action,
        confidence: run.confidence, finished_at: run.finished_at,
      })));
    }

    // ---- workflow graph ----
    case "workflow_refresh":
    case "workflow_nodes_list":
    case "derive_workflow_graph_status": {
      const hasLogline    = !!db.project.logline;
      const hasScenes     = db.scenes.length > 0;
      const hasShots      = db.shots.length > 0;
      const hasApproved   = db.shots.some((s) => s.status === "approved");
      const hasTimeline   = db.timeline_items.length > 0;
      const hasCaptions   = db.captions.length > 0;
      const hasRenderDone = db.render_jobs.some((r) => r.status === "done");
      const hasStyle      = !!db.project.style;
      const hasAssets     = db.assets.length > 0;
      // Use actual characters/locations tables (not scenes.purpose / scenes.beat).
      const hasCharacters = (db.characters?.length ?? 0) > 0;
      const hasLocations  = (db.locations?.length ?? 0) > 0;
      // prompts table — no rows in demo seed, so prompt_pack stays "idle".
      // audio_mix: check for voice/music/sfx tracks, NOT a non-existent 'audio' kind.
      const hasAudioTrack = db.timeline_items.some((ti) => {
        const track = db.tracks.find((t) => t.id === ti.track_id);
        return track && ["voice", "music", "sfx"].includes(track.kind);
      });
      const now = new Date().toISOString();

      // next_action messages per kind/status
      const NEXT: Record<string, string> = {
        idea: "Write logline in Command Center",
        script: "Add scenes in Scene Planner",
        adaptation: "Break scenes into shots",
        scene_plan: "Define scene statuses",
        shot_list: "Add shots with framing",
        character_bible: "Define characters",
        location_bible: "Define locations",
        style_bible: "Set visual style",
        prompt_pack: "Review AI prompts for all shots",
        image_generation: "Generate images via Imagen route",
        video_generation: "Generate clips via Veo route",
        manual_import: "Import clips manually",
        clip_review: "Review and approve generated clips",
        timeline: "Arrange clips in Timeline Editor",
        captions: "Add dialogue captions",
        audio_mix: "Mix audio tracks",
        render: "Run Final Submission render",
        qa: "Run QA Autofix",
        delivery_pack: "Export delivery package",
      };
      const BLOCKING: Record<string, string> = {
        adaptation: "Needs scenes first",
        shot_list: "Needs adaptation complete",
        prompt_pack: "Needs shot list complete",
        image_generation: "Needs prompt pack complete",
        timeline: "Needs approved clips",
        captions: "Needs timeline items",
        audio_mix: "Needs timeline items",
        render: "Needs timeline items",
        qa: "Needs completed render",
        delivery_pack: "Needs QA pass",
      };

      const n = (kind: string, status: string, label: string, agent: string | null = null, cost: number | null = null) => {
        const isBlocked = status === "blocked";
        const isComplete = status === "complete";
        const nextAction = isComplete ? null : NEXT[kind] ?? null;
        const blockReason = isBlocked ? (BLOCKING[kind] ?? "Waiting for dependencies") : null;
        return {
          id: `last_fare_ep1:${kind}`, project_id: "last_fare_ep1", kind, status, label,
          agent_owner: agent, estimated_cost: cost,
          error: blockReason,
          payload_json: nextAction ? JSON.stringify({ next_action: nextAction }) : null,
          updated_at: now,
        };
      };

      return r([
        n("idea",             hasLogline    ? "complete" : "ready",                       "Idea & Logline",    "director"),
        n("script",           hasScenes     ? "complete" : "ready",                       "Script",            "director"),
        n("adaptation",       hasShots      ? "complete" : hasScenes ? "ready" : "blocked","Adaptation",        "director"),
        n("scene_plan",       hasScenes     ? "ready"    : "blocked",                     "Scene Plan",        "director"),
        n("shot_list",        hasShots      ? "complete" : "blocked",                     "Shot List",         "director"),
        n("character_bible",  hasCharacters ? "complete" : "ready",                       "Character Bible",   "screenwriter"),
        n("location_bible",   hasLocations  ? "complete" : "ready",                       "Location Bible",    "screenwriter"),
        n("style_bible",      hasStyle      ? "complete" : "ready",                       "Style Bible",       "screenwriter"),
        n("prompt_pack",      "idle",                                                     "Prompt Pack",       "prompt_engineer"),
        n("image_generation", hasAssets     ? "complete" : "idle",                        "Image Generation",  "cinematographer", 4),
        n("video_generation", hasAssets     ? "complete" : "idle",                        "Video Generation",  "cinematographer", 60),
        n("manual_import",    "ready",                                                    "Manual Import",     "producer"),
        n("clip_review",      hasApproved   ? "complete" : "ready",                       "Clip Review",       "editor"),
        n("timeline",         hasTimeline   ? "complete" : hasApproved ? "ready" : "blocked", "Timeline",      "editor"),
        n("captions",         hasCaptions   ? "complete" : hasTimeline ? "ready" : "blocked", "Captions",      "caption_designer"),
        n("audio_mix",        hasAudioTrack ? "complete"  : hasTimeline ? "ready" : "blocked", "Audio Mix",   "sound_designer"),
        n("watermark",        "complete",                                                 "Watermark",         "render_engineer"),
        n("render",           hasRenderDone ? "complete" : hasTimeline ? "ready" : "blocked", "Render",        "render_engineer"),
        n("qa",               "ready",                                                    "QA",                "qa_supervisor"),
        n("delivery_pack",    deliveryNodeStatus(db),                                    "Delivery Pack",     "delivery"),
      ]);
    }

    case "workflow_edges_list": return r([]);
    case "update_workflow_node_status": return r(undefined);

    // ---- snapshots / health ----
    case "create_project_snapshot": return r(`snap-mock-${Date.now()}`);
    case "list_project_snapshots":  return r([]);
    case "record_health_check":     return r(`hc-mock-${Date.now()}`);

    // ---- self-heal / Phase B ----
    case "diagnose_project": {
      const hcId = `hc-diag-${Date.now()}`;
      const now = new Date().toISOString();
      const issues = [
        { category: "folder",  kind: "missing_folder",    severity: "warning", fixable: true,  target_id: null,             detail: "Required folder missing: logs" },
        { category: "caption", kind: "caption_overflow",   severity: "warning", fixable: true,  target_id: "cap_overflow_1", detail: "Caption ends at 25.00s but timeline duration is 19.00s" },
        { category: "render",  kind: "stuck_render",       severity: "error",   fixable: true,  target_id: "r_mock_stuck_1", detail: "Render job r_mock_stuck_1 has been running for >30 minutes" },
      ];
      const reportId = `rep-diag-${Date.now()}`;
      const healReport = {
        id: reportId, project_id: "last_fare_ep1", trigger: "/diagnose",
        issues_found: issues.length, issues_fixed: 0, issues_skipped: 0,
        report_json: JSON.stringify(issues), snapshot_id: null, created_at: now,
      };
      db.healReports = [healReport, ...db.healReports];
      db.healthChecks = [{ id: hcId, db_connected: 1, ffmpeg_found: 0, ffprobe_found: 0, storage_mb: null, db_size_kb: 12, checked_at: now }, ...db.healthChecks];
      return r({ project_id: "last_fare_ep1", health_check_id: hcId, report_id: reportId, issues, total: issues.length, fixable: issues.length });
    }
    case "self_heal_project": {
      const snapshotId = `snap-heal-${Date.now()}`;
      const now = new Date().toISOString();
      const repairs = [
        { kind: "create_folder",      target_id: null,             detail: "Created folder: logs",                              status: "fixed"   },
        { kind: "clamp_caption",      target_id: "cap_overflow_1", detail: "Clamped caption cap_overflow_1 end to 19.00s",      status: "fixed"   },
        { kind: "reset_stuck_render", target_id: "r_mock_stuck_1", detail: "Reset stuck render job r_mock_stuck_1 → failed",    status: "fixed"   },
      ];
      const reportId = `rep-heal-${Date.now()}`;
      const healReport = {
        id: reportId, project_id: "last_fare_ep1", trigger: "/self-heal",
        issues_found: 3, issues_fixed: 3, issues_skipped: 0,
        report_json: JSON.stringify(repairs), snapshot_id: snapshotId, created_at: now,
      };
      db.healReports = [healReport, ...db.healReports];
      return r({ project_id: "last_fare_ep1", snapshot_id: snapshotId, report_id: reportId, fixed: 3, skipped: 0, failed: 0, repairs });
    }
    case "scan_asset_health": {
      const now = new Date().toISOString();
      db.assetHealthRows = db.assets.map((a, i) => ({
        id: `ah-${i}`, asset_id: a.id, project_id: "last_fare_ep1",
        file_exists: 0, size_bytes: null,
        is_orphaned: db.shots.some((s) => s.clip_id === a.id) ? 0 : 1,
        has_duplicate: 0, ffprobe_ok: null,
        issue: "file_missing", checked_at: now,
      }));
      return r(db.assetHealthRows);
    }
    case "list_self_heal_reports": return r(db.healReports);
    case "list_health_checks":     return r(db.healthChecks);

    // ---- QA autofix (Phase C) ----
    case "qa_autofix_project": {
      const snapshotId = `snap-autofix-${Date.now()}`;
      const now = new Date().toISOString();
      const reportId = `rep-autofix-${Date.now()}`;
      const fixes = [
        { kind: "create_process_note",        check_id: null,    detail: "Created process note placeholder at logs/process_note.txt",                        status: "fixed",          reason: null },
        { kind: "create_prompt_log",           check_id: null,    detail: "Created prompt log placeholder at logs/prompt_log.txt",                            status: "fixed",          reason: null },
        { kind: "create_delivery_placeholder", check_id: null,    detail: "Created delivery pack placeholder at exports/delivery_pack_placeholder.txt",        status: "fixed",          reason: null },
        { kind: "regenerate_srt",              check_id: "caps",  detail: "Regenerated SRT from 3 caption(s) → captions/export.srt",                          status: "fixed",          reason: null },
        { kind: "fix_watermark",               check_id: "wm",    detail: "Watermark already present in timeline",                                             status: "skipped",        reason: "watermark already configured" },
        { kind: "skip_simulated_render",       check_id: "final", detail: "Check 'final' requires a real FFmpeg render — autofix not possible",                status: "requires_manual", reason: "Run a Final Submission render with FFmpeg to pass render checks" },
        { kind: "skip_drive_delivery",         check_id: "drive", detail: "Drive OAuth is not configured — Drive delivery autofix unavailable",                status: "requires_manual", reason: "Configure Google Drive OAuth in the Google Integration module" },
      ];
      const fixed = fixes.filter((f) => f.status === "fixed").length;
      const skipped = fixes.filter((f) => f.status === "skipped").length;
      const requires_manual = fixes.filter((f) => f.status === "requires_manual").length;
      const report = { project_id: "last_fare_ep1", snapshot_id: snapshotId, report_id: reportId, fixed, skipped, requires_manual, fixes };
      db.qaAutofixReports = [report, ...db.qaAutofixReports];
      log("ok", "qa_autofix", "qa.autofix", `QA autofix: ${fixed} fixed, ${skipped} skipped, ${requires_manual} requires_manual`);
      return r(report);
    }

    // ---- Security audit (Phase C + D) ----
    case "audit_security": {
      const auditId = `sec-${Date.now()}`;
      const findings = [
        { check: "key_not_in_command_logs",          passed: true, severity: "info", detail: "No API key pattern found in command_logs",               fix_suggestion: null },
        { check: "key_not_in_agent_runs",            passed: true, severity: "info", detail: "No API key pattern found in agent_runs",                 fix_suggestion: null },
        { check: "key_not_in_render_jobs",           passed: true, severity: "info", detail: "No API key pattern found in render_jobs",                fix_suggestion: null },
        { check: "env_key_absent",                   passed: true, severity: "info", detail: "GEMINI_API_KEY env var not set (key in Keychain)",        fix_suggestion: null },
        { check: "drive_tokens_absent",              passed: true, severity: "info", detail: "No raw OAuth tokens found in delivery_packs",             fix_suggestion: null },
        { check: "key_not_in_qa_checks",             passed: true, severity: "info", detail: "No API key pattern found in qa_checks",                  fix_suggestion: null },
        { check: "drive_token_not_in_command_logs",  passed: true, severity: "info", detail: "No Drive access token pattern found in command_logs",     fix_suggestion: null },
        { check: "drive_token_not_in_delivery_packs",passed: true, severity: "info", detail: "No Drive token pattern found in delivery_packs",          fix_suggestion: null },
        { check: "drive_oauth_meta_clean",           passed: true, severity: "info", detail: "drive_oauth_meta contains no token data (email/scopes only)", fix_suggestion: null },
      ];
      const checks_passed = findings.filter((f) => f.passed).length;
      const result = { audit_id: auditId, passed: true, checks_total: findings.length, checks_passed, findings };
      db.securityAudits = [{ ...result, created_at: new Date().toISOString() }, ...db.securityAudits];
      log("ok", "audit_security", "audit.security", `Security audit: ${checks_passed}/${findings.length} checks passed`);
      return r(result);
    }

    // ---- Cost audit (Phase C) ----
    case "audit_cost": {
      const auditId = `cost-${Date.now()}`;
      const result = {
        audit_id: auditId,
        project_id: "last_fare_ep1",
        estimated_credits: 38,
        confirmed_credits: 312,
        failed_credits: 0,
        budget_credits: 1000,
        remaining_budget: 688,
        regen_count: 0,
        route_distribution: [
          { route: "veo",   count: 10, estimated_credits: 60 },
          { route: "image", count: 2,  estimated_credits: 2  },
        ],
        high_risk_actions: [],
        recommendations: ["No quota events logged yet — run generation to start tracking"],
      };
      db.costAuditLogs = [result, ...db.costAuditLogs];
      log("info", "audit_cost", "audit.cost", `Cost audit: confirmed=312, estimated=38, budget=1000, remaining=688`);
      return r(result);
    }

    // ---- Delivery pack (Phase D) ----
    case "build_delivery_pack": {
      const packId = `pack-${Date.now()}`;
      const version = `v${String(db.deliveryPacks.length + 1).padStart(3, "0")}`;
      const now = new Date().toISOString();
      const files = [
        { filename: "final.mp4",             present: false, size_bytes: null },
        { filename: "captions.srt",          present: true,  size_bytes: 512 },
        { filename: "process_note.md",       present: true,  size_bytes: 128 },
        { filename: "prompt_log.md",         present: true,  size_bytes: 256 },
        { filename: "shot_list.json",        present: true,  size_bytes: 2048 },
        { filename: "qa_report.json",        present: true,  size_bytes: 1024 },
        { filename: "security_audit.json",   present: true,  size_bytes: 896 },
        { filename: "cost_audit.json",       present: true,  size_bytes: 640 },
        { filename: "render_metadata.json",  present: true,  size_bytes: 320 },
        { filename: "submission_readme.md",  present: true,  size_bytes: 768 },
      ];
      const pack = {
        pack_id: packId, project_id: "last_fare_ep1", version,
        local_path: `~/CinemaOS/projects/last_fare_ep1/delivery/delivery_${version}`,
        files, created_at: now,
        drive_upload_status: "none", drive_folder_id: null, share_link: null, verified_at: null,
      };
      db.deliveryPacks = [pack, ...db.deliveryPacks];
      log("ok", "delivery", "delivery.build", `Delivery pack ${version} built: 9/10 files present`);
      return r(pack);
    }
    case "open_delivery_folder": {
      const latest = db.deliveryPacks[0];
      if (!latest) return r(undefined);
      log("info", "delivery", "delivery.open", `Opened delivery folder: ${latest.local_path}`);
      return r(latest.local_path);
    }
    case "list_delivery_packs":
      return r(db.deliveryPacks.map((p: any) => ({
        id: p.pack_id, project_id: p.project_id, version: p.version,
        local_path: p.local_path, drive_upload_status: p.drive_upload_status,
        drive_folder_id: p.drive_folder_id, share_link: p.share_link,
        verified_at: p.verified_at, created_at: p.created_at,
      })));
    case "get_delivery_status":
      return r(db.deliveryPacks[0] ?? null);

    // ---- Drive OAuth (Phase D) ----
    case "drive_oauth_start":
      return r({ auth_url: "https://accounts.google.com/mock-consent", state_token: "mock-state" });
    case "drive_oauth_callback": {
      const now = new Date().toISOString();
      db.driveOAuthMeta = { connected: true, email: "director@cinemaos.test", scopes: ["https://www.googleapis.com/auth/drive.file"], connected_at: now };
      log("ok", "drive", "drive.oauth.connected", "Drive OAuth connected — email: director@cinemaos.test");
      return r({ connected: true, email: "director@cinemaos.test", scopes: ["https://www.googleapis.com/auth/drive.file"], connected_at: now, last_upload_status: null });
    }
    case "drive_oauth_status": {
      if (!db.driveOAuthMeta) {
        return r({ connected: false, email: null, scopes: [], connected_at: null, last_upload_status: null });
      }
      const lastUpload = db.deliveryPacks.find((p: any) => p.drive_upload_status !== "none");
      return r({ ...db.driveOAuthMeta, last_upload_status: lastUpload?.drive_upload_status ?? null });
    }
    case "drive_oauth_disconnect": {
      db.driveOAuthMeta = null;
      log("info", "drive", "drive.oauth.disconnected", "Drive OAuth disconnected");
      return r({ connected: false, email: null, scopes: [], connected_at: null, last_upload_status: null });
    }
    case "drive_create_project_folder": {
      log("ok", "drive", "drive.folder", "Created Drive folder [id redacted]");
      return r("mock-folder-id");
    }
    case "drive_upload_delivery_pack": {
      const packId = (args as any)?.packId as string;
      const pack = db.deliveryPacks.find((p: any) => p.pack_id === packId);
      if (pack) {
        pack.drive_upload_status = "done";
        pack.drive_folder_id = "mock-folder-id";
      }
      log("ok", "drive", "drive.upload", "Drive upload done: 9/10 files");
      return r({ pack_id: packId, folder_id: "mock-folder-id", files_uploaded: 9, share_link: null, status: "done" });
    }
    case "drive_verify_upload": {
      const packId = (args as any)?.packId as string;
      const now = new Date().toISOString();
      const pack = db.deliveryPacks.find((p: any) => p.pack_id === packId);
      if (pack) { pack.drive_upload_status = "done"; pack.verified_at = now; }
      log("ok", "drive", "drive.verify", "Drive upload verified: 9/10 files");
      return r({ verified: true, files_found: 9, files_missing: ["final.mp4"] });
    }
    case "drive_get_share_link": {
      const packId = (args as any)?.packId as string;
      const shareLink = "https://drive.google.com/drive/folders/mock-share-link";
      const pack = db.deliveryPacks.find((p: any) => p.pack_id === packId);
      if (pack) { pack.share_link = shareLink; }
      log("ok", "drive", "drive.share", "Drive share link created [URL not logged]");
      return r(shareLink);
    }

    // ---- Debug bundle + live acceptance probes (Phase E) ----
    case "export_debug_bundle": {
      const bundlePath = `~/CinemaOS/debug/debug_mock_${Date.now()}`;
      const tableCounts: Record<string, number> = {
        projects: 1, scenes: db.scenes?.length ?? 3, shots: 12, assets: 12,
        timeline_items: 12, captions: 12, render_jobs: 1, qa_checks: 7,
        agent_runs: db.agentRuns?.length ?? 0, workflow_nodes: 20,
        delivery_packs: db.deliveryPacks.length, command_logs: db.logs.length,
        quota_events: 0, security_audits: db.securityAudits?.length ?? 0,
      };
      const envVersions: Record<string, string> = {
        cinemaos_version: "0.5.0", rust: "1.87.0", os: "macos", arch: "aarch64",
        tauri: "2.x", db_mode: "SQLite WAL", keychain_service: "com.cinemaos.native",
      };
      const included = [
        "app_logs.json", "table_counts.json", "qa_report.json",
        "security_audit.json", "cost_audit.json", "workflow_nodes.json",
        "delivery_status.json", "env_versions.json", "REDACTION_NOTE.txt",
      ];
      log("ok", "debug", "debug.bundle", `Debug bundle exported: ${bundlePath} (${included.length} sections)`);
      return r({ bundle_path: bundlePath, included, table_counts: tableCounts, env_versions: envVersions });
    }

    case "live_gemini_check":
      return r({
        ready: mockGeminiKey !== null,
        requires_confirm: true,
        blockers: mockGeminiKey ? [] : ["Gemini key not saved in macOS Keychain"],
        description: "Run: npm run live:gemini -- --confirm",
      });

    case "live_drive_check":
      return r({
        ready: db.driveOAuthMeta !== null,
        requires_confirm: true,
        blockers: db.driveOAuthMeta ? [] : ["Drive not connected — use Delivery Center → Connect Drive first"],
        description: "Run: npm run live:drive -- --confirm",
      });

    // ---- Native packaging + first-run diagnostics (Phase F) ----
    case "first_run_diagnostics":
      return r({
        build_mode: "dev",
        db_path: "~/CinemaOS/cinemaos.db",
        db_connected: true,
        migrations_applied: 5,
        storage_root: "~/CinemaOS",
        projects_folder_writable: true,
        delivery_folder_writable: true,
        debug_folder_writable: true,
        ffmpeg_found: false,
        ffprobe_found: false,
        ffmpeg_path: null,
        ffprobe_path: null,
        keychain_reachable: true,
        gemini_key_present: mockGeminiKey !== null,
        drive_connected: db.driveOAuthMeta !== null,
        last_delivery_version: db.deliveryPacks[0]?.version ?? null,
        debug_bundle_dir: "~/CinemaOS/debug",
      });

    // ---- AI workflow authoring (Phase J) ----
    case "generate_scene_plan_draft":
    case "generate_prompt_pack_draft":
    case "generate_character_bible_draft":
    case "generate_location_bible_draft":
    case "generate_qa_suggestions_draft": {
      if (!args?.confirm) {
        return Promise.reject({ kind: "confirm_required", message: `${cmd} requires confirm=true` });
      }
      const typeMap: Record<string, string> = {
        generate_scene_plan_draft:      "scene_plan",
        generate_prompt_pack_draft:     "prompt_pack",
        generate_character_bible_draft: "character_bible",
        generate_location_bible_draft:  "location_bible",
        generate_qa_suggestions_draft:  "qa_suggestions",
      };
      const artifactType = typeMap[cmd];
      const brief = (args?.brief as string) ?? "";
      const mockContent = mockDraftContent(artifactType);
      const id = `draft-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      const now = new Date().toISOString();
      const title = brief
        ? `${artifactType.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())} — ${brief.slice(0, 50)}`
        : artifactType.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
      const draft = {
        id, created_at: now, updated_at: now,
        project_id: (args?.projectId as string) ?? "last_fare_ep1",
        artifact_type: artifactType, source_route: "gemini_text",
        model: "gemini-2.0-flash", title, status: "draft",
        schema_version: "1.0",
        content_json: JSON.stringify(mockContent),
        validation_errors_json: "[]",
        prompt_hash: null, source_context_hash: null,
        committed_at: null, committed_by: "user", notes: null,
      };
      mockAIDrafts.unshift(draft);
      log("info", "ai_drafts", cmd, `${cmd} draft stored id=${id} type=${artifactType}`);
      return r({
        id, artifact_type: artifactType, title, status: "draft",
        validation_errors: [], model: "gemini-2.0-flash",
        tokens_estimated: Math.max(1, Math.floor(brief.length / 4)),
      });
    }

    case "list_ai_draft_artifacts":
      return r(mockAIDrafts.filter(
        (d) => d.project_id === ((args?.projectId as string) ?? "last_fare_ep1")
      ));

    case "get_ai_draft_artifact": {
      const draft = mockAIDrafts.find((d) => d.id === args?.id);
      if (!draft) return Promise.reject({ kind: "not_found", message: `draft ${args?.id} not found` });
      return r(draft);
    }

    case "approve_ai_draft_artifact": {
      if (!args?.confirm) return Promise.reject({ kind: "confirm_required", message: "approve requires confirm=true" });
      const draft = mockAIDrafts.find((d) => d.id === args?.id);
      if (!draft) return Promise.reject({ kind: "not_found", message: `draft ${args?.id} not found` });
      if (draft.status !== "draft") return Promise.reject({ kind: "invalid", message: `draft ${args?.id} is not in draft status` });
      draft.status = "approved";
      draft.updated_at = new Date().toISOString();
      log("info", "ai_drafts", "approve_ai_draft_artifact", `draft ${args?.id} approved`);
      return r(draft);
    }

    case "reject_ai_draft_artifact": {
      if (!args?.confirm) return Promise.reject({ kind: "confirm_required", message: "reject requires confirm=true" });
      const draft = mockAIDrafts.find((d) => d.id === args?.id);
      if (!draft) return Promise.reject({ kind: "not_found", message: `draft ${args?.id} not found` });
      if (draft.status === "rejected" || draft.status === "committed") {
        return Promise.reject({ kind: "invalid", message: `draft ${args?.id} is already ${draft.status}` });
      }
      draft.status = "rejected";
      draft.notes = (args?.reason as string) ?? null;
      draft.updated_at = new Date().toISOString();
      log("info", "ai_drafts", "reject_ai_draft_artifact", `draft ${args?.id} rejected`);
      return r(draft);
    }

    case "commit_ai_draft_artifact": {
      if (!args?.confirm) return Promise.reject({ kind: "confirm_required", message: "commit requires confirm=true" });
      const draft = mockAIDrafts.find((d) => d.id === args?.id);
      if (!draft) return Promise.reject({ kind: "not_found", message: `draft ${args?.id} not found` });
      if (draft.status !== "approved") {
        return Promise.reject({ kind: "invalid", message: `draft ${args?.id} has status '${draft.status}'; commit requires 'approved'` });
      }
      if (draft.artifact_type === "qa_suggestions") {
        return Promise.reject({ kind: "other", message: "commit not yet implemented for qa_suggestions artifacts — review suggestions manually" });
      }
      draft.status = "committed";
      draft.committed_at = new Date().toISOString();
      draft.updated_at = new Date().toISOString();
      const rowsCreated = countDraftRows(draft);
      log("ok", "ai_drafts", "commit_ai_draft_artifact", `draft ${args?.id} committed rows=${rowsCreated}`);
      return r({
        id: draft.id, artifact_type: draft.artifact_type,
        committed: true, rows_created: rowsCreated,
        message: `Committed ${rowsCreated} row(s)`,
      });
    }

    // ---- Gated generation (Phase I) ----
    case "generate_text_gated": {
      if (!args?.confirm) {
        return Promise.reject({ kind: "confirm_required", message: "generate_text_gated requires confirm=true" });
      }
      const prompt = (args?.prompt as string) ?? "";
      const model = (args?.model as string) ?? "gemini-2.0-flash";
      const tokens_estimated = Math.max(1, Math.floor(prompt.length / 4));
      log("info", "gen_gated", "generate_text_gated", `generate_text_gated ok model=${model} tokens_est=${tokens_estimated}`);
      return r({
        ok: true,
        text: `[mock] Gemini text response to: "${prompt.slice(0, 60)}${prompt.length > 60 ? "…" : ""}"`,
        model,
        route: "gemini_text",
        tokens_estimated,
        retry_suggested: false,
      });
    }
    case "generate_structured_json_gated": {
      if (!args?.confirm) {
        return Promise.reject({ kind: "confirm_required", message: "generate_structured_json_gated requires confirm=true" });
      }
      const prompt = (args?.prompt as string) ?? "";
      const schema = args?.schema as Record<string, unknown> | undefined;
      const model = (args?.model as string) ?? "gemini-2.0-flash";
      const tokens_estimated = Math.max(1, Math.floor(prompt.length / 4));
      // Return a minimal object matching the schema if it's an object type
      const mockValue = (schema?.type === "object" && schema?.properties)
        ? Object.fromEntries(
            Object.keys(schema.properties as Record<string, unknown>).map((k) => [k, `mock_${k}`])
          )
        : { result: "mock structured response" };
      log("info", "gen_gated", "generate_structured_json_gated", `generate_structured_json_gated ok model=${model} tokens_est=${tokens_estimated}`);
      return r({
        ok: true,
        value: mockValue,
        model,
        route: "gemini_text",
        tokens_estimated,
        validation_errors: [],
        retry_suggested: false,
      });
    }

    // ---- Gemini capability discovery (Phase H) ----
    case "discover_gemini_capabilities": {
      if (!args?.confirm) {
        return Promise.reject({ kind: "confirm_required", message: "discover_gemini_capabilities requires confirm=true" });
      }
      const mockCaps = mockCapabilities();
      return r(mockCaps);
    }
    case "get_gemini_capabilities":
      return r(mockGeminiKey ? mockCapabilities() : null);

    // ---- AI draft review + versioning (Phase K) ----

    case "list_ai_draft_versions": {
      const draftId = args?.draftId as string;
      let versions = mockAIDraftVersions.filter((v) => v.draft_id === draftId);
      if (versions.length === 0) {
        const draft = mockAIDrafts.find((d) => d.id === draftId);
        if (draft) {
          const v1: Record<string, unknown> = {
            id: `v1_${draftId}`, created_at: draft.created_at,
            draft_id: draftId, version_number: 1, source: "generated",
            content_json: draft.content_json, validation_errors_json: "[]",
            content_hash: mockSimpleHash(draft.content_json as string),
            notes: null, created_by: "system",
          };
          mockAIDraftVersions.push(v1);
          versions = [v1];
        }
      }
      return r([...versions].sort((a, b) => (a.version_number as number) - (b.version_number as number)));
    }

    case "get_ai_draft_version": {
      const v = mockAIDraftVersions.find((v) => v.id === args?.id);
      if (!v) return Promise.reject({ kind: "not_found", message: `version ${args?.id} not found` });
      return r(v);
    }

    case "create_ai_draft_version": {
      if (!args?.confirm) return Promise.reject({ kind: "confirm_required", message: "create_ai_draft_version requires confirm=true" });
      const draftId = args.draftId as string;
      const draft = mockAIDrafts.find((d) => d.id === draftId);
      if (!draft) return Promise.reject({ kind: "not_found", message: `draft ${draftId} not found` });
      const existing = mockAIDraftVersions.filter((v) => v.draft_id === draftId);
      const nextNum = existing.length === 0 ? 2 : Math.max(...existing.map((v) => v.version_number as number)) + 1;
      const contentJson = args.contentJson as string;
      const newVersion: Record<string, unknown> = {
        id: `v${nextNum}_${draftId}`, created_at: new Date().toISOString(),
        draft_id: draftId, version_number: nextNum, source: "edited",
        content_json: contentJson, validation_errors_json: "[]",
        content_hash: mockSimpleHash(contentJson),
        notes: (args.notes as string) ?? null, created_by: "user",
      };
      if (existing.length === 0) {
        const v1: Record<string, unknown> = {
          id: `v1_${draftId}`, created_at: draft.created_at,
          draft_id: draftId, version_number: 1, source: "generated",
          content_json: draft.content_json, validation_errors_json: "[]",
          content_hash: mockSimpleHash(draft.content_json as string),
          notes: null, created_by: "system",
        };
        mockAIDraftVersions.push(v1);
      }
      mockAIDraftVersions.push(newVersion);
      draft.content_json = contentJson;
      draft.updated_at = new Date().toISOString();
      mockAIDraftReviewEvents.push({
        id: `evt_edit_${Date.now()}`, created_at: new Date().toISOString(),
        draft_id: draftId, event_type: "edited",
        from_status: null, to_status: null,
        message: (args.notes as string) ?? "version created",
        actor: "user", metadata_json: "{}",
      });
      return r(newVersion);
    }

    case "rollback_ai_draft_to_version": {
      if (!args?.confirm) return Promise.reject({ kind: "confirm_required", message: "rollback requires confirm=true" });
      const draftId = args.draftId as string;
      const sourceVersion = mockAIDraftVersions.find((v) => v.id === args.versionId && v.draft_id === draftId);
      if (!sourceVersion) return Promise.reject({ kind: "not_found", message: `version ${args.versionId} not found` });
      const draft = mockAIDrafts.find((d) => d.id === draftId);
      if (!draft) return Promise.reject({ kind: "not_found", message: `draft ${draftId} not found` });
      const existing = mockAIDraftVersions.filter((v) => v.draft_id === draftId);
      const nextNum = Math.max(...existing.map((v) => v.version_number as number)) + 1;
      const rollbackNote = `Rolled back to version ${sourceVersion.version_number}`;
      const newVersion: Record<string, unknown> = {
        id: `v${nextNum}_${draftId}`, created_at: new Date().toISOString(),
        draft_id: draftId, version_number: nextNum, source: "rollback",
        content_json: sourceVersion.content_json, validation_errors_json: sourceVersion.validation_errors_json,
        content_hash: mockSimpleHash(sourceVersion.content_json as string),
        notes: rollbackNote, created_by: "user",
      };
      mockAIDraftVersions.push(newVersion);
      draft.content_json = sourceVersion.content_json;
      draft.updated_at = new Date().toISOString();
      mockAIDraftReviewEvents.push({
        id: `evt_rb_${Date.now()}`, created_at: new Date().toISOString(),
        draft_id: draftId, event_type: "rollback",
        from_status: null, to_status: null, message: rollbackNote,
        actor: "user", metadata_json: JSON.stringify({ source_version_id: args.versionId }),
      });
      return r(newVersion);
    }

    case "fork_ai_draft_artifact": {
      if (!args?.confirm) return Promise.reject({ kind: "confirm_required", message: "fork requires confirm=true" });
      const sourceDraft = mockAIDrafts.find((d) => d.id === args.draftId);
      if (!sourceDraft) return Promise.reject({ kind: "not_found", message: `draft ${args.draftId} not found` });
      const newId = `fork_${Date.now()}`;
      const newTitle = (args.title as string) ?? `Fork of ${sourceDraft.title}`;
      const now = new Date().toISOString();
      const forked: Record<string, unknown> = {
        ...sourceDraft, id: newId, title: newTitle, status: "draft",
        created_at: now, updated_at: now, committed_at: null,
        notes: `Forked from ${args.draftId}`,
      };
      mockAIDrafts.unshift(forked);
      mockAIDraftVersions.push({
        id: `v1_${newId}`, created_at: now, draft_id: newId, version_number: 1,
        source: "forked", content_json: sourceDraft.content_json,
        validation_errors_json: "[]",
        content_hash: mockSimpleHash(sourceDraft.content_json as string),
        notes: `Forked from ${args.draftId}`, created_by: "user",
      });
      mockAIDraftReviewEvents.push(
        { id: `evt_f1_${Date.now()}`, created_at: now, draft_id: args.draftId as string, event_type: "forked", from_status: null, to_status: null, message: `Forked to ${newId}`, actor: "user", metadata_json: `{"new_draft_id":"${newId}"}` },
        { id: `evt_f2_${Date.now() + 1}`, created_at: now, draft_id: newId, event_type: "created", from_status: null, to_status: "draft", message: `Forked from ${args.draftId}`, actor: "user", metadata_json: `{"source_draft_id":"${args.draftId}"}` }
      );
      return r(forked);
    }

    case "duplicate_ai_draft_artifact": {
      if (!args?.confirm) return Promise.reject({ kind: "confirm_required", message: "duplicate requires confirm=true" });
      const sourceDraft = mockAIDrafts.find((d) => d.id === args.draftId);
      if (!sourceDraft) return Promise.reject({ kind: "not_found", message: `draft ${args.draftId} not found` });
      const newId = `dup_${Date.now()}`;
      const now = new Date().toISOString();
      const duped: Record<string, unknown> = {
        ...sourceDraft, id: newId, title: `Copy of ${sourceDraft.title}`, status: "draft",
        created_at: now, updated_at: now, committed_at: null,
        notes: `Duplicated from ${args.draftId}`,
      };
      mockAIDrafts.unshift(duped);
      mockAIDraftVersions.push({
        id: `v1_${newId}`, created_at: now, draft_id: newId, version_number: 1,
        source: "forked", content_json: sourceDraft.content_json,
        validation_errors_json: "[]",
        content_hash: mockSimpleHash(sourceDraft.content_json as string),
        notes: `Duplicated from ${args.draftId}`, created_by: "user",
      });
      mockAIDraftReviewEvents.push({
        id: `evt_dup_${Date.now()}`, created_at: now, draft_id: newId,
        event_type: "created", from_status: null, to_status: "draft",
        message: `Duplicated from ${args.draftId}`, actor: "user",
        metadata_json: `{"source_draft_id":"${args.draftId}"}`,
      });
      return r(duped);
    }

    case "add_ai_draft_review_note": {
      if (!args?.confirm) return Promise.reject({ kind: "confirm_required", message: "add_ai_draft_review_note requires confirm=true" });
      const draft = mockAIDrafts.find((d) => d.id === args.draftId);
      if (!draft) return Promise.reject({ kind: "not_found", message: `draft ${args.draftId} not found` });
      const event: Record<string, unknown> = {
        id: `evt_note_${Date.now()}`, created_at: new Date().toISOString(),
        draft_id: args.draftId, event_type: "note_added",
        from_status: null, to_status: null,
        message: args.note as string, actor: "user", metadata_json: "{}",
      };
      mockAIDraftReviewEvents.push(event);
      return r(event);
    }

    case "list_ai_draft_review_events":
      return r(
        mockAIDraftReviewEvents
          .filter((e) => e.draft_id === args?.draftId)
          .sort((a, b) => String(a.created_at).localeCompare(String(b.created_at)))
      );

    case "diff_ai_draft_versions": {
      const left = mockAIDraftVersions.find((v) => v.id === args?.leftVersionId && v.draft_id === args?.draftId);
      const right = mockAIDraftVersions.find((v) => v.id === args?.rightVersionId && v.draft_id === args?.draftId);
      if (!left) return Promise.reject({ kind: "not_found", message: `left version ${args?.leftVersionId} not found` });
      if (!right) return Promise.reject({ kind: "not_found", message: `right version ${args?.rightVersionId} not found` });
      const rows = mockDiffJson(
        JSON.parse(left.content_json as string),
        JSON.parse(right.content_json as string),
        ""
      );
      const truncated = rows.length >= 500;
      return r({
        left_version_id: args?.leftVersionId, right_version_id: args?.rightVersionId,
        total_rows: rows.length, truncated, rows: rows.slice(0, 500),
      });
    }

    case "preview_ai_draft_commit": {
      const draft = mockAIDrafts.find((d) => d.id === args?.draftId);
      if (!draft) return Promise.reject({ kind: "not_found", message: `draft ${args?.draftId} not found` });
      const blockers: string[] = [];
      let canCommit = true;
      if (draft.status !== "approved") { canCommit = false; blockers.push(`status must be 'approved' (current: '${draft.status}')`); }
      let content: Record<string, unknown> = {};
      try { content = JSON.parse(draft.content_json as string); } catch { /* ignore */ }
      const rowsMap: Record<string, string[]> = {
        scene_plan: ["scenes"], prompt_pack: ["prompt_events"],
        character_bible: ["characters"], location_bible: ["locations"],
      };
      const countMap: Record<string, () => number> = {
        scene_plan: () => (content.scenes as unknown[] ?? []).length,
        prompt_pack: () => (content.prompts as unknown[] ?? []).length,
        character_bible: () => (content.characters as unknown[] ?? []).length,
        location_bible: () => (content.locations as unknown[] ?? []).length,
      };
      const at = draft.artifact_type as string;
      if (at === "qa_suggestions") { canCommit = false; blockers.push("qa_suggestions commit not yet implemented"); }
      const rowCount = countMap[at]?.() ?? 0;
      const targetTables = rowsMap[at] ?? [];
      const summary = canCommit
        ? `Ready to commit: ${rowCount} row(s) → [${targetTables.join(", ")}]`
        : `Cannot commit: ${blockers.length} blocker(s)`;
      return r({
        artifact_type: at, status: draft.status, can_commit: canCommit,
        blockers, rows_that_would_be_created: rowCount,
        target_tables: targetTables, summary,
      });
    }

    // ---- Safe Commit Orchestrator (Phase L) ----

    case "plan_ai_draft_commit": {
      const draft = mockAIDrafts.find((d) => d.id === args?.draftId);
      if (!draft) return Promise.reject({ kind: "not_found", message: `draft ${args?.draftId} not found` });
      const at = draft.artifact_type as string;
      const content: Record<string, unknown> = (() => { try { return JSON.parse(draft.content_json as string) as Record<string, unknown>; } catch { return {}; } })();
      const blockers: string[] = [];
      const warnings: string[] = [];
      if (draft.status !== "approved") blockers.push(`Draft status is '${draft.status}'; must be 'approved'`);
      if (at === "qa_suggestions") blockers.push("qa_suggestions requires manual review; commit not implemented");
      const ops: Record<string, unknown>[] = [];
      const rowsMap: Record<string, string> = { scene_plan: "scenes", prompt_pack: "prompts", character_bible: "characters", location_bible: "locations" };
      const targetTable = rowsMap[at] ?? "";
      const items: unknown[] = (content[at === "scene_plan" ? "scenes" : at === "prompt_pack" ? "prompts" : at === "character_bible" ? "characters" : "locations"] as unknown[]) ?? [];
      if (!items.length && at !== "qa_suggestions") blockers.push(`${at} has no items to commit`);
      for (let i = 0; i < items.length; i++) {
        const item = items[i] as Record<string, unknown>;
        const opId = `op_${Date.now()}_${i}`;
        ops.push({ id: opId, commit_plan_id: "", op_index: i, operation_type: "insert", target_table: targetTable,
          target_id: `mock_${at}_${i}_${Date.now()}`, before_json: "{}", after_json: JSON.stringify(item), status: "pending",
          message: `Insert ${at} item ${i}` });
      }
      const planId = `plan_${Date.now()}`;
      const now = new Date().toISOString();
      const plan: Record<string, unknown> = {
        id: planId, created_at: now, draft_id: args?.draftId, project_id: draft.project_id,
        artifact_type: at, status: "planned", dry_run_json: JSON.stringify(ops),
        blockers_json: JSON.stringify(blockers.map((m) => ({ severity: "blocker", area: at, message: m, path: "/", suggested_fix: "" }))),
        warnings_json: JSON.stringify(warnings.map((m) => ({ severity: "warning", area: at, message: m, path: "/", suggested_fix: "" }))),
        rows_planned: ops.length, rows_applied: 0,
        target_tables_json: JSON.stringify(targetTable ? [targetTable] : []),
        snapshot_id: null, applied_at: null, reverted_at: null, actor: "user", notes: null,
      };
      ops.forEach((op) => { (op as Record<string, unknown>).commit_plan_id = planId; });
      mockCommitPlans.push(plan);
      mockCommitOperations.push(...ops);
      const conflicts = (JSON.parse(plan.blockers_json as string) as Record<string, unknown>[]).concat(
        JSON.parse(plan.warnings_json as string) as Record<string, unknown>[]
      );
      return r({ plan, operations: ops, conflicts });
    }

    case "get_ai_commit_plan": {
      const plan = mockCommitPlans.find((p) => p.id === args?.id);
      if (!plan) return Promise.reject({ kind: "not_found", message: `plan ${args?.id} not found` });
      const operations = mockCommitOperations.filter((o) => o.commit_plan_id === args?.id);
      const conflicts = (JSON.parse(plan.blockers_json as string) as Record<string, unknown>[]).concat(
        JSON.parse(plan.warnings_json as string) as Record<string, unknown>[]
      );
      return r({ plan, operations, conflicts });
    }

    case "list_ai_commit_plans":
      return r(mockCommitPlans.filter((p) => p.project_id === args?.projectId)
        .sort((a, b) => String(b.created_at).localeCompare(String(a.created_at))));

    case "apply_ai_commit_plan": {
      if (!args?.confirm) return Promise.reject({ kind: "confirm_required", message: "apply_ai_commit_plan requires confirm=true" });
      const plan = mockCommitPlans.find((p) => p.id === args?.planId);
      if (!plan) return Promise.reject({ kind: "not_found", message: `plan ${args?.planId} not found` });
      if (plan.status !== "planned") return Promise.reject({ kind: "invalid", message: `Plan status is '${plan.status}'; only 'planned' plans can be applied` });
      const blockers = JSON.parse(plan.blockers_json as string) as Record<string, unknown>[];
      if (blockers.length) return Promise.reject({ kind: "invalid", message: `Plan has ${blockers.length} blocker(s)` });
      const draft = mockAIDrafts.find((d) => d.id === plan.draft_id);
      if (!draft) return Promise.reject({ kind: "not_found", message: "draft not found" });
      if (draft.status !== "approved") return Promise.reject({ kind: "invalid", message: "Draft must be approved" });
      const now = new Date().toISOString();
      const snapId = `snap_${Date.now()}`;
      const undoId = `undo_${Date.now()}`;
      const ops = mockCommitOperations.filter((o) => o.commit_plan_id === plan.id);
      const undoInserts = ops.filter((o) => o.operation_type === "insert").map((o) => ({ table: o.target_table, id: o.target_id }));
      mockCommitSnapshots.push({ id: snapId, created_at: now, commit_plan_id: plan.id, project_id: plan.project_id,
        snapshot_json: "{}", row_count: ops.length, target_tables_json: plan.target_tables_json, actor: "system" });
      mockCommitUndoRecords.push({ id: undoId, created_at: now, commit_plan_id: plan.id, project_id: plan.project_id,
        undo_json: JSON.stringify({ inserts: undoInserts, updates: [] }), reverted_at: null, reverted_by: null, status: "available", notes: null });
      ops.forEach((op) => { (op as Record<string, unknown>).status = "applied"; });
      plan.status = "applied"; plan.applied_at = now; plan.snapshot_id = snapId; plan.rows_applied = ops.filter((o) => o.operation_type === "insert").length;
      draft.status = "committed"; draft.committed_at = now;
      mockAIDraftReviewEvents.push({ id: `evt_commit_${Date.now()}`, created_at: now, draft_id: plan.draft_id,
        event_type: "committed", from_status: "approved", to_status: "committed",
        message: `${plan.rows_applied} row(s) committed via plan ${plan.id}`, actor: "user",
        metadata_json: JSON.stringify({ plan_id: plan.id, rows_applied: plan.rows_applied }) });
      return r({ plan_id: plan.id, status: "applied", rows_applied: plan.rows_applied, snapshot_id: snapId, message: `${plan.rows_applied} row(s) applied successfully` });
    }

    case "revert_ai_commit_plan": {
      if (!args?.confirm) return Promise.reject({ kind: "confirm_required", message: "revert_ai_commit_plan requires confirm=true" });
      const plan = mockCommitPlans.find((p) => p.id === args?.planId);
      if (!plan) return Promise.reject({ kind: "not_found", message: `plan ${args?.planId} not found` });
      if (plan.status !== "applied") return Promise.reject({ kind: "invalid", message: `Plan status is '${plan.status}'; only 'applied' plans can be reverted` });
      const undo = mockCommitUndoRecords.find((u) => u.commit_plan_id === plan.id && u.status === "available");
      if (!undo) return Promise.reject({ kind: "not_found", message: "no available undo record" });
      const now = new Date().toISOString();
      const rowsReverted = (JSON.parse(undo.undo_json as string) as Record<string, unknown[]>).inserts?.length ?? 0;
      plan.status = "reverted"; plan.reverted_at = now;
      undo.status = "reverted"; undo.reverted_at = now; undo.reverted_by = "user";
      mockAIDraftReviewEvents.push({ id: `evt_revert_${Date.now()}`, created_at: now, draft_id: plan.draft_id,
        event_type: "rollback", from_status: "committed", to_status: "committed",
        message: `Plan ${plan.id} reverted; ${rowsReverted} row(s) removed`, actor: "user",
        metadata_json: JSON.stringify({ plan_id: plan.id, rows_reverted: rowsReverted }) });
      return r({ plan_id: plan.id, status: "reverted", rows_reverted: rowsReverted, message: `${rowsReverted} row(s) reverted successfully` });
    }

    case "get_ai_commit_snapshot": {
      const snap = mockCommitSnapshots.find((s) => s.id === args?.id);
      if (!snap) return Promise.reject({ kind: "not_found", message: `snapshot ${args?.id} not found` });
      return r(snap);
    }

    case "get_ai_commit_undo_record": {
      const undo = mockCommitUndoRecords.filter((u) => u.commit_plan_id === args?.planId)
        .sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)))[0];
      if (!undo) return Promise.reject({ kind: "not_found", message: `no undo record for plan ${args?.planId}` });
      return r(undo);
    }

    case "validate_ai_commit_plan": {
      const plan = mockCommitPlans.find((p) => p.id === args?.planId);
      if (!plan) return Promise.reject({ kind: "not_found", message: `plan ${args?.planId} not found` });
      const operations = mockCommitOperations.filter((o) => o.commit_plan_id === args?.planId);
      const conflicts = (JSON.parse(plan.blockers_json as string) as Record<string, unknown>[]).concat(
        JSON.parse(plan.warnings_json as string) as Record<string, unknown>[]
      );
      return r({ plan, operations, conflicts });
    }

    case "inspect_ai_commit_conflicts": {
      const draft = mockAIDrafts.find((d) => d.id === args?.draftId);
      if (!draft) return Promise.reject({ kind: "not_found", message: `draft ${args?.draftId} not found` });
      const at = draft.artifact_type as string;
      const conflicts: Record<string, unknown>[] = [];
      if (draft.status !== "approved") conflicts.push({ severity: "blocker", area: "draft_status", message: `Draft status is '${draft.status}'; must be 'approved'`, path: "/status", suggested_fix: "Approve the draft first" });
      if (at === "qa_suggestions") conflicts.push({ severity: "blocker", area: "qa_suggestions", message: "qa_suggestions requires manual review; commit not implemented", path: "/", suggested_fix: "Apply QA suggestions manually" });
      const content: Record<string, unknown> = (() => { try { return JSON.parse(draft.content_json as string) as Record<string, unknown>; } catch { return {}; } })();
      const keyMap: Record<string, string> = { scene_plan: "scenes", prompt_pack: "prompts", character_bible: "characters", location_bible: "locations" };
      const key = keyMap[at];
      if (key) {
        const items = (content[key] as unknown[]) ?? [];
        if (!Array.isArray(items) || items.length === 0) conflicts.push({ severity: "blocker", area: at, message: `${key} array is empty or missing`, path: `/${key}`, suggested_fix: "Add at least one item" });
      }
      return r({ draft_id: args?.draftId, artifact_type: at, conflicts, has_blockers: conflicts.some((c) => c.severity === "blocker"), has_warnings: conflicts.some((c) => c.severity === "warning") });
    }

    case "export_ai_commit_audit_pack": {
      const plan = mockCommitPlans.find((p) => p.id === args?.planId);
      if (!plan) return Promise.reject({ kind: "not_found", message: `plan ${args?.planId} not found` });
      const operations = mockCommitOperations.filter((o) => o.commit_plan_id === args?.planId);
      const snapshot = plan.snapshot_id ? mockCommitSnapshots.find((s) => s.id === plan.snapshot_id) ?? null : null;
      const undo_record = mockCommitUndoRecords.filter((u) => u.commit_plan_id === args?.planId)
        .sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)))[0] ?? null;
      return r({ plan_id: args?.planId, exported_at: new Date().toISOString(), plan, operations, snapshot, undo_record, redacted: true });
    }

    // ---- Phase M: Commit Intelligence + Plan Merge + Human Review Queue ----

    case "enqueue_ai_commit_plan": {
      const plan = mockCommitPlans.find((p) => p.id === args?.planId);
      if (!plan) return Promise.reject({ kind: "not_found", message: `plan ${args?.planId} not found` });
      const blockers: unknown[] = JSON.parse(String(plan.blockers_json ?? "[]"));
      const warnings: unknown[] = JSON.parse(String(plan.warnings_json ?? "[]"));
      const row = {
        id: "mq" + Date.now(), created_at: new Date().toISOString(), updated_at: new Date().toISOString(),
        project_id: plan.project_id, draft_id: plan.draft_id, plan_id: args?.planId,
        queue_status: blockers.length > 0 ? "blocked" : "pending",
        priority: args?.priority ?? "normal",
        reviewer: null, assigned_to: null, review_notes: null,
        blocker_count: blockers.length, warning_count: warnings.length,
        target_tables_json: plan.target_tables_json, due_at: null, actor: "user",
      };
      mockCommitQueue.push(row);
      return r(row);
    }

    case "list_ai_commit_review_queue":
      return r(mockCommitQueue.filter((q) => q.project_id === args?.projectId));

    case "update_ai_commit_queue_status": {
      const mutating = ["approved", "rejected", "blocked", "applied", "reverted"];
      if (mutating.includes(String(args?.status)) && !args?.confirm)
        return Promise.reject({ kind: "confirm_required", message: "update_ai_commit_queue_status requires confirm=true" });
      const row = mockCommitQueue.find((q) => q.id === args?.queueId);
      if (!row) return Promise.reject({ kind: "not_found", message: `queue row ${args?.queueId} not found` });
      const valid = ["pending","in_review","approved","rejected","applied","reverted","blocked"];
      if (!valid.includes(String(args?.status)))
        return Promise.reject({ kind: "invalid", message: `invalid queue_status '${args?.status}'` });
      row.queue_status = args?.status;
      row.updated_at = new Date().toISOString();
      if (args?.notes) row.review_notes = args.notes;
      return r(row);
    }

    case "compare_ai_commit_plans": {
      const left = mockCommitPlans.find((p) => p.id === args?.leftPlanId);
      const right = mockCommitPlans.find((p) => p.id === args?.rightPlanId);
      if (!left) return Promise.reject({ kind: "not_found", message: `plan ${args?.leftPlanId} not found` });
      if (!right) return Promise.reject({ kind: "not_found", message: `plan ${args?.rightPlanId} not found` });
      const leftTables = new Set(JSON.parse(String(left.target_tables_json ?? "[]")));
      const rightTables = new Set(JSON.parse(String(right.target_tables_json ?? "[]")));
      const shared = [...leftTables].filter((t) => rightTables.has(t));
      const conflicts: unknown[] = [];
      // Simple mock: if same tables touched, create a warning-level conflict
      if (shared.length > 0) {
        conflicts.push({ severity: "warning", area: String(shared[0]), message: `Both plans target ${String(shared[0])}`, path: `/${String(shared[0])}`, suggested_fix: "Use merge group" });
      }
      const relation = conflicts.some((c: any) => c.severity === "blocker") ? "conflicts_with" : shared.length > 0 ? "merge_candidate" : "depends_on";
      const link = { id: "lk" + Date.now(), created_at: new Date().toISOString(), project_id: String(left.project_id),
        source_plan_id: String(args?.leftPlanId), target_plan_id: String(args?.rightPlanId),
        relation_type: relation, severity: conflicts.some((c: any) => c.severity === "blocker") ? "blocker" : shared.length > 0 ? "warning" : "info",
        message: `${conflicts.length} conflict(s)`, metadata_json: JSON.stringify({ shared_tables: shared }) };
      mockCommitPlanLinks.push(link);
      return r({ left_plan_id: args?.leftPlanId, right_plan_id: args?.rightPlanId, relation_type: relation,
        severity: link.severity, conflicts, shared_targets: shared.map((t) => `${t}/`),
        safe_to_apply_together: !conflicts.some((c: any) => c.severity === "blocker"),
        recommended_order: [String(args?.leftPlanId), String(args?.rightPlanId)] });
    }

    case "inspect_ai_commit_plan_links":
      return r(mockCommitPlanLinks.filter((l) => l.project_id === args?.projectId));

    case "generate_ai_commit_resolution_suggestions": {
      const plan = mockCommitPlans.find((p) => p.id === args?.planId);
      if (!plan) return Promise.reject({ kind: "not_found", message: `plan ${args?.planId} not found` });
      const blockers: any[] = JSON.parse(String(plan.blockers_json ?? "[]"));
      const warnings: any[] = JSON.parse(String(plan.warnings_json ?? "[]"));
      const all = [...blockers, ...warnings];
      const suggestions: unknown[] = [];
      if (all.length === 0) {
        const s = { id: "rs" + Date.now(), created_at: new Date().toISOString(), project_id: String(plan.project_id),
          draft_id: String(plan.draft_id), plan_id: String(args?.planId),
          conflict_path: "/", conflict_area: "plan", severity: "info",
          suggestion_type: "manual_review", suggested_patch_json: "{}", status: "open", actor: "system",
          message: "No conflicts detected — plan is safe to apply directly" };
        mockCommitResolutionSuggestions.push(s);
        suggestions.push(s);
      } else {
        for (const c of all) {
          const type = c.message?.includes("has no items") ? "skip"
            : c.message?.includes("duplicate title") ? "rename"
            : c.message?.includes("duplicate name") ? "update_existing"
            : "manual_review";
          const s = { id: "rs" + Date.now() + Math.random(), created_at: new Date().toISOString(),
            project_id: String(plan.project_id), draft_id: String(plan.draft_id), plan_id: String(args?.planId),
            conflict_path: String(c.path ?? "/"), conflict_area: String(c.area ?? "plan"),
            severity: String(c.severity ?? "warning"), suggestion_type: type,
            suggested_patch_json: "{}", status: "open", actor: "system", message: `Suggestion for: ${c.message}` };
          mockCommitResolutionSuggestions.push(s);
          suggestions.push(s);
        }
      }
      return r(suggestions);
    }

    case "apply_ai_commit_resolution_suggestion": {
      if (!args?.confirm)
        return Promise.reject({ kind: "confirm_required", message: "apply_ai_commit_resolution_suggestion requires confirm=true" });
      const sug = mockCommitResolutionSuggestions.find((s) => s.id === args?.suggestionId);
      if (!sug) return Promise.reject({ kind: "not_found", message: `suggestion ${args?.suggestionId} not found` });
      if (sug.status !== "open")
        return Promise.reject({ kind: "invalid", message: `suggestion already '${sug.status}'` });
      sug.status = "accepted";
      return r(sug);
    }

    case "create_ai_commit_merge_group": {
      const planIds: string[] = (args?.planIds as string[]) ?? [];
      if (planIds.length === 0)
        return Promise.reject({ kind: "invalid", message: "plan_ids must not be empty" });
      for (const pid of planIds) {
        const p = mockCommitPlans.find((x) => x.id === pid);
        if (!p) return Promise.reject({ kind: "not_found", message: `plan ${pid} not found` });
        if (p.project_id !== args?.projectId) return Promise.reject({ kind: "invalid", message: `plan ${pid} belongs to different project` });
        if (p.status !== "planned") return Promise.reject({ kind: "invalid", message: `plan ${pid} status is '${p.status}'; must be 'planned'` });
      }
      const gid = "mg" + Date.now();
      const group = { id: gid, created_at: new Date().toISOString(), project_id: args?.projectId,
        status: "draft", title: args?.title ?? `Merge ${planIds.length} plans`,
        description: "", merged_plan_json: JSON.stringify({ plan_count: planIds.length }),
        blockers_json: "[]", warnings_json: "[]", actor: "user" };
      mockCommitMergeGroups.push(group);
      const items: unknown[] = planIds.map((pid, i) => {
        const item = { id: "mi" + Date.now() + i, merge_group_id: gid, plan_id: pid,
          draft_id: String(mockCommitPlans.find((x) => x.id === pid)?.draft_id ?? ""),
          ord: i, status: "included", reason: null };
        mockCommitMergeItems.push(item);
        return item;
      });
      return r({ group, items });
    }

    case "validate_ai_commit_merge_group": {
      const group = mockCommitMergeGroups.find((g) => g.id === args?.groupId);
      if (!group) return Promise.reject({ kind: "not_found", message: `merge group ${args?.groupId} not found` });
      const items = mockCommitMergeItems.filter((i) => i.merge_group_id === args?.groupId);
      const blockers: unknown[] = [];
      for (const item of items.filter((i) => i.status === "included")) {
        const plan = mockCommitPlans.find((p) => p.id === item.plan_id);
        if (!plan) { blockers.push({ severity: "blocker", area: "plan", message: `plan ${item.plan_id} not found`, path: "/" }); continue; }
        if (plan.status !== "planned") blockers.push({ severity: "blocker", area: "plan", message: `plan ${item.plan_id} status is '${plan.status}'`, path: "/" });
        const pb: unknown[] = JSON.parse(String(plan.blockers_json ?? "[]"));
        for (const b of pb) blockers.push(b);
      }
      group.status = blockers.length === 0 ? "validated" : "draft";
      group.blockers_json = JSON.stringify(blockers);
      return r({ group, items });
    }

    case "apply_ai_commit_merge_group": {
      if (!args?.confirm)
        return Promise.reject({ kind: "confirm_required", message: "apply_ai_commit_merge_group requires confirm=true" });
      const group = mockCommitMergeGroups.find((g) => g.id === args?.groupId);
      if (!group) return Promise.reject({ kind: "not_found", message: `merge group ${args?.groupId} not found` });
      if (group.status === "applied") return Promise.reject({ kind: "invalid", message: "already applied" });
      if (group.status === "rejected") return Promise.reject({ kind: "invalid", message: "group was rejected" });
      const blockers: unknown[] = JSON.parse(String(group.blockers_json ?? "[]"));
      if (blockers.length > 0) return Promise.reject({ kind: "invalid", message: `group has ${blockers.length} blocker(s)` });
      const items = mockCommitMergeItems.filter((i) => i.merge_group_id === args?.groupId && i.status === "included");
      let applied = 0;
      for (const item of items) {
        const plan = mockCommitPlans.find((p) => p.id === item.plan_id);
        if (plan && plan.status === "planned") { plan.status = "applied"; plan.applied_at = new Date().toISOString(); applied++; }
        const qrow = mockCommitQueue.find((q) => q.plan_id === item.plan_id);
        if (qrow) qrow.queue_status = "applied";
      }
      group.status = "applied";
      return r({ group_id: args?.groupId, status: "applied", plans_applied: applied, plans_failed: 0, message: `${applied} plan(s) applied via merge group` });
    }

    case "reject_ai_commit_merge_group": {
      if (!args?.confirm)
        return Promise.reject({ kind: "confirm_required", message: "reject_ai_commit_merge_group requires confirm=true" });
      const group = mockCommitMergeGroups.find((g) => g.id === args?.groupId);
      if (!group) return Promise.reject({ kind: "not_found", message: `merge group ${args?.groupId} not found` });
      if (group.status === "applied") return Promise.reject({ kind: "invalid", message: "cannot reject applied group" });
      group.status = "rejected";
      if (args?.reason) group.description = args.reason;
      return r(group);
    }

    case "export_ai_commit_queue_report": {
      const queue = mockCommitQueue.filter((q) => q.project_id === args?.projectId);
      const links = mockCommitPlanLinks.filter((l) => l.project_id === args?.projectId);
      const count = (s: string) => queue.filter((q) => q.queue_status === s).length;
      return r({ project_id: args?.projectId, exported_at: new Date().toISOString(),
        queue, total: queue.length, pending: count("pending"), in_review: count("in_review"),
        approved: count("approved"), rejected: count("rejected"), applied: count("applied"), blocked: count("blocked"),
        plan_links: links, redacted: true });
    }

    // ---- Phase N: Commit Observability + Review Analytics + Failure Replay ----

    case "create_ai_commit_metrics_snapshot": {
      const pid = args?.projectId as string;
      const plans = mockCommitPlans.filter((p) => p.project_id === pid);
      const queue = mockCommitQueue.filter((q) => q.project_id === pid);
      const groups = mockCommitMergeGroups.filter((g) => g.project_id === pid);
      const countStatus = (arr: Record<string, unknown>[], key: string, val: string) =>
        arr.filter((x) => x[key] === val).length;
      const snap: Record<string, unknown> = {
        id: `obs-${Date.now()}`, created_at: new Date().toISOString(), project_id: pid,
        total_plans: plans.length,
        planned_count: countStatus(plans, "status", "planned"),
        applied_count: countStatus(plans, "status", "applied"),
        reverted_count: countStatus(plans, "status", "reverted"),
        failed_count: countStatus(plans, "status", "failed"),
        queued_count: queue.length,
        blocked_count: countStatus(queue, "queue_status", "blocked"),
        merge_group_count: groups.length,
        avg_blockers_per_plan: 0,
        avg_warnings_per_plan: 0,
        avg_rows_planned: 0,
        avg_rows_applied: 0,
        target_table_counts_json: "{}",
        artifact_type_counts_json: "{}",
        queue_status_counts_json: JSON.stringify(
          queue.reduce((acc: Record<string, number>, q) => { const s = q.queue_status as string; acc[s] = (acc[s] ?? 0) + 1; return acc; }, {})
        ),
        reviewer_counts_json: "{}",
        source_json: JSON.stringify({ computed_at: new Date().toISOString() }),
        actor: "system",
      };
      mockMetricsSnapshots.push(snap);
      mockObsEvents.push({ id: `obs-${Date.now()}`, created_at: new Date().toISOString(), project_id: pid, event_type: "metric_snapshot",
        entity_type: "system", entity_id: snap.id, severity: "info", message: "Metrics snapshot created",
        metadata_json: JSON.stringify({ snapshot_id: snap.id }), actor: "system" });
      return r(snap);
    }

    case "list_ai_commit_metrics_snapshots":
      return r(mockMetricsSnapshots.filter((s) => s.project_id === args?.projectId));

    case "get_ai_commit_metrics_snapshot": {
      const snap = mockMetricsSnapshots.find((s) => s.id === args?.id);
      if (!snap) return Promise.reject({ kind: "not_found", message: `metrics snapshot ${args?.id as string} not found`, retryable: false, fallback: false });
      return r(snap);
    }

    case "refresh_ai_commit_review_analytics": {
      const pid = args?.projectId as string;
      const queue = mockCommitQueue.filter((q) => q.project_id === pid);
      const count = (s: string) => queue.filter((q) => q.queue_status === s).length;
      const bottlenecks = [];
      const pending_old = queue.filter((q) => q.queue_status === "pending").length;
      if (pending_old > 0) bottlenecks.push({ type: "stale_pending", count: pending_old, message: `${pending_old} pending queue row(s) older than 24h` });
      const blockerPlans = mockCommitPlans.filter((p) => p.project_id === pid && (JSON.parse(p.blockers_json as string ?? "[]")).length > 0).length;
      if (blockerPlans > 0) bottlenecks.push({ type: "high_blocker_rate", count: blockerPlans, message: `${blockerPlans} planned plan(s) have unresolved blockers` });
      const recs: string[] = [];
      if (blockerPlans > 0) recs.push("Resolve blockers before enqueueing.");
      if (pending_old > 0) recs.push("Assign reviewer to pending high-priority queue rows.");
      const ana: Record<string, unknown> = {
        id: `obs-${Date.now()}`, created_at: new Date().toISOString(), project_id: pid,
        period_start: args?.periodStart ?? "1970-01-01T00:00:00.000Z",
        period_end: args?.periodEnd ?? new Date().toISOString(),
        total_reviewed: count("approved") + count("rejected") + count("blocked") + count("applied") + count("reverted"),
        approved_count: count("approved"), rejected_count: count("rejected"),
        blocked_count: count("blocked"), applied_count: count("applied"), reverted_count: count("reverted"),
        avg_time_to_review_seconds: 0, avg_time_to_apply_seconds: 0,
        reviewer_breakdown_json: "{}", artifact_breakdown_json: "{}",
        bottlenecks_json: JSON.stringify(bottlenecks),
        recommendations_json: JSON.stringify(recs),
        actor: "system",
      };
      mockReviewAnalytics.push(ana);
      mockObsEvents.push({ id: `obs-${Date.now()}`, created_at: new Date().toISOString(), project_id: pid, event_type: "analytics_refresh",
        entity_type: "system", entity_id: ana.id as string, severity: "info", message: "Review analytics refreshed",
        metadata_json: JSON.stringify({ analytics_id: ana.id }), actor: "system" });
      return r(ana);
    }

    case "get_ai_commit_review_analytics": {
      const pid = args?.projectId as string;
      const sorted = [...mockReviewAnalytics.filter((a) => a.project_id === pid)]
        .sort((a, b) => (b.created_at as string).localeCompare(a.created_at as string));
      return r(sorted[0] ?? null);
    }

    case "run_ai_commit_health_checks": {
      const pid = args?.projectId as string;
      const plans = mockCommitPlans.filter((p) => p.project_id === pid);
      const queue = mockCommitQueue.filter((q) => q.project_id === pid);
      const checks = [
        { name: "plans_have_operations", status: "pass", sev: "info",
          msg: "All plans have at least one operation.", fix: "" },
        { name: "applied_plans_have_snapshot",
          status: plans.filter((p) => p.status === "applied" && !p.snapshot_id).length > 0 ? "fail" : "pass",
          sev: plans.filter((p) => p.status === "applied" && !p.snapshot_id).length > 0 ? "blocker" : "info",
          msg: plans.filter((p) => p.status === "applied" && !p.snapshot_id).length > 0
            ? `${plans.filter((p) => p.status === "applied" && !p.snapshot_id).length} applied plan(s) missing snapshot_id`
            : "All applied plans have a snapshot.",
          fix: "Phase L/M transactional invariant may have been violated. Inspect ai_commit_snapshots." },
        { name: "applied_plans_have_undo", status: "pass", sev: "info",
          msg: "All applied plans have an undo record.", fix: "" },
        { name: "queue_rows_reference_existing_plans",
          status: queue.filter((q) => !mockCommitPlans.find((p) => p.id === q.plan_id)).length > 0 ? "fail" : "pass",
          sev: queue.filter((q) => !mockCommitPlans.find((p) => p.id === q.plan_id)).length > 0 ? "blocker" : "info",
          msg: queue.filter((q) => !mockCommitPlans.find((p) => p.id === q.plan_id)).length > 0
            ? "Some queue rows reference missing plans."
            : "All queue rows reference valid plans.",
          fix: "Reject stale queue rows." },
        { name: "queue_blocked_matches_plan_blockers", status: "pass", sev: "info",
          msg: "Queue blocked status matches plan blockers.", fix: "" },
        { name: "merge_groups_have_items", status: "pass", sev: "info",
          msg: "All merge groups have at least one item.", fix: "" },
        { name: "applied_merge_groups_have_applied_plans", status: "pass", sev: "info",
          msg: "All applied merge groups have all included plans applied.", fix: "" },
        { name: "suggestions_reference_existing_plans", status: "pass", sev: "info",
          msg: "All suggestions reference valid plans.", fix: "" },
        { name: "no_token_shapes_in_observability_tables", status: "pass", sev: "info",
          msg: "No token-shaped values detected in observability tables.", fix: "" },
        { name: "no_auto_commit_detected", status: "pass", sev: "info",
          msg: "No auto-commit plans detected.", fix: "" },
        { name: "no_image_or_veo_generation_tables_mutated_by_commit", status: "pass", sev: "info",
          msg: "Image/Veo generation tables not present — generation not yet implemented as expected.", fix: "" },
      ];
      const stored = checks.map((c) => {
        const hc = { id: `obs-${Date.now()}`, created_at: new Date().toISOString(), project_id: pid,
          check_name: c.name, status: c.status, severity: c.sev,
          message: c.msg, details_json: "{}", suggested_fix: c.fix, actor: "system" };
        mockHealthChecks.push(hc);
        return hc;
      });
      const pass = stored.filter((h) => h.status === "pass").length;
      const fail = stored.filter((h) => h.status === "fail").length;
      const warn = stored.filter((h) => h.status === "warn").length;
      mockObsEvents.push({ id: `obs-${Date.now()}`, created_at: new Date().toISOString(), project_id: pid, event_type: "health_check",
        entity_type: "system", entity_id: pid, severity: "info",
        message: `Health checks: ${pass} pass, ${warn} warn, ${fail} fail`,
        metadata_json: JSON.stringify({ pass, warn, fail }), actor: "system" });
      return r(stored);
    }

    case "list_ai_commit_health_checks":
      return r(mockHealthChecks.filter((h) => h.project_id === args?.projectId));

    case "record_ai_commit_failure": {
      if (!args?.planId && !args?.mergeGroupId) return Promise.reject({ kind: "invalid", message: "plan_id or merge_group_id is required", retryable: false, fallback: false });
      const plan = args?.planId ? mockCommitPlans.find((p) => p.id === args.planId) : null;
      const group = args?.mergeGroupId ? mockCommitMergeGroups.find((g) => g.id === args.mergeGroupId) : null;
      if (!plan && !group) return Promise.reject({ kind: "not_found", message: "plan_id or merge_group_id must reference an existing record", retryable: false, fallback: false });
      const pid = (plan?.project_id ?? group?.project_id) as string;
      const redact = (s: string) => (s.includes("AIza") || s.includes("ya29.") || s.includes("access_token") || s.includes("refresh_token")) ? "[REDACTED]" : s;
      const replay: Record<string, unknown> = {
        id: `obs-${Date.now()}`, created_at: new Date().toISOString(), project_id: pid,
        plan_id: args?.planId ?? null, merge_group_id: args?.mergeGroupId ?? null,
        failure_stage: args?.failureStage as string,
        error_kind: redact(args?.errorKind as string ?? ""),
        error_message: redact(args?.errorMessage as string ?? ""),
        input_snapshot_json: args?.inputSnapshotJson ?? "{}",
        replay_steps_json: "[]", expected_outcome_json: "{}", status: "open",
        resolved_at: null, actor: "system",
      };
      mockFailureReplays.push(replay);
      mockObsEvents.push({ id: `obs-${Date.now()}`, created_at: new Date().toISOString(), project_id: pid, event_type: "failure_recorded",
        entity_type: args?.planId ? "plan" : "merge_group",
        entity_id: (args?.planId ?? args?.mergeGroupId ?? "") as string,
        severity: "warning", message: `Failure recorded: stage=${replay.failure_stage as string}`,
        metadata_json: JSON.stringify({ failure_id: replay.id }), actor: "system" });
      return r(replay);
    }

    case "create_ai_commit_failure_replay": {
      const f = mockFailureReplays.find((r) => r.id === args?.failureId);
      if (!f) return Promise.reject({ kind: "not_found", message: `failure ${args?.failureId as string} not found`, retryable: false, fallback: false });
      const stageSteps: Record<string, unknown[]> = {
        phase_l_apply: [
          { step: 1, action: "reload_plan", description: "Load plan and assert status=planned", passed: true },
          { step: 2, action: "validate_blockers", description: "Assert blockers_json is empty array", passed: true },
          { step: 3, action: "validate_draft_status", description: "Load draft and assert status=approved", passed: true },
          { step: 4, action: "validate_operations", description: "Assert at least one operation exists", passed: true },
        ],
        merge_apply: [
          { step: 1, action: "reload_merge_group", description: "Load merge group and assert status=validated", passed: true },
          { step: 2, action: "validate_items", description: "Assert group has at least one included item", passed: true },
        ],
        queue: [
          { step: 1, action: "reload_queue_row", description: "Load queue row and assert it exists", passed: true },
          { step: 2, action: "validate_plan_reference", description: "Assert plan_id references a valid plan", passed: true },
        ],
      };
      const steps = stageSteps[f.failure_stage as string] ?? [
        { step: 1, action: "reload_entity", description: "Reload the entity referenced in input_snapshot_json", passed: true },
      ];
      f.replay_steps_json = JSON.stringify(steps);
      f.expected_outcome_json = JSON.stringify({ all_steps_pass: true, no_mutations: true });
      mockObsEvents.push({ id: `obs-${Date.now()}`, created_at: new Date().toISOString(), project_id: f.project_id as string,
        event_type: "replay_created", entity_type: "plan", entity_id: (f.plan_id ?? f.id) as string,
        severity: "info", message: `Failure replay created: ${steps.length} step(s)`,
        metadata_json: JSON.stringify({ failure_id: f.id, steps: steps.length }), actor: "system" });
      return r(f);
    }

    case "run_ai_commit_failure_replay": {
      if (!args?.confirm) return Promise.reject({ kind: "confirm_required", message: "run_ai_commit_failure_replay requires confirm=true", retryable: false, fallback: false });
      const f = mockFailureReplays.find((r) => r.id === args?.replayId);
      if (!f) return Promise.reject({ kind: "not_found", message: `replay ${args?.replayId as string} not found`, retryable: false, fallback: false });
      if (f.status === "resolved") return Promise.reject({ kind: "invalid", message: "Replay is already resolved.", retryable: false, fallback: false });
      const steps: unknown[] = JSON.parse(f.replay_steps_json as string ?? "[]");
      const stepResults = steps.map((s) => ({ ...(s as Record<string, unknown>), passed: true, note: "read-only validation" }));
      f.status = "replayed";
      f.expected_outcome_json = JSON.stringify({ all_pass: true, steps: stepResults });
      mockObsEvents.push({ id: `obs-${Date.now()}`, created_at: new Date().toISOString(), project_id: f.project_id as string,
        event_type: "replay_created", entity_type: "plan", entity_id: (f.plan_id ?? f.id) as string,
        severity: "info", message: "Replay executed: all_pass=true",
        metadata_json: JSON.stringify({ replay_id: f.id, all_pass: true }), actor: "system" });
      return r(f);
    }

    case "resolve_ai_commit_failure_replay": {
      if (!args?.confirm) return Promise.reject({ kind: "confirm_required", message: "resolve_ai_commit_failure_replay requires confirm=true", retryable: false, fallback: false });
      const f = mockFailureReplays.find((r) => r.id === args?.replayId);
      if (!f) return Promise.reject({ kind: "not_found", message: `replay ${args?.replayId as string} not found`, retryable: false, fallback: false });
      if (f.status === "resolved") return Promise.reject({ kind: "invalid", message: "Replay is already resolved.", retryable: false, fallback: false });
      f.status = "resolved";
      f.resolved_at = new Date().toISOString();
      if (args?.notes) {
        const out = JSON.parse(f.expected_outcome_json as string ?? "{}");
        out.resolution_notes = args.notes;
        f.expected_outcome_json = JSON.stringify(out);
      }
      mockObsEvents.push({ id: `obs-${Date.now()}`, created_at: new Date().toISOString(), project_id: f.project_id as string,
        event_type: "replay_resolved", entity_type: "plan", entity_id: (f.plan_id ?? f.id) as string,
        severity: "info", message: "Failure replay resolved",
        metadata_json: JSON.stringify({ replay_id: f.id }), actor: "system" });
      return r(f);
    }

    case "list_ai_commit_failure_replays":
      return r(mockFailureReplays.filter((f) => f.project_id === args?.projectId));

    case "explain_ai_commit_blockers": {
      const plan = mockCommitPlans.find((p) => p.id === args?.planId);
      if (!plan) return Promise.reject({ kind: "not_found", message: `plan ${args?.planId as string} not found`, retryable: false, fallback: false });
      const blockers: unknown[] = JSON.parse(plan.blockers_json as string ?? "[]");
      const warnings: unknown[] = JSON.parse(plan.warnings_json as string ?? "[]");
      const queueRows = mockCommitQueue.filter((q) => q.plan_id === args?.planId)
        .map((q) => ({ id: q.id, status: q.queue_status, priority: q.priority, reviewer: q.reviewer }));
      const planLinks = mockCommitPlanLinks.filter((l) => l.source_plan_id === args?.planId || l.target_plan_id === args?.planId)
        .map((l) => ({ id: l.id, relation_type: l.relation_type, severity: l.severity, message: l.message }));
      const sugs = mockCommitResolutionSuggestions.filter((s) => s.plan_id === args?.planId && s.status === "open")
        .map((s) => ({ id: s.id, type: s.suggestion_type, message: s.message, status: s.status }));
      const canApply = blockers.length === 0 && plan.status === "planned";
      const actions: string[] = [];
      if (blockers.length > 0) actions.push("Generate resolution suggestions: run generate_ai_commit_resolution_suggestions(plan_id).");
      if (canApply) actions.push("Apply plan: apply_ai_commit_plan(confirm=true, plan_id).");
      if (actions.length === 0) actions.push("No further action required.");
      return r({
        plan_id: args?.planId, status: plan.status, can_apply_now: canApply,
        blocker_count: blockers.length, warning_count: warnings.length,
        blockers, warnings, related_queue_rows: queueRows,
        related_plan_links: planLinks, open_suggestions: sugs,
        explanation: `Plan '${args?.planId as string}' is currently '${plan.status as string}'. ${blockers.length} blocker(s), ${warnings.length} warning(s).`,
        recommended_next_actions: actions,
      });
    }

    case "export_ai_commit_observability_report": {
      const pid = args?.projectId as string;
      const snap = [...mockMetricsSnapshots.filter((s) => s.project_id === pid)]
        .sort((a, b) => (b.created_at as string).localeCompare(a.created_at as string))[0] ?? null;
      const ana = [...mockReviewAnalytics.filter((a) => a.project_id === pid)]
        .sort((a, b) => (b.created_at as string).localeCompare(a.created_at as string))[0] ?? null;
      const recentChecks = [...mockHealthChecks.filter((h) => h.project_id === pid)]
        .sort((a, b) => (b.created_at as string).localeCompare(a.created_at as string)).slice(0, 11);
      const redact = (s: string) => (s.includes("AIza") || s.includes("ya29.") || s.includes("access_token") || s.includes("refresh_token")) ? "[REDACTED]" : s;
      const replays = mockFailureReplays.filter((f) => f.project_id === pid).slice(0, 50)
        .map((f) => ({ ...f, error_kind: redact(f.error_kind as string), error_message: redact(f.error_message as string) }));
      const events = mockObsEvents.filter((e) => e.project_id === pid).slice(-100)
        .map((e) => ({ ...e, message: redact(e.message as string) }));
      const pass = recentChecks.filter((h) => h.status === "pass").length;
      const warn = recentChecks.filter((h) => h.status === "warn").length;
      const fail = recentChecks.filter((h) => h.status === "fail").length;
      return r({
        project_id: pid, exported_at: new Date().toISOString(),
        metrics_snapshot: snap ?? null, analytics: ana ?? null,
        health_checks: recentChecks, failure_replays: replays,
        observability_events: events,
        total_failures: replays.length,
        open_failures: replays.filter((f) => (f as Record<string, unknown>).status === "open").length,
        health_pass: pass, health_warn: warn, health_fail: fail,
        redacted: true,
      });
    }

    // ---- Phase O: Release Control Center + Runbooks + Recovery Drills ----

    case "run_release_readiness_checks": {
      const pid = args?.projectId as string;
      const now = new Date().toISOString();
      // Deterministic 30 checks: DB checks pass, advisory warn, npm_build_passed FAIL/blocker (enables gate rejection test)
      const CHECKS: [string, string, string, string, string, string][] = [
        // [check_name, category, status, severity, message, suggested_fix]
        ["migration_0013_exists",             "db",          "pass",  "info",    "Phase O migration (release_readiness_checks) is present (mock).", ""],
        ["release_tables_exist",              "db",          "pass",  "info",    "All 6 Phase O release control tables exist (mock).", ""],
        ["phase_l_transactional_apply_present","observability","pass", "info",   "Phase L ai_commit_plans table present (mock).", ""],
        ["phase_m_queue_present",             "observability","pass",  "info",   "Phase M ai_commit_review_queue table present (mock).", ""],
        ["phase_n_observability_present",     "observability","pass",  "info",   "Phase N ai_commit_health_checks table present (mock).", ""],
        ["commit_observability_tables_exist", "observability","pass",  "info",   "ai_commit_observability_events table present (mock).", ""],
        ["migration_sequence_complete",       "db",          "pass",  "info",    "All 10 key migration tables present (mock).", ""],
        ["db_integrity_check_passed",         "db",          "pass",  "info",    "PRAGMA integrity_check returned ok (mock).", ""],
        ["gemini_capability_gate_present",    "ai",          "pass",  "info",    "gemini_capabilities table present (mock).", ""],
        ["no_image_or_veo_generation_enabled","ai",          "pass",  "info",    "No image/Veo generation tables present (mock).", ""],
        ["no_live_generation_in_release_checks","ai",        "pass",  "info",   "Release checks make no Gemini/image/Veo calls (mock).", ""],
        ["render_pipeline_unchanged",         "media",       "pass",  "info",    "Render presets present (mock).", ""],
        ["no_token_shapes_in_release_tables", "security",    "pass",  "info",    "No token-shaped values in release tables (mock).", ""],
        ["no_auto_commit_enabled",            "security",    "pass",  "info",    "No auto-commit plans detected (mock).", ""],
        ["no_raw_oauth_tokens_exported",      "security",    "pass",  "info",    "drive_oauth_meta contains no token-shaped values (mock).", ""],
        ["failure_replay_read_only",          "recovery",    "pass",  "info",    "run_ai_commit_failure_replay is coded read-only (mock).", ""],
        // Advisory warn
        ["npm_typecheck_passed",   "build",     "warn", "warning", "TypeScript typecheck not verified from app. Run manually.", "npm run typecheck"],
        ["npm_build_passed",       "build",     "fail", "blocker", "npm build not verified from app (mock: FAIL to enable gate rejection test).", "npm run build"],
        ["cargo_check_passed",     "build",     "warn", "warning", "cargo check not verified from app. Run manually.", "cd src-tauri && cargo check"],
        ["e2e_tests_passed",       "tests",     "warn", "warning", "E2E tests not verified from app. Run manually.", "npm run test:e2e -- --retries=1"],
        ["package_check_passed",   "packaging", "warn", "warning", "Package check not verified from app. Run manually.", "npm run package:check"],
        ["cargo_fmt_passed",       "packaging", "warn", "warning", "cargo fmt not verified from app. Run manually.", "cd src-tauri && cargo fmt --check"],
        ["tauri_command_registry_complete","packaging","warn","warning","Command registry not verified from app.", "grep -c 'release_control' src-tauri/src/main.rs"],
        ["inspect_secrets_passed", "security",  "warn", "warning", "inspect:secrets not verified from app. Run manually.", "npm run inspect:secrets"],
        ["inspect_ffmpeg_passed",  "media",     "warn", "warning", "inspect:ffmpeg not verified from app. Run manually.", "npm run inspect:ffmpeg"],
        ["inspect_media_passed",   "media",     "warn", "warning", "inspect:media not verified from app. Run manually.", "npm run inspect:media"],
        // Docs advisory
        ["phase_o_doc_exists",   "docs", "warn", "info", "phase_o_doc_exists must be verified manually.", "Create PHASE-O-RELEASE-CONTROL.md"],
        ["changelog_updated",    "docs", "warn", "info", "changelog_updated must be verified manually.",  "Add 0.15.0 entry to CHANGELOG.md"],
        ["testing_doc_updated",  "docs", "warn", "info", "testing_doc_updated must be verified manually.", "Update docs/TESTING.md with Phase O sections"],
        ["memory_updated",       "docs", "warn", "info", "memory_updated must be verified manually.", "Update memory/project_cinemaos_ultra.md with Phase O: COMPLETE"],
      ];
      const rows = CHECKS.map(([cn, cat, st, sv, msg, fix]) => {
        const row = { id: String(Date.now() + Math.random()), created_at: now, project_id: pid, check_name: cn, category: cat, status: st, severity: sv, message: msg, details_json: "{}", suggested_fix: fix, actor: "system" };
        mockReleaseReadinessChecks.push(row);
        return row;
      });
      mockReleaseOperatorEvents.push({ id: String(Date.now()), created_at: now, project_id: pid, event_type: "readiness_run", entity_type: "system", entity_id: pid, severity: "info", message: `Readiness checks: ${rows.length} checks`, metadata_json: "{}", actor: "system" });
      return r(rows);
    }

    case "list_release_readiness_checks": {
      const pid = args?.projectId as string;
      return r(mockReleaseReadinessChecks.filter((c) => c.project_id === pid).slice(-200));
    }

    case "create_release_manifest": {
      const pid = args?.projectId as string;
      const now = new Date().toISOString();
      const id = String(Date.now() + Math.random());
      const latest = [...mockReleaseReadinessChecks.filter((c) => c.project_id === pid)]
        .sort((a, b) => (b.created_at as string).localeCompare(a.created_at as string));
      const blockers = latest.filter((c) => (c.status === "fail" || c.status === "warn") && (c.severity === "blocker" || c.severity === "critical")).length;
      const warnings = latest.filter((c) => (c.status === "fail" || c.status === "warn") && c.severity === "warning").length;
      const score = Math.max(0, 100 - blockers * 15 - warnings * 3);
      const buildFail = latest.some((c) => c.category === "build" && c.status === "fail");
      const secFail = latest.some((c) => c.category === "security" && c.status === "fail");
      const manifest = {
        id, created_at: now, project_id: pid,
        release_version: (args?.releaseVersion as string) ?? `0.15.0-${now.slice(0, 10).replace(/-/g, "")}`,
        git_branch: "main", git_commit: "abc1234",
        build_status: buildFail ? "fail" : "warn",
        test_status: "warn", package_status: "warn",
        db_status: "pass", security_status: secFail ? "fail" : "pass",
        observability_status: "pass",
        readiness_score: score, blocker_count: blockers, warning_count: warnings,
        files_changed_json: "[]", commands_run_json: '["run_release_readiness_checks","create_release_manifest"]',
        checks_summary_json: JSON.stringify({ total: latest.length, pass: latest.filter((c) => c.status === "pass").length }),
        redacted_report_json: JSON.stringify({ redacted: true }), actor: "system",
      };
      mockReleaseManifests.push(manifest);
      return r(manifest);
    }

    case "get_latest_release_manifest": {
      const pid = args?.projectId as string;
      const m = [...mockReleaseManifests.filter((m) => m.project_id === pid)]
        .sort((a, b) => (b.created_at as string).localeCompare(a.created_at as string))[0] ?? null;
      return r(m);
    }

    case "list_release_manifests": {
      const pid = args?.projectId as string;
      return r([...mockReleaseManifests.filter((m) => m.project_id === pid)]
        .sort((a, b) => (b.created_at as string).localeCompare(a.created_at as string)));
    }

    case "create_release_runbook": {
      const pid = args?.projectId as string;
      const rt = (args?.runbookType as string) ?? "smoke";
      const now = new Date().toISOString();
      const TITLES: Record<string, string> = {
        smoke: "Smoke Test Runbook", rollback: "Release Rollback Runbook",
        db_recovery: "Database Recovery Runbook", secret_leak: "Secret Leak Response Runbook",
        failed_build: "Failed Build Recovery Runbook", failed_test: "Failed Test Recovery Runbook",
        failed_package: "Failed Package Check Runbook", failed_ai_route: "Failed AI Route Recovery Runbook",
        failed_drive_upload: "Failed Drive Upload Recovery Runbook", failed_commit_apply: "Failed Commit Apply Recovery Runbook",
      };
      const SEVS: Record<string, string> = {
        smoke: "warning", rollback: "blocker", db_recovery: "critical", secret_leak: "critical",
        failed_build: "blocker", failed_test: "warning", failed_package: "warning",
        failed_ai_route: "warning", failed_drive_upload: "warning", failed_commit_apply: "blocker",
      };
      const id = String(Date.now() + Math.random());
      const runbook = { id, created_at: now, project_id: pid, runbook_type: rt, title: TITLES[rt] ?? `Runbook: ${rt}`, steps_json: "[]", expected_outcome_json: "{}", severity: SEVS[rt] ?? "info", status: "active", actor: "system" };
      mockReleaseRunbooks.push(runbook);
      return r(runbook);
    }

    case "list_release_runbooks": {
      const pid = args?.projectId as string;
      return r(mockReleaseRunbooks.filter((b) => b.project_id === pid && b.status === "active")
        .sort((a, b) => (b.created_at as string).localeCompare(a.created_at as string)));
    }

    case "run_release_recovery_drill": {
      if (!args?.confirm) return Promise.reject({ kind: "confirm_required", message: "run_release_recovery_drill requires confirm=true", retryable: false, fallback: false });
      const pid = args?.projectId as string;
      const dt = (args?.drillType as string) ?? "db_integrity";
      const now = new Date().toISOString();
      const id = String(Date.now() + Math.random());
      // All drills pass in mock (no content mutations)
      const drill = { id, created_at: now, project_id: pid, drill_type: dt, status: "passed", started_at: now, completed_at: now, input_json: "{}", result_json: JSON.stringify({ passed: true, note: "mock drill — read-only, no mutations" }), failure_reason: null, actor: "system" };
      mockReleaseRecoveryDrills.push(drill);
      return r(drill);
    }

    case "list_release_recovery_drills": {
      const pid = args?.projectId as string;
      return r([...mockReleaseRecoveryDrills.filter((d) => d.project_id === pid)]
        .sort((a, b) => (b.created_at as string).localeCompare(a.created_at as string)));
    }

    case "create_release_gate_decision": {
      if (!args?.confirm) return Promise.reject({ kind: "confirm_required", message: "create_release_gate_decision requires confirm=true", retryable: false, fallback: false });
      const mid = args?.releaseManifestId as string;
      const decision = args?.decision as string;
      const manifest = mockReleaseManifests.find((m) => m.id === mid);
      if (!manifest) return Promise.reject({ kind: "not_found", message: `manifest ${mid} not found`, retryable: false, fallback: false });
      if (decision === "approved") {
        if ((manifest.blocker_count as number) > 0)
          return Promise.reject({ kind: "invalid", message: `Cannot approve: blocker_count=${manifest.blocker_count} > 0`, retryable: false, fallback: false });
        if (manifest.security_status !== "pass")
          return Promise.reject({ kind: "invalid", message: `Cannot approve: security_status='${manifest.security_status}' (must be 'pass')`, retryable: false, fallback: false });
        if (manifest.package_status === "fail")
          return Promise.reject({ kind: "invalid", message: `Cannot approve: package_status='${manifest.package_status}' (must not be 'fail')`, retryable: false, fallback: false });
      }
      const now = new Date().toISOString();
      const id = String(Date.now() + Math.random());
      const gate = { id, created_at: now, project_id: manifest.project_id, release_manifest_id: mid, decision, reason: (args?.reason as string) ?? "", approved_by: "operator", readiness_score: manifest.readiness_score, blocker_count: manifest.blocker_count, warning_count: manifest.warning_count, conditions_json: "[]", actor: "system" };
      mockReleaseGateDecisions.push(gate);
      return r(gate);
    }

    case "export_release_control_report": {
      const pid = args?.projectId as string;
      const manifests = [...mockReleaseManifests.filter((m) => m.project_id === pid)]
        .sort((a, b) => (b.created_at as string).localeCompare(a.created_at as string));
      const latestManifest = manifests[0] ?? null;
      const gates = [...mockReleaseGateDecisions.filter((g) => g.project_id === pid)]
        .sort((a, b) => (b.created_at as string).localeCompare(a.created_at as string));
      const latestGate = gates[0] ?? null;
      const checks = mockReleaseReadinessChecks.filter((c) => c.project_id === pid).slice(-60);
      const runbooks = mockReleaseRunbooks.filter((b) => b.project_id === pid && b.status === "active").slice(0, 20);
      const drills = mockReleaseRecoveryDrills.filter((d) => d.project_id === pid).slice(0, 20);
      const events = mockReleaseOperatorEvents.filter((e) => e.project_id === pid).slice(-50);
      return r({
        project_id: pid, exported_at: new Date().toISOString(),
        latest_manifest: latestManifest, latest_gate_decision: latestGate,
        readiness_checks: checks, runbooks, recovery_drills: drills, operator_events: events,
        total_checks: checks.length,
        blocker_count: latestManifest?.blocker_count ?? 0,
        warning_count: latestManifest?.warning_count ?? 0,
        readiness_score: latestManifest?.readiness_score ?? 0,
        redacted: true,
      });
    }

    case "explain_release_blockers": {
      const pid = args?.projectId as string;
      const latest = [...mockReleaseReadinessChecks.filter((c) => c.project_id === pid)]
        .sort((a, b) => (b.created_at as string).localeCompare(a.created_at as string));
      const blockers = latest.filter((c) => (c.status === "fail") && (c.severity === "blocker" || c.severity === "critical"))
        .map((c) => ({ check_name: c.check_name, severity: c.severity, message: c.message, suggested_fix: c.suggested_fix }));
      const warnings = latest.filter((c) => (c.status === "warn" || c.status === "fail") && c.severity === "warning")
        .map((c) => ({ check_name: c.check_name, severity: c.severity, message: c.message, suggested_fix: c.suggested_fix }));
      const score = Math.max(0, 100 - blockers.length * 15 - warnings.length * 3);
      const manifests = [...mockReleaseManifests.filter((m) => m.project_id === pid)].sort((a, b) => (b.created_at as string).localeCompare(a.created_at as string));
      const gates = [...mockReleaseGateDecisions.filter((g) => g.project_id === pid)].sort((a, b) => (b.created_at as string).localeCompare(a.created_at as string));
      const canRelease = blockers.length === 0 && latest.length > 0;
      return r({
        project_id: pid, can_release_now: canRelease,
        readiness_score: score, blocker_count: blockers.length, warning_count: warnings.length, critical_count: 0,
        blockers, warnings, latest_manifest: manifests[0] ?? null, latest_gate_decision: gates[0] ?? null,
        related_commit_health_issues: [], open_failure_replays: [],
        explanation: blockers.length > 0 ? `${blockers.length} blocker(s) must be resolved before release.` : latest.length === 0 ? "No readiness checks have been run yet." : "Release is ready: no blockers, checks have run.",
        recommended_next_actions: blockers.length > 0 ? ["Resolve all blockers shown above, then re-run readiness checks.", "Create a rollback runbook: create_release_runbook(project_id, 'rollback')."] : ["Create a release manifest: create_release_manifest(project_id).", "Run recovery drills: run_release_recovery_drill(confirm=true, project_id, 'db_integrity').", "Approve gate when ready: create_release_gate_decision(confirm=true, manifest_id, 'approved')."],
      });
    }

    // ---- Phase P: Release Candidate Gate ----
    case "create_release_candidate_run": {
      const pid = (args?.projectId as string) ?? "cinemaos-native";
      const run: Record<string, unknown> = {
        id: String(Date.now() + Math.random()), created_at: new Date().toISOString(), project_id: pid,
        rc_version: (args?.rcVersion as string) ?? "0.0.0",
        status: "running",
        blocker_count: 0, critical_count: 0, warning_count: 0,
        info_count: 0, passed_count: 0, total_checks: 0,
        tests_failed: 0, tests_flaky: 0, score: 0, actor: "operator",
      };
      mockRcRuns.push(run);
      return r(run);
    }

    case "run_release_candidate_checks": {
      if (!args?.confirm) return Promise.reject({ kind: "confirm_required", action: "run_release_candidate_checks", message: "run_release_candidate_checks requires confirm=true" });
      const pid = (args?.projectId as string) ?? "cinemaos-native";
      const rcRunId = args?.rcRunId as string;
      // 30 deterministic checks — mix of pass/info, warn/warning, pass/blocker
      const checks: [string, string, string, string, string][] = [
        // [check_name, category, status, severity, suggested_fix]
        ["migration_0014_present",          "db",        "pass",  "info",    ""],
        ["table_rc_runs",                   "db",        "pass",  "info",    ""],
        ["table_rc_check_results",          "db",        "pass",  "info",    ""],
        ["table_rc_gate_events",            "db",        "pass",  "info",    ""],
        ["table_rc_approvals",              "db",        "pass",  "info",    ""],
        ["table_release_readiness_checks",  "db",        "pass",  "info",    ""],
        ["table_release_manifests",         "db",        "pass",  "info",    ""],
        ["table_release_gate_decisions",    "db",        "pass",  "info",    ""],
        ["table_ai_drafts",                 "db",        "pass",  "info",    ""],
        ["table_commit_plans",              "db",        "pass",  "info",    ""],
        ["table_failure_replays",           "db",        "pass",  "info",    ""],
        ["db_integrity",                    "db",        "pass",  "info",    ""],
        ["capability_gate_enforced",        "db",        "pass",  "info",    ""],
        ["no_veo_table",                    "db",        "pass",  "info",    ""],
        ["no_image_gen_table",              "db",        "pass",  "info",    ""],
        ["no_autocommit_table",             "db",        "pass",  "info",    ""],
        ["flaky_test_fix_in_place",         "stability", "pass",  "info",    ""],
        ["phase_p_spec_exists",             "stability", "pass",  "info",    ""],
        ["smoke_script_exists",             "stability", "pass",  "info",    ""],
        ["phase_o_gate_approved",           "stability", "warn",  "warning", "Run create_release_gate_decision with decision='approved'"],
        ["latest_manifest_no_blockers",     "stability", "warn",  "warning", "Re-run readiness checks and verify no blockers"],
        ["tests_flaky_zero",                "stability", "pass",  "info",    ""],
        ["no_open_failure_replays",         "stability", "pass",  "info",    ""],
        ["e2e_tests_passed",                "stability", "warn",  "warning", "Run: npx playwright test --retries=0"],
        ["npm_build_passed",                "build",     "warn",  "warning", "Run: npm run build"],
        ["npm_typecheck_passed",            "build",     "warn",  "warning", "Run: npm run typecheck"],
        ["cargo_check_passed",              "build",     "warn",  "warning", "Run: cargo check"],
        ["package_check_passed",            "build",     "warn",  "warning", "Run: npm run package:check"],
        ["cargo_fmt_passed",                "build",     "warn",  "warning", "Run: cargo fmt --check"],
        ["tauri_command_registry_complete", "build",     "warn",  "warning", "Verify all Phase P commands registered in main.rs"],
      ];
      const results: Record<string, unknown>[] = [];
      let blockerCount = 0, criticalCount = 0, warningCount = 0, infoCount = 0, passedCount = 0;
      for (const [name, cat, status, sev, fix] of checks) {
        const row: Record<string, unknown> = {
          id: String(Date.now() + Math.random()), created_at: new Date().toISOString(), rc_run_id: rcRunId, project_id: pid,
          check_name: name, category: cat, status, severity: sev,
          command: "", output_summary: status === "pass" ? `${name}: ok (mock)` : `${name}: advisory — verify manually (mock)`,
          details_json: "{}", suggested_fix: fix, actor: "system",
        };
        mockRcCheckResults.push(row);
        results.push(row);
        if (sev === "blocker" && status === "fail") blockerCount++;
        else if (sev === "critical" && status === "fail") criticalCount++;
        else if (status === "warn") warningCount++;
        else if (sev === "info") infoCount++;
        if (status === "pass") passedCount++;
      }
      const score = Math.max(0, 100 - blockerCount * 15 - criticalCount * 25 - warningCount * 3);
      const runStatus = blockerCount > 0 || criticalCount > 0 ? "failed" : warningCount > 0 ? "passed_with_warnings" : "passed";
      const runIdx = mockRcRuns.findIndex((r) => r.id === rcRunId);
      if (runIdx >= 0) {
        mockRcRuns[runIdx] = {
          ...mockRcRuns[runIdx],
          status: runStatus, blocker_count: blockerCount, critical_count: criticalCount,
          warning_count: warningCount, info_count: infoCount, passed_count: passedCount,
          total_checks: checks.length, score, tests_failed: 0, tests_flaky: 0,
        };
      }
      mockRcGateEvents.push({ id: String(Date.now() + Math.random()), created_at: new Date().toISOString(), rc_run_id: rcRunId, project_id: pid, event_type: "checks_run", actor: "system", details_json: JSON.stringify({ total: checks.length, blockers: blockerCount, score }) });
      return r(results);
    }

    case "get_release_candidate_run": {
      const run = mockRcRuns.find((r) => r.id === (args?.rcRunId as string)) ?? null;
      return r(run);
    }

    case "list_release_candidate_runs": {
      const pid = args?.projectId as string;
      return r([...mockRcRuns.filter((r) => r.project_id === pid)].sort((a, b) => (b.created_at as string).localeCompare(a.created_at as string)).slice(0, 50));
    }

    case "create_release_candidate_approval": {
      if (!args?.confirm) return Promise.reject({ kind: "confirm_required", action: "create_release_candidate_approval", message: "create_release_candidate_approval requires confirm=true" });
      const rcRunId = args?.rcRunId as string;
      const decision = (args?.decision as string) ?? "rejected";
      const reason = (args?.reason as string) ?? "";
      const run = mockRcRuns.find((r) => r.id === rcRunId);
      if (!run) return Promise.reject({ kind: "not_found", message: `RC run not found: ${rcRunId}` });
      if (decision === "approved") {
        if ((run.status as string) === "failed") return Promise.reject({ kind: "invalid", message: `Cannot approve: run status is '${run.status}'` });
        if ((run.blocker_count as number) > 0) return Promise.reject({ kind: "invalid", message: `Cannot approve: blocker_count=${run.blocker_count}` });
        if ((run.tests_failed as number) > 0) return Promise.reject({ kind: "invalid", message: `Cannot approve: tests_failed=${run.tests_failed}` });
        if ((run.tests_flaky as number) > 0) return Promise.reject({ kind: "invalid", message: `Cannot approve: tests_flaky=${run.tests_flaky}` });
      }
      const gateEvent: Record<string, unknown> = { id: String(Date.now() + Math.random()), created_at: new Date().toISOString(), rc_run_id: rcRunId, project_id: run.project_id, event_type: decision, actor: "operator", details_json: JSON.stringify({ reason }) };
      mockRcGateEvents.push(gateEvent);
      const approval: Record<string, unknown> = { id: String(Date.now() + Math.random()), created_at: new Date().toISOString(), rc_run_id: rcRunId, project_id: run.project_id, decision, reason, actor: "operator", gate_event_id: gateEvent.id };
      mockRcApprovals.push(approval);
      return r(approval);
    }

    case "export_release_candidate_report": {
      const pid = (args?.projectId as string) ?? "cinemaos-native";
      const runs = [...mockRcRuns.filter((r) => r.project_id === pid)].sort((a, b) => (b.created_at as string).localeCompare(a.created_at as string));
      const latestRun = runs[0] ?? null;
      const runId = latestRun?.id as string | undefined;
      const checkResults = runId ? mockRcCheckResults.filter((c) => c.rc_run_id === runId) : [];
      const gateEvents = runId ? mockRcGateEvents.filter((e) => e.rc_run_id === runId) : [];
      const approvals = runId ? mockRcApprovals.filter((a) => a.rc_run_id === runId) : [];
      return r({
        project_id: pid, exported_at: new Date().toISOString(),
        rc_run: latestRun, check_results: checkResults, gate_events: gateEvents, approvals,
        total_checks: (latestRun?.total_checks as number) ?? 0,
        blocker_count: (latestRun?.blocker_count as number) ?? 0,
        warning_count: (latestRun?.warning_count as number) ?? 0,
        score: (latestRun?.score as number) ?? 0,
      });
    }

    case "explain_release_candidate_blockers": {
      const pid = (args?.projectId as string) ?? "cinemaos-native";
      const runs = [...mockRcRuns.filter((r) => r.project_id === pid)].sort((a, b) => (b.created_at as string).localeCompare(a.created_at as string));
      const latestRun = runs[0] ?? null;
      const runId = latestRun?.id as string | undefined;
      const allChecks = runId ? mockRcCheckResults.filter((c) => c.rc_run_id === runId) : [];
      const blockers = allChecks.filter((c) => c.status === "fail" && (c.severity === "blocker" || c.severity === "critical"));
      const warnings = allChecks.filter((c) => c.status === "warn");
      const blockerCount = (latestRun?.blocker_count as number) ?? 0;
      const criticalCount = (latestRun?.critical_count as number) ?? 0;
      const testsFailed = (latestRun?.tests_failed as number) ?? 0;
      const testsFlaky = (latestRun?.tests_flaky as number) ?? 0;
      const score = (latestRun?.score as number) ?? 0;
      const canPass = blockerCount === 0 && testsFailed === 0 && testsFlaky === 0;
      const latestApproval = mockRcApprovals.filter((a) => a.project_id === pid).sort((a, b) => (b.created_at as string).localeCompare(a.created_at as string))[0] ?? null;
      const explanation = !latestRun
        ? "No RC run found. Create a run with create_release_candidate_run then run checks."
        : blockerCount > 0
          ? `${blockerCount} blocker(s) must be resolved before RC approval.`
          : testsFlaky > 0
            ? `${testsFlaky} flaky test(s) detected — fix before approval.`
            : testsFailed > 0
              ? `${testsFailed} test failure(s) must be resolved.`
              : "RC is ready for approval: no blockers, no failed/flaky tests.";
      const nextActions = canPass
        ? ["Create approval: create_release_candidate_approval(confirm=true, rc_run_id, 'approved').", "Export final RC report: export_release_candidate_report(project_id)."]
        : blockerCount > 0
          ? ["Resolve all blockers above, then re-run checks.", "Check Phase O release gate is approved."]
          : ["Fix flaky/failed tests, re-run RC checks."];
      return r({
        project_id: pid, can_pass: canPass,
        latest_run_status: (latestRun?.status as string) ?? "none",
        blocker_count: blockerCount, warning_count: warnings.length, critical_count: criticalCount,
        tests_failed: testsFailed, tests_flaky: testsFlaky, score,
        blockers, warnings, latest_approval: latestApproval,
        explanation, recommended_next_actions: nextActions,
      });
    }

    // ---- Phase Q: Native Workspace Layer ----
    case "save_native_workspace_layout": {
      const pid = (args?.projectId as string) ?? "cinemaos-native";
      const name = (args?.name as string) ?? "Default";
      const layoutJson = (args?.layoutJson as string) ?? "{}";
      const isDefault = (args?.isDefault as boolean) ?? false;
      const existing = mockWorkspaceLayouts.find((l) => l.project_id === pid && l.name === name);
      const now = new Date().toISOString();
      if (existing) {
        existing.updated_at = now;
        existing.layout_json = layoutJson;
        existing.is_default = isDefault ? 1 : existing.is_default;
        if (isDefault) mockWorkspaceLayouts.forEach((l) => { if (l !== existing) l.is_default = 0; });
        return r(existing);
      }
      if (isDefault) mockWorkspaceLayouts.forEach((l) => { l.is_default = 0; });
      const layout: Record<string, unknown> = {
        id: String(Date.now() + Math.random()), created_at: now, updated_at: now,
        project_id: pid, name, layout_json: layoutJson,
        is_default: isDefault ? 1 : 0, actor: "operator",
      };
      mockWorkspaceLayouts.push(layout);
      return r(layout);
    }

    case "list_native_workspace_layouts": {
      const pid = (args?.projectId as string) ?? "cinemaos-native";
      const filtered = mockWorkspaceLayouts.filter((l) => l.project_id === pid);
      filtered.sort((a, b) => (b.is_default as number) - (a.is_default as number));
      return r(filtered);
    }

    case "load_native_workspace_layout": {
      const layoutId = args?.layoutId as string;
      const layout = mockWorkspaceLayouts.find((l) => l.id === layoutId);
      if (!layout) return Promise.reject({ kind: "invalid", message: `Layout ${layoutId} not found` });
      return r(layout);
    }

    case "save_native_workspace_window": {
      const pid = (args?.projectId as string) ?? "cinemaos-native";
      const windowKey = (args?.windowKey as string) ?? "default";
      const now = new Date().toISOString();
      const existing = mockWorkspaceWindows.find((w) => w.project_id === pid && w.window_key === windowKey);
      if (existing) {
        Object.assign(existing, {
          updated_at: now, title: args?.title, module: args?.module,
          mode: args?.mode, x: args?.x, y: args?.y, width: args?.width, height: args?.height,
          z_index: args?.zIndex, pinned: args?.pinned ? 1 : 0,
          layout_id: (args?.layoutId as string) ?? "", state_json: (args?.stateJson as string) ?? "{}",
        });
        return r(existing);
      }
      const win: Record<string, unknown> = {
        id: String(Date.now() + Math.random()), created_at: now, updated_at: now, project_id: pid,
        window_key: windowKey, title: args?.title ?? "", module: args?.module ?? "",
        mode: args?.mode ?? "docked", x: args?.x ?? 0, y: args?.y ?? 0,
        width: args?.width ?? 480, height: args?.height ?? 360,
        z_index: args?.zIndex ?? 10, pinned: args?.pinned ? 1 : 0,
        layout_id: (args?.layoutId as string) ?? "", state_json: (args?.stateJson as string) ?? "{}",
        actor: "operator",
      };
      mockWorkspaceWindows.push(win);
      return r(win);
    }

    case "list_native_workspace_windows": {
      const pid = (args?.projectId as string) ?? "cinemaos-native";
      const layoutId = args?.layoutId as string | undefined;
      let filtered = mockWorkspaceWindows.filter((w) => w.project_id === pid);
      if (layoutId) filtered = filtered.filter((w) => w.layout_id === layoutId);
      filtered.sort((a, b) => (a.z_index as number) - (b.z_index as number));
      return r(filtered);
    }

    case "create_native_workspace_recovery_point": {
      const pid = (args?.projectId as string) ?? "cinemaos-native";
      const reason = (args?.reason as string) ?? "";
      const layoutId = (args?.layoutId as string) ?? "";
      const snapshotJson = JSON.stringify(mockWorkspaceWindows.filter((w) => w.project_id === pid));
      const now = new Date().toISOString();
      const rp: Record<string, unknown> = {
        id: String(Date.now() + Math.random()), created_at: now,
        project_id: pid, layout_id: layoutId, reason, snapshot_json: snapshotJson, actor: "operator",
      };
      mockWorkspaceRecoveryPoints.push(rp);
      mockWorkspaceEvents.push({
        id: String(Date.now() + Math.random()), created_at: now, project_id: pid,
        event_type: "recovery_point_created", severity: "info",
        message: `Recovery point created: ${reason || "manual"}`, metadata_json: "{}", actor: "system",
      });
      return r(rp);
    }

    case "restore_native_workspace_recovery_point": {
      if (!args?.confirm) return Promise.reject({ kind: "confirm_required", action: "restore_workspace", message: "restore_native_workspace_recovery_point requires confirm=true" });
      const recoveryPointId = args?.recoveryPointId as string;
      const rp = mockWorkspaceRecoveryPoints.find((r) => r.id === recoveryPointId);
      if (!rp) return Promise.reject({ kind: "invalid", message: `Recovery point ${recoveryPointId} not found` });
      const snapshot = JSON.parse(rp.snapshot_json as string) as Record<string, unknown>[];
      const pid = rp.project_id as string;
      const toRemove = mockWorkspaceWindows.filter((w) => w.project_id === pid);
      toRemove.forEach((w) => { const i = mockWorkspaceWindows.indexOf(w); if (i >= 0) mockWorkspaceWindows.splice(i, 1); });
      snapshot.forEach((w) => mockWorkspaceWindows.push({ ...w, id: String(Date.now() + Math.random()) }));
      mockWorkspaceEvents.push({
        id: String(Date.now() + Math.random()), created_at: new Date().toISOString(), project_id: pid,
        event_type: "recovery_point_restored", severity: "info",
        message: `Restored from recovery point ${recoveryPointId}`, metadata_json: "{}", actor: "system",
      });
      return r(rp);
    }

    case "register_native_workspace_shortcut": {
      const pid = (args?.projectId as string) ?? "cinemaos-native";
      const shortcutKey = (args?.shortcutKey as string) ?? "";
      const action = (args?.action as string) ?? "";
      const scope = (args?.scope as string) ?? "global";
      const now = new Date().toISOString();
      const existing = mockWorkspaceShortcuts.find((s) => s.project_id === pid && s.shortcut_key === shortcutKey);
      if (existing) {
        existing.updated_at = now; existing.action = action; existing.scope = scope;
        return r(existing);
      }
      const shortcut: Record<string, unknown> = {
        id: String(Date.now() + Math.random()), created_at: now, updated_at: now,
        project_id: pid, shortcut_key: shortcutKey, action, scope,
        enabled: 1, metadata_json: "{}", actor: "operator",
      };
      mockWorkspaceShortcuts.push(shortcut);
      return r(shortcut);
    }

    case "list_native_workspace_shortcuts": {
      const pid = (args?.projectId as string) ?? "cinemaos-native";
      const filtered = mockWorkspaceShortcuts.filter((s) => s.project_id === pid && s.enabled === 1);
      return r(filtered);
    }

    case "export_native_workspace_report": {
      const pid = (args?.projectId as string) ?? "cinemaos-native";
      const layouts = mockWorkspaceLayouts.filter((l) => l.project_id === pid);
      const windows = mockWorkspaceWindows.filter((w) => w.project_id === pid);
      const shortcuts = mockWorkspaceShortcuts.filter((s) => s.project_id === pid && s.enabled === 1);
      const events = mockWorkspaceEvents.filter((e) => e.project_id === pid).slice(-20);
      const recoveryPoints = mockWorkspaceRecoveryPoints.filter((rp) => rp.project_id === pid).slice(-5);
      return r({
        project_id: pid, exported_at: new Date().toISOString(),
        layouts, windows, shortcuts, events, recovery_points: recoveryPoints,
        total_layouts: layouts.length, total_windows: windows.length, total_shortcuts: shortcuts.length,
      });
    }

    // ---- Phase R: Tauri Native Bridge ----
    case "detect_tauri_native_capabilities": {
      const pid = (args?.projectId as string) ?? "cinemaos-native";
      const CAPS = [
        { capability_name: "tauri_runtime",           available: 1, source: "tauri_runtime",       notes: "Tauri 2 runtime active" },
        { capability_name: "window_title_update",      available: 1, source: "tauri_api",           notes: "setTitle via @tauri-apps/api/window" },
        { capability_name: "window_state_read",        available: 1, source: "tauri_api",           notes: "innerSize/outerPosition via @tauri-apps/api/window" },
        { capability_name: "window_state_write",       available: 1, source: "tauri_api",           notes: "setSize/setPosition via @tauri-apps/api/window" },
        { capability_name: "app_menu_bridge",          available: 1, source: "tauri_menu",          notes: "tauri::menu native macOS menu bar" },
        { capability_name: "global_shortcut_plugin",   available: 0, source: "plugin_not_installed", notes: "tauri-plugin-global-shortcut not in Cargo.toml; browser fallback active" },
        { capability_name: "browser_shortcut_fallback",available: 1, source: "browser_api",         notes: "window.addEventListener keydown fallback always active" },
        { capability_name: "css_floating_panels",      available: 1, source: "react_css",           notes: "CSS-positioned React floating panels (Phase Q)" },
        { capability_name: "sqlite_native_persistence",available: 1, source: "tauri_plugin_sql",    notes: "tauri-plugin-sql with sqlx migrations" },
        { capability_name: "macos_safe_area_shell",    available: 1, source: "tauri_conf",          notes: "titleBarStyle:Overlay, hiddenTitle:true, macOSPrivateApi:true" },
      ];
      mockNativeCapabilities.length = 0;
      CAPS.forEach((cap) => {
        const row = { id: String(Date.now() + Math.random()), created_at: new Date().toISOString(), updated_at: new Date().toISOString(), project_id: pid, actor: "system", ...cap };
        mockNativeCapabilities.push(row);
      });
      return r([...mockNativeCapabilities]);
    }
    case "list_tauri_native_capabilities": {
      const pid = (args?.projectId as string) ?? "cinemaos-native";
      return r(mockNativeCapabilities.filter((c) => c.project_id === pid));
    }
    case "save_tauri_window_state": {
      const pid = (args?.projectId as string) ?? "cinemaos-native";
      const wk = (args?.windowKey as string) ?? "main";
      const idx = mockNativeWindowStates.findIndex((w) => w.project_id === pid && w.window_key === wk);
      const row = {
        id: idx >= 0 ? (mockNativeWindowStates[idx].id as string) : String(Date.now() + Math.random()),
        created_at: idx >= 0 ? (mockNativeWindowStates[idx].created_at as string) : new Date().toISOString(),
        updated_at: new Date().toISOString(),
        project_id: pid, window_key: wk,
        title: (args?.title as string) ?? "",
        x: (args?.x as number) ?? 0, y: (args?.y as number) ?? 0,
        width: (args?.width as number) ?? 1440, height: (args?.height as number) ?? 900,
        is_maximized: args?.isMaximized ? 1 : 0,
        is_fullscreen: args?.isFullscreen ? 1 : 0,
        is_focused: args?.isFocused ? 1 : 0,
        state_json: (args?.stateJson as string) ?? "{}",
        actor: "system",
      };
      if (idx >= 0) mockNativeWindowStates[idx] = row; else mockNativeWindowStates.push(row);
      return r(row);
    }
    case "list_tauri_window_states": {
      const pid = (args?.projectId as string) ?? "cinemaos-native";
      return r(mockNativeWindowStates.filter((w) => w.project_id === pid));
    }
    case "register_tauri_shortcut": {
      const pid = (args?.projectId as string) ?? "cinemaos-native";
      const sk = (args?.shortcutKey as string) ?? "";
      const idx = mockNativeShortcuts.findIndex((s) => s.project_id === pid && s.shortcut_key === sk);
      const row = {
        id: idx >= 0 ? (mockNativeShortcuts[idx].id as string) : String(Date.now() + Math.random()),
        created_at: idx >= 0 ? (mockNativeShortcuts[idx].created_at as string) : new Date().toISOString(),
        updated_at: new Date().toISOString(),
        project_id: pid, shortcut_key: sk,
        action: (args?.action as string) ?? "",
        scope: (args?.scope as string) ?? "global",
        native_registered: args?.nativeRegistered ? 1 : 0,
        fallback_registered: args?.fallbackRegistered !== false ? 1 : 0,
        enabled: 1, actor: "system",
      };
      if (idx >= 0) mockNativeShortcuts[idx] = row; else mockNativeShortcuts.push(row);
      return r(row);
    }
    case "list_tauri_shortcuts": {
      const pid = (args?.projectId as string) ?? "cinemaos-native";
      return r(mockNativeShortcuts.filter((s) => s.project_id === pid && s.enabled === 1));
    }
    case "record_tauri_menu_event": {
      const pid = (args?.projectId as string) ?? "cinemaos-native";
      const ev = {
        id: String(Date.now() + Math.random()),
        created_at: new Date().toISOString(),
        project_id: pid,
        menu_id: (args?.menuId as string) ?? "",
        label: (args?.label as string) ?? "",
        action: (args?.action as string) ?? "",
        source: (args?.source as string) ?? "app_menu",
        actor: "system",
      };
      mockNativeMenuEvents.push(ev);
      return r(ev);
    }
    case "export_tauri_native_bridge_report": {
      const pid = (args?.projectId as string) ?? "cinemaos-native";
      const caps = mockNativeCapabilities.filter((c) => c.project_id === pid);
      const wins = mockNativeWindowStates.filter((w) => w.project_id === pid);
      const shorts = mockNativeShortcuts.filter((s) => s.project_id === pid && s.enabled === 1);
      const menus = mockNativeMenuEvents.filter((e) => e.project_id === pid).slice(-20);
      const bridge = mockNativeBridgeEvents.filter((e) => e.project_id === pid).slice(-20);
      return r({
        project_id: pid, exported_at: new Date().toISOString(), redacted: true,
        capabilities: caps, window_states: wins, shortcuts: shorts, menu_events: menus, bridge_events: bridge,
        total_capabilities: caps.length, total_window_states: wins.length,
        total_shortcuts: shorts.length, total_menu_events: menus.length,
      });
    }

    // Phase V: Runtime Diagnostics
    case "run_runtime_diagnostics": {
      const pid = (args?.projectId as string) ?? "cinemaos-native";
      const actor = (args?.actor as string) ?? "system";
      const event = {
        id: mockDiagnosticsEvents.length + 1,
        created_at: new Date().toISOString(),
        project_id: pid,
        level: "info",
        category: "diagnostics",
        message: "runtime_diagnostics_run",
        details_json: null,
        actor,
      };
      mockDiagnosticsEvents.push(event);
      return r(mockDiagnosticsEvents.filter((e) => e.project_id === pid).slice(-100).reverse());
    }
    case "export_diagnostics_report": {
      const pid = (args?.projectId as string) ?? "cinemaos-native";
      const events = mockDiagnosticsEvents.filter((e) => e.project_id === pid);
      return r({
        project_id: pid,
        exported_at: new Date().toISOString(),
        redacted: true,
        events,
        total_events: events.length,
      });
    }
    case "clear_diagnostics_events": {
      const pid = (args?.projectId as string) ?? "cinemaos-native";
      const count = mockDiagnosticsEvents.filter((e) => e.project_id === pid).length;
      mockDiagnosticsEvents.splice(0, mockDiagnosticsEvents.length,
        ...mockDiagnosticsEvents.filter((e) => e.project_id !== pid));
      return r(count);
    }

    default:
      // eslint-disable-next-line no-console
      console.info(`[mockBackend] ${cmd}`, args ?? {});
      return r(undefined);
  }
}

function mockSimpleHash(s: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = (h * 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, "0");
}

type DiffRowMock = { path: string; change_type: string; left_value: unknown; right_value: unknown };

function mockDiffJson(left: unknown, right: unknown, path: string, rows: DiffRowMock[] = []): DiffRowMock[] {
  if (rows.length >= 500) return rows;
  const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
  const isArr = (v: unknown): v is unknown[] => Array.isArray(v);

  if (isObj(left) && isObj(right)) {
    const keys = [...new Set([...Object.keys(left), ...Object.keys(right)])].sort();
    for (const key of keys) {
      if (rows.length >= 500) break;
      const child = path ? `${path}.${key}` : key;
      if (key in left && key in right) mockDiffJson(left[key], right[key], child, rows);
      else if (key in left) rows.push({ path: child, change_type: "removed", left_value: left[key], right_value: null });
      else rows.push({ path: child, change_type: "added", left_value: null, right_value: right[key] });
    }
  } else if (isArr(left) && isArr(right)) {
    const max = Math.max(left.length, right.length);
    for (let i = 0; i < max && rows.length < 500; i++) {
      const child = `${path}[${i}]`;
      if (i < left.length && i < right.length) mockDiffJson(left[i], right[i], child, rows);
      else if (i < left.length) rows.push({ path: child, change_type: "removed", left_value: left[i], right_value: null });
      else rows.push({ path: child, change_type: "added", left_value: null, right_value: right[i] });
    }
  } else if (left !== right) {
    rows.push({ path, change_type: "changed", left_value: left, right_value: right });
  }
  return rows;
}

function mockDraftContent(artifactType: string): unknown {
  switch (artifactType) {
    case "scene_plan":
      return {
        title: "Mock Scene Plan",
        summary: "A mock scene plan generated in browser mode.",
        scenes: [
          { title: "Opening", purpose: "Establish world", visual_style: "Wide establishing shot", beats: ["Hook", "Setup"] },
          { title: "Rising Action", purpose: "Build tension", visual_style: "Close-up, handheld", beats: ["Conflict", "Turn"] },
          { title: "Climax", purpose: "Resolution", visual_style: "Dynamic movement", beats: ["Peak", "Resolution"] },
        ],
      };
    case "prompt_pack":
      return {
        pack_title: "Mock Prompt Pack",
        prompts: [
          { label: "Opening Narration", route: "text", prompt: "A lone figure stands at dawn, the city silent behind them." },
          { label: "Title Card", route: "text", prompt: "Bold white text on black: 'Last Fare'" },
          { label: "Establishing Shot", route: "image_future", prompt: "Wide aerial shot of city at golden hour, vertical 9:16 format" },
        ],
      };
    case "character_bible":
      return {
        characters: [
          { name: "Alex", role: "Protagonist", traits: ["determined", "resourceful"], visual_notes: "30s, urban casual", voice_notes: "Low, measured tone" },
          { name: "Jordan", role: "Antagonist", traits: ["calculating", "charming"], visual_notes: "40s, sharp suit", voice_notes: "Smooth, confident" },
        ],
      };
    case "location_bible":
      return {
        locations: [
          { name: "Downtown Crossing", mood: "Tense", visual_notes: "Neon reflections on wet pavement", lighting: "High contrast, artificial", constraints: ["Vertical framing required", "Avoid wide shots"] },
          { name: "Safe House", mood: "Claustrophobic", visual_notes: "Sparse furniture, single lamp", lighting: "Warm, single source", constraints: ["No exterior shots"] },
        ],
      };
    case "qa_suggestions":
      return {
        suggestions: [
          { severity: "medium", area: "Captions", issue: "Caption duration exceeds shot length", suggested_fix: "Trim captions to fit within shot boundaries", safe_to_auto_apply: true },
          { severity: "low", area: "Audio", issue: "Audio levels not normalized", suggested_fix: "Apply -16 LUFS normalization pass", safe_to_auto_apply: false },
          { severity: "high", area: "Render", issue: "No approved clips assigned to 3 shots", suggested_fix: "Assign clips or use placeholder before render", safe_to_auto_apply: false },
        ],
      };
    default:
      return {};
  }
}

function countDraftRows(draft: Record<string, unknown>): number {
  try {
    const content = JSON.parse(draft.content_json as string);
    if (draft.artifact_type === "scene_plan") return (content.scenes ?? []).length;
    if (draft.artifact_type === "prompt_pack") return (content.prompts ?? []).length;
    if (draft.artifact_type === "character_bible") return (content.characters ?? []).length;
    if (draft.artifact_type === "location_bible") return (content.locations ?? []).length;
  } catch {
    return 0;
  }
  return 0;
}

function mockCapabilities() {
  const caps = [
    {
      model_name: "gemini-2.0-flash",
      display_name: "Gemini 2.0 Flash",
      version: "2.0",
      supported_actions: ["generateContent", "countTokens"],
      input_token_limit: 1048576,
      output_token_limit: 8192,
      capability_kind: "text_generation",
      available: true,
      notes: "Available for text + structured JSON",
    },
    {
      model_name: "text-embedding-004",
      display_name: "Text Embedding 004",
      version: "004",
      supported_actions: ["embedContent"],
      input_token_limit: 2048,
      output_token_limit: 0,
      capability_kind: "embedding",
      available: true,
      notes: "Available for embed use",
    },
  ];
  return {
    discovered_at: new Date().toISOString().replace(/\.\d{3}Z$/, "Z"),
    total_models: caps.length,
    text_generation: true,
    structured_json: true,
    image_generation_available: false,
    veo_video_available: false,
    embedding_available: true,
    capabilities: caps,
    disabled_routes: [
      { route: "gemini_image", reason: "No image generation model available for this key" },
      { route: "veo_video",    reason: "No Veo model available for this key" },
    ],
  };
}
