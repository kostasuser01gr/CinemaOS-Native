// commands/index.ts — typed bindings to every Rust #[tauri::command].
// This is the ONLY place the frontend touches Tauri's invoke(); everything
// else imports these functions. Keeps the boundary auditable and mockable.
//
// In the browser prototype there is no Tauri runtime, so `call` falls back to a
// registered mock (see src/store/mockBackend.ts) — the same store works in both.

import type {
  Estimate, ResolvedCommand, ExecResult, RouteInfo,
  QaReport, StartedRender, CreditSummary,
  GeminiKeyStatus, GeminiKeyTest, LiveGeminiResult,
  DiagnosticResult, SelfHealSummary,
  QaAutofixReport, SecurityAuditResult, CostAuditResult,
  DeliveryPack, DriveOAuthStart, DriveStatus, DriveUploadResult, DriveVerifyResult,
  DebugBundleResult, LiveAcceptanceStatus,
  FirstRunDiagnostics,
  GeminiCapabilitiesResult,
  GatedTextResult, GatedStructuredResult,
  AIDraftArtifact, AIDraftGenerateResult, AIDraftCommitResult,
  AIDraftVersion, AIDraftReviewEvent, DiffResult, CommitPreview,
  AICommitPlan, AICommitPlanResult, AICommitApplyResult, AICommitRevertResult,
  AICommitSnapshot, AICommitUndoRecord, CommitConflictResult, AICommitAuditPack,
  AICommitQueueRow, AICommitPlanLink, AICommitResolutionSuggestion,
  AICommitMergeGroup, AICommitMergeGroupResult, AICommitMergeApplyResult,
  AICommitPlanComparison, AICommitQueueReport,
  AICommitMetricsSnapshot, AICommitFailureReplay, AICommitReviewAnalytics,
  AICommitHealthCheck, AICommitBlockerExplanation, AICommitObservabilityReport,
  NativeWorkspaceLayout, NativeWorkspaceWindow, NativeWorkspaceShortcut,
  NativeWorkspaceRecoveryPoint, NativeWorkspaceReport,
} from "./types";
import type {
  Project, Shot, AgentRun, AgentRunSummary, WorkflowNode, WorkflowEdge,
  ProjectSnapshot, SelfHealReport, HealthCheck, AssetHealth,
} from "@lib/db/types";

type Invoke = <T>(cmd: string, args?: Record<string, unknown>) => Promise<T>;

let _invoke: Invoke | null = null;

/** Wire the real Tauri invoke (native) or a mock (browser prototype). */
export function configureInvoke(fn: Invoke) { _invoke = fn; }

async function call<T>(cmd: string, args?: Record<string, unknown>): Promise<T> {
  if (!_invoke) throw new Error(`invoke not configured for "${cmd}"`);
  return _invoke<T>(cmd, args);
}

// ---- system / health / load* ----
export const system = {
  health: () => call<{ db_connected: boolean; db_path: string; seeded: boolean; ffmpeg: BinStatus; ffprobe: BinStatus; storage_root: string }>("system_health"),
  dbInit: () => call<{ db_connected: boolean; db_path: string; seeded: boolean; ffmpeg: BinStatus; ffprobe: BinStatus; storage_root: string }>("db_init"),
  dbHealth: () => call<{ db_connected: boolean; db_path: string; seeded: boolean; ffmpeg: BinStatus; ffprobe: BinStatus; storage_root: string }>("db_health"),
  seed: () => call<boolean>("db_seed"),
  seedIfEmpty: () => call<boolean>("seed_if_empty"),
  loadProject: (id: string) => call<Project>("load_project", { id }),
  loadScenes: (project_id: string) => call<unknown[]>("load_scenes", { projectId: project_id }),
  loadShots: (project_id: string) => call<Shot[]>("load_shots", { projectId: project_id }),
  loadAssets: (project_id: string) => call<unknown[]>("load_assets", { projectId: project_id }),
  loadCaptions: (project_id: string) => call<unknown[]>("load_captions", { projectId: project_id }),
  loadTimeline: (project_id: string) => call<{ tracks: unknown[]; items: unknown[] }>("load_timeline", { projectId: project_id }),
  loadRenderJobs: (project_id: string) => call<unknown[]>("load_render_jobs", { projectId: project_id }),
  loadQa: (project_id: string) => call<QaReport>("load_qa", { projectId: project_id }),
  loadLogs: (project_id: string) => call<unknown[]>("load_logs", { projectId: project_id }),
  loadCharacters: (project_id: string) => call<unknown[]>("load_characters", { projectId: project_id }),
  loadLocations: (project_id: string) => call<unknown[]>("load_locations", { projectId: project_id }),
  loadRoutes: () => call<unknown[]>("load_routes"),
  loadCredits: (project_id: string) => call<CreditSummary>("load_credits", { projectId: project_id }),
};

export interface BinStatus { name: string; found: boolean; source: string; version?: string | null; path?: string | null }

// ---- project / story ----
export const project = {
  list: () => call<Project[]>("project_list"),
  create: (p: Partial<Project>) => call<Project>("project_create", { p }),
  duplicate: (id: string) => call<Project>("project_duplicate", { id }),
  archive: (id: string, archived: boolean) => call<void>("project_archive", { id, archived }),
  exportJson: (id: string) => call<string>("project_export_json", { id }),
  restoreVersion: (id: string, label: string) => call<void>("project_restore_version", { id, label }),
  adaptScript: (project_id: string, confirm: boolean) => call<number>("script_adapt", { projectId: project_id, confirm }),
  planScenes: (project_id: string) => call<void>("scenes_plan", { projectId: project_id }),
  generateShots: (project_id: string) => call<Shot[]>("shots_generate", { projectId: project_id }),
  updateShot: (id: string, field: string, value: unknown) => call<void>("shot_update", { patch: { id, field, value } }),
  generatePrompts: (project_id: string, confirm: boolean) => call<{ count: number }>("prompts_generate", { projectId: project_id, confirm }),
};

// ---- generation ----
export const gen = {
  estimate: (project_id: string, route: string) => call<Estimate>("gen_estimate", { projectId: project_id, route }),
  queueImages: (project_id: string, confirm: boolean) => call<number>("gen_queue_images", { projectId: project_id, confirm }),
  queueVeo: (project_id: string, confirm: boolean) => call<number>("gen_queue_veo", { projectId: project_id, confirm }),
  runItem: (item_id: string) => call<void>("gen_run_item", { itemId: item_id }),
  retry: (item_id: string) => call<void>("gen_retry", { itemId: item_id }),
  importAsset: (project_id: string, shot_id: string | null, src_path: string, kind: string) =>
    call<string>("gen_import_asset", { projectId: project_id, shotId: shot_id, srcPath: src_path, kind }),
  rate: (asset_id: string, rating: number) => call<void>("asset_rate", { assetId: asset_id, rating }),
  assign: (shot_id: string, asset_id: string) => call<void>("asset_assign", { shotId: shot_id, assetId: asset_id }),
};

// ---- timeline / captions / audio ----
export const timeline = {
  assemble: (project_id: string) => call<void>("timeline_assemble", { projectId: project_id }),
  updateClip: (item_id: string, field: string, value: unknown) => call<void>("timeline_update_clip", { patch: { item_id, field, value } }),
  split: (item_id: string, at: number) => call<void>("timeline_split", { itemId: item_id, at }),
  reorder: (from_id: string, to_id: string) => call<void>("timeline_reorder", { fromId: from_id, toId: to_id }),
  captionsGenerate: (project_id: string) => call<number>("captions_generate", { projectId: project_id }),
  exportSrt: (project_id: string) => call<string>("captions_export_srt", { projectId: project_id }),
  audioMix: (project_id: string) => call<void>("audio_mix", { projectId: project_id }),
};

// ---- render / qa ----
export const render = {
  previewCommand: (project_id: string, preset: string) => call<string[][]>("render_preview_command", { projectId: project_id, preset }),
  start: (project_id: string, preset: string, confirm: boolean) => call<StartedRender>("render_start", { projectId: project_id, preset, confirm }),
  cancel: (job_id: string) => call<void>("render_cancel", { jobId: job_id }),
  probe: (job_id: string) => call<string>("render_probe", { jobId: job_id }),
  qa: (project_id: string) => call<QaReport>("qa_run", { projectId: project_id }),
};

// ---- creds / routes ----
export const creds = {
  status: () => call<GeminiKeyStatus>("gemini_key_status"),
  saveGeminiKey: (key: string) => call<GeminiKeyStatus>("save_gemini_key", { key }),
  rotateGeminiKey: (key: string) => call<GeminiKeyStatus>("rotate_gemini_key", { key }),
  deleteGeminiKey: () => call<GeminiKeyStatus>("delete_gemini_key"),
  testGeminiKey: () => call<GeminiKeyTest>("test_gemini_key"),
  testGeminiKeyLive: (project_id: string, confirm: boolean) =>
    call<LiveGeminiResult>("test_gemini_key_live", { projectId: project_id, confirm }),
  listGeminiModels: () => call<string[]>("list_gemini_models"),
  listGeminiModelsLive: (project_id: string, confirm: boolean) =>
    call<LiveGeminiResult>("list_gemini_models_live", { projectId: project_id, confirm }),
  generateText: (request: unknown) => call<{ text: string; model: string }>("generate_text", { request }),
  generateTextLiveSmoke: (project_id: string, confirm: boolean) =>
    call<LiveGeminiResult>("generate_text_live_smoke", { projectId: project_id, confirm }),
  generateStructuredJson: (request: unknown) => call<unknown>("generate_structured_json", { request }),
  generateStructuredJsonLiveSmoke: (project_id: string, confirm: boolean) =>
    call<LiveGeminiResult>("generate_structured_json_live_smoke", { projectId: project_id, confirm }),
  detectRoutes: () => call<RouteInfo[]>("routes_detect"),
};

// ---- delivery pack (Phase D) ----
export const delivery = {
  build:         (project_id: string)  => call<DeliveryPack>('build_delivery_pack',    { projectId: project_id }),
  openFolder:    (project_id: string)  => call<string>('open_delivery_folder',          { projectId: project_id }),
  list:          (project_id: string)  => call<DeliveryPack[]>('list_delivery_packs',  { projectId: project_id }),
  getStatus:     (project_id: string)  => call<DeliveryPack | null>('get_delivery_status', { projectId: project_id }),
};

// ---- Drive OAuth + upload (Phase D) ----
export const driveOAuth = {
  start:          ()                                        => call<DriveOAuthStart>('drive_oauth_start'),
  callback:       (code: string, state_token: string)      => call<DriveStatus>('drive_oauth_callback', { code, stateToken: state_token }),
  status:         ()                                        => call<DriveStatus>('drive_oauth_status'),
  disconnect:     ()                                        => call<DriveStatus>('drive_oauth_disconnect'),
  createFolder:   (project_id: string, confirm: boolean)   => call<string>('drive_create_project_folder', { projectId: project_id, confirm }),
  uploadPack:     (project_id: string, pack_id: string, confirm: boolean) =>
                    call<DriveUploadResult>('drive_upload_delivery_pack', { projectId: project_id, packId: pack_id, confirm }),
  verify:         (project_id: string, pack_id: string)    => call<DriveVerifyResult>('drive_verify_upload', { projectId: project_id, packId: pack_id }),
  getShareLink:   (project_id: string, pack_id: string)    => call<string>('drive_get_share_link', { projectId: project_id, packId: pack_id }),
};

// ---- chat ----
export const chat = {
  resolve: (project_id: string, text: string) => call<ResolvedCommand>("chat_resolve", { projectId: project_id, text }),
  execute: (project_id: string, action: string, args: unknown, confirm: boolean) =>
    call<ExecResult>("chat_execute", { projectId: project_id, action, args, confirm }),
};

// ---- agents ----
export interface AgentDescriptor { key: string; label: string; description: string }

export const agents = {
  listAgents:           ()                          => call<AgentDescriptor[]>('list_agents'),
  runAgent:             (project_id: string, agent: string) => call<AgentRun>('run_agent', { projectId: project_id, agent }),
  runDirector:          (project_id: string) => call<AgentRun>('agent_run_director',          { projectId: project_id }),
  runProducer:          (project_id: string) => call<AgentRun>('agent_run_producer',           { projectId: project_id }),
  runEditor:            (project_id: string) => call<AgentRun>('agent_run_editor',             { projectId: project_id }),
  runQaSupervisor:      (project_id: string) => call<AgentRun>('agent_run_qa_supervisor',      { projectId: project_id }),
  runSelfHealing:       (project_id: string) => call<AgentRun>('agent_run_self_healing',       { projectId: project_id }),
  runSecurity:          (project_id: string) => call<AgentRun>('agent_run_security',           { projectId: project_id }),
  runCostController:    (project_id: string) => call<AgentRun>('agent_run_cost_controller',    { projectId: project_id }),
  listRuns:             (project_id: string, limit = 50) => call<AgentRun[]>('agents_list_runs', { projectId: project_id, limit }),
  runAll:               (project_id: string) => call<AgentRunSummary[]>('agents_run_all',      { projectId: project_id }),
};

// ---- QA autofix (Phase C) ----
export const qaAutofix = {
  run: (project_id: string) => call<QaAutofixReport>('qa_autofix_project', { projectId: project_id }),
};

// ---- audits (Phase C) ----
export const audit = {
  security: (project_id?: string) => call<SecurityAuditResult>('audit_security', { projectId: project_id ?? null }),
  cost:     (project_id: string)  => call<CostAuditResult>('audit_cost',         { projectId: project_id }),
};

// ---- workflow graph ----
export const workflow = {
  refresh:           (project_id: string) => call<WorkflowNode[]>('workflow_refresh',              { projectId: project_id }),
  deriveGraphStatus: (project_id: string) => call<WorkflowNode[]>('derive_workflow_graph_status',  { projectId: project_id }),
  listNodes:         (project_id: string) => call<WorkflowNode[]>('workflow_nodes_list',            { projectId: project_id }),
  listEdges:         (project_id: string) => call<WorkflowEdge[]>('workflow_edges_list',            { projectId: project_id }),
  updateNodeStatus:  (project_id: string, kind: string, status: string, error?: string) =>
    call<void>('update_workflow_node_status', { projectId: project_id, kind, status, error }),
};

// ---- snapshots / health ----
export const snapshots = {
  create:       (project_id: string, label: string, trigger?: string) =>
    call<string>('create_project_snapshot', { projectId: project_id, label, trigger }),
  list:         (project_id: string) => call<ProjectSnapshot[]>('list_project_snapshots', { projectId: project_id }),
  recordHealth: () => call<string>('record_health_check'),
};

// ---- self-heal / health (Phase B) ----
export const health = {
  diagnose:        (project_id: string) => call<DiagnosticResult>('diagnose_project',       { projectId: project_id }),
  selfHeal:        (project_id: string) => call<SelfHealSummary>('self_heal_project',        { projectId: project_id }),
  scanAssets:      (project_id: string) => call<AssetHealth[]>('scan_asset_health',          { projectId: project_id }),
  listReports:     (project_id: string, limit?: number) => call<SelfHealReport[]>('list_self_heal_reports', { projectId: project_id, limit }),
  listChecks:      (limit?: number) => call<HealthCheck[]>('list_health_checks',             { limit }),
};

// ---- debug bundle + live acceptance probes (Phase E) ----
export const debug = {
  exportBundle:    ()  => call<DebugBundleResult>('export_debug_bundle'),
  liveGeminiCheck: ()  => call<LiveAcceptanceStatus>('live_gemini_check'),
  liveDriveCheck:  ()  => call<LiveAcceptanceStatus>('live_drive_check'),
};

// ---- native packaging + first-run diagnostics (Phase F) ----
export const native = {
  firstRunDiagnostics: () => call<FirstRunDiagnostics>('first_run_diagnostics'),
};

// ---- Gemini capability discovery (Phase H) ----
export const capabilities = {
  discover: (confirm: boolean) =>
    call<GeminiCapabilitiesResult>('discover_gemini_capabilities', { confirm }),
  get: () => call<GeminiCapabilitiesResult | null>('get_gemini_capabilities'),
};

// ---- Gated generation (Phase I) ----
export const genGated = {
  generateText: (confirm: boolean, prompt: string, model?: string, system?: string, action?: string) =>
    call<GatedTextResult>('generate_text_gated', { confirm, prompt, model, system, action }),
  generateStructuredJson: (confirm: boolean, prompt: string, schema: unknown, model?: string, system?: string, action?: string) =>
    call<GatedStructuredResult>('generate_structured_json_gated', { confirm, prompt, schema, model, system, action }),
};

// ---- AI workflow authoring (Phase J) ----
export const aiDrafts = {
  generateScenePlan:      (confirm: boolean, project_id: string, brief: string) =>
    call<AIDraftGenerateResult>('generate_scene_plan_draft',      { confirm, projectId: project_id, brief }),
  generatePromptPack:     (confirm: boolean, project_id: string, brief: string, scene_id?: string) =>
    call<AIDraftGenerateResult>('generate_prompt_pack_draft',     { confirm, projectId: project_id, brief, sceneId: scene_id }),
  generateCharacterBible: (confirm: boolean, project_id: string, brief: string) =>
    call<AIDraftGenerateResult>('generate_character_bible_draft', { confirm, projectId: project_id, brief }),
  generateLocationBible:  (confirm: boolean, project_id: string, brief: string) =>
    call<AIDraftGenerateResult>('generate_location_bible_draft',  { confirm, projectId: project_id, brief }),
  generateQaSuggestions:  (confirm: boolean, project_id: string) =>
    call<AIDraftGenerateResult>('generate_qa_suggestions_draft',  { confirm, projectId: project_id }),
  list:    (project_id: string)                               => call<AIDraftArtifact[]>('list_ai_draft_artifacts',    { projectId: project_id }),
  get:     (id: string)                                       => call<AIDraftArtifact>('get_ai_draft_artifact',        { id }),
  approve: (confirm: boolean, id: string)                     => call<AIDraftArtifact>('approve_ai_draft_artifact',    { confirm, id }),
  reject:  (confirm: boolean, id: string, reason?: string)    => call<AIDraftArtifact>('reject_ai_draft_artifact',     { confirm, id, reason }),
  commit:  (confirm: boolean, id: string)                     => call<AIDraftCommitResult>('commit_ai_draft_artifact', { confirm, id }),
};

// ---- Safe Commit Orchestrator (Phase L) ----
export const aiCommitOrchestrator = {
  planCommit:      (draft_id: string)                           => call<AICommitPlanResult>('plan_ai_draft_commit',          { draftId: draft_id }),
  getPlan:         (id: string)                                  => call<AICommitPlanResult>('get_ai_commit_plan',            { id }),
  listPlans:       (project_id: string)                          => call<AICommitPlan[]>('list_ai_commit_plans',              { projectId: project_id }),
  applyPlan:       (confirm: boolean, plan_id: string)           => call<AICommitApplyResult>('apply_ai_commit_plan',         { confirm, planId: plan_id }),
  revertPlan:      (confirm: boolean, plan_id: string)           => call<AICommitRevertResult>('revert_ai_commit_plan',       { confirm, planId: plan_id }),
  getSnapshot:     (id: string)                                  => call<AICommitSnapshot>('get_ai_commit_snapshot',          { id }),
  getUndoRecord:   (plan_id: string)                             => call<AICommitUndoRecord>('get_ai_commit_undo_record',     { planId: plan_id }),
  validatePlan:    (plan_id: string)                             => call<AICommitPlanResult>('validate_ai_commit_plan',       { planId: plan_id }),
  inspectConflicts:(draft_id: string)                            => call<CommitConflictResult>('inspect_ai_commit_conflicts', { draftId: draft_id }),
  exportAuditPack: (plan_id: string)                             => call<AICommitAuditPack>('export_ai_commit_audit_pack',   { planId: plan_id }),
};

// ---- Commit Intelligence + Plan Merge + Human Review Queue (Phase M) ----
export const aiCommitIntelligence = {
  enqueue:             (plan_id: string, priority?: string)                       => call<AICommitQueueRow>('enqueue_ai_commit_plan',                        { planId: plan_id, priority }),
  listQueue:           (project_id: string)                                        => call<AICommitQueueRow[]>('list_ai_commit_review_queue',                 { projectId: project_id }),
  updateQueueStatus:   (confirm: boolean, queue_id: string, status: string, notes?: string) =>
                         call<AICommitQueueRow>('update_ai_commit_queue_status',   { confirm, queueId: queue_id, status, notes }),
  comparePlans:        (left_plan_id: string, right_plan_id: string)               => call<AICommitPlanComparison>('compare_ai_commit_plans',                 { leftPlanId: left_plan_id, rightPlanId: right_plan_id }),
  inspectPlanLinks:    (project_id: string)                                        => call<AICommitPlanLink[]>('inspect_ai_commit_plan_links',                { projectId: project_id }),
  generateSuggestions: (plan_id: string)                                           => call<AICommitResolutionSuggestion[]>('generate_ai_commit_resolution_suggestions', { planId: plan_id }),
  applySuggestion:     (confirm: boolean, suggestion_id: string)                   => call<AICommitResolutionSuggestion>('apply_ai_commit_resolution_suggestion', { confirm, suggestionId: suggestion_id }),
  createMergeGroup:    (project_id: string, plan_ids: string[], title?: string)    => call<AICommitMergeGroupResult>('create_ai_commit_merge_group',          { projectId: project_id, planIds: plan_ids, title }),
  validateMergeGroup:  (group_id: string)                                          => call<AICommitMergeGroupResult>('validate_ai_commit_merge_group',         { groupId: group_id }),
  applyMergeGroup:     (confirm: boolean, group_id: string)                        => call<AICommitMergeApplyResult>('apply_ai_commit_merge_group',            { confirm, groupId: group_id }),
  rejectMergeGroup:    (confirm: boolean, group_id: string, reason?: string)       => call<AICommitMergeGroup>('reject_ai_commit_merge_group',                { confirm, groupId: group_id, reason }),
  exportQueueReport:   (project_id: string)                                        => call<AICommitQueueReport>('export_ai_commit_queue_report',              { projectId: project_id }),
};

// ---- AI draft review + versioning (Phase K) ----
export const aiDraftReview = {
  listVersions:    (draft_id: string)                                               => call<AIDraftVersion[]>('list_ai_draft_versions',         { draftId: draft_id }),
  getVersion:      (id: string)                                                      => call<AIDraftVersion>('get_ai_draft_version',              { id }),
  createVersion:   (confirm: boolean, draft_id: string, content_json: string, notes?: string) =>
    call<AIDraftVersion>('create_ai_draft_version', { confirm, draftId: draft_id, contentJson: content_json, notes }),
  rollback:        (confirm: boolean, draft_id: string, version_id: string)          => call<AIDraftVersion>('rollback_ai_draft_to_version',       { confirm, draftId: draft_id, versionId: version_id }),
  fork:            (confirm: boolean, draft_id: string, title?: string)              => call<AIDraftArtifact>('fork_ai_draft_artifact',             { confirm, draftId: draft_id, title }),
  duplicate:       (confirm: boolean, draft_id: string)                              => call<AIDraftArtifact>('duplicate_ai_draft_artifact',         { confirm, draftId: draft_id }),
  addNote:         (confirm: boolean, draft_id: string, note: string)                => call<AIDraftReviewEvent>('add_ai_draft_review_note',         { confirm, draftId: draft_id, note }),
  listEvents:      (draft_id: string)                                                => call<AIDraftReviewEvent[]>('list_ai_draft_review_events',    { draftId: draft_id }),
  diff:            (draft_id: string, left_version_id: string, right_version_id: string) =>
    call<DiffResult>('diff_ai_draft_versions', { draftId: draft_id, leftVersionId: left_version_id, rightVersionId: right_version_id }),
  commitPreview:   (draft_id: string)                                                => call<CommitPreview>('preview_ai_draft_commit',               { draftId: draft_id }),
};

// ---- Commit Observability + Review Analytics + Failure Replay (Phase N) ----
export const aiCommitObservability = {
  createMetricsSnapshot:    (project_id: string)                                                                             => call<AICommitMetricsSnapshot>('create_ai_commit_metrics_snapshot',      { projectId: project_id }),
  listMetricsSnapshots:     (project_id: string)                                                                             => call<AICommitMetricsSnapshot[]>('list_ai_commit_metrics_snapshots',      { projectId: project_id }),
  getMetricsSnapshot:       (id: string)                                                                                     => call<AICommitMetricsSnapshot>('get_ai_commit_metrics_snapshot',          { id }),
  refreshAnalytics:         (project_id: string, period_start?: string, period_end?: string)                                 => call<AICommitReviewAnalytics>('refresh_ai_commit_review_analytics',      { projectId: project_id, periodStart: period_start, periodEnd: period_end }),
  getAnalytics:             (project_id: string)                                                                             => call<AICommitReviewAnalytics | null>('get_ai_commit_review_analytics',   { projectId: project_id }),
  runHealthChecks:          (project_id: string)                                                                             => call<AICommitHealthCheck[]>('run_ai_commit_health_checks',               { projectId: project_id }),
  listHealthChecks:         (project_id: string)                                                                             => call<AICommitHealthCheck[]>('list_ai_commit_health_checks',              { projectId: project_id }),
  recordFailure:            (plan_id: string | null, merge_group_id: string | null, failure_stage: string, error_kind: string, error_message: string, input_snapshot_json?: string) =>
                              call<AICommitFailureReplay>('record_ai_commit_failure',                                        { planId: plan_id, mergeGroupId: merge_group_id, failureStage: failure_stage, errorKind: error_kind, errorMessage: error_message, inputSnapshotJson: input_snapshot_json }),
  createFailureReplay:      (failure_id: string)                                                                             => call<AICommitFailureReplay>('create_ai_commit_failure_replay',           { failureId: failure_id }),
  runFailureReplay:         (confirm: boolean, replay_id: string)                                                            => call<AICommitFailureReplay>('run_ai_commit_failure_replay',              { confirm, replayId: replay_id }),
  resolveFailureReplay:     (confirm: boolean, replay_id: string, notes?: string)                                            => call<AICommitFailureReplay>('resolve_ai_commit_failure_replay',          { confirm, replayId: replay_id, notes }),
  listFailureReplays:       (project_id: string)                                                                             => call<AICommitFailureReplay[]>('list_ai_commit_failure_replays',          { projectId: project_id }),
  explainBlockers:          (plan_id: string)                                                                                => call<AICommitBlockerExplanation>('explain_ai_commit_blockers',           { planId: plan_id }),
  exportObservabilityReport:(project_id: string)                                                                             => call<AICommitObservabilityReport>('export_ai_commit_observability_report',{ projectId: project_id }),
};

// ---- Release Control Center + Runbooks + Recovery Drills (Phase O) ----
export const releaseControl = {
  runReadinessChecks:    (project_id: string)                                                                                   => call<import('./types').ReleaseReadinessCheck[]>('run_release_readiness_checks',  { projectId: project_id }),
  listReadinessChecks:   (project_id: string)                                                                                   => call<import('./types').ReleaseReadinessCheck[]>('list_release_readiness_checks', { projectId: project_id }),
  createManifest:        (project_id: string, release_version?: string)                                                        => call<import('./types').ReleaseManifest>('create_release_manifest',                { projectId: project_id, releaseVersion: release_version }),
  getLatestManifest:     (project_id: string)                                                                                   => call<import('./types').ReleaseManifest | null>('get_latest_release_manifest',     { projectId: project_id }),
  listManifests:         (project_id: string)                                                                                   => call<import('./types').ReleaseManifest[]>('list_release_manifests',              { projectId: project_id }),
  createRunbook:         (project_id: string, runbook_type: string)                                                            => call<import('./types').ReleaseRunbook>('create_release_runbook',                  { projectId: project_id, runbookType: runbook_type }),
  listRunbooks:          (project_id: string)                                                                                   => call<import('./types').ReleaseRunbook[]>('list_release_runbooks',                 { projectId: project_id }),
  runRecoveryDrill:      (confirm: boolean, project_id: string, drill_type: string)                                            => call<import('./types').ReleaseRecoveryDrill>('run_release_recovery_drill',         { confirm, projectId: project_id, drillType: drill_type }),
  listRecoveryDrills:    (project_id: string)                                                                                   => call<import('./types').ReleaseRecoveryDrill[]>('list_release_recovery_drills',    { projectId: project_id }),
  createGateDecision:    (confirm: boolean, release_manifest_id: string, decision: string, reason?: string)                    => call<import('./types').ReleaseGateDecision>('create_release_gate_decision',       { confirm, releaseManifestId: release_manifest_id, decision, reason }),
  exportReport:          (project_id: string)                                                                                   => call<import('./types').ReleaseControlReport>('export_release_control_report',     { projectId: project_id }),
  explainBlockers:       (project_id: string)                                                                                   => call<import('./types').ReleaseBlockerExplanation>('explain_release_blockers',    { projectId: project_id }),
};

// ---- Native macOS Workspace Layer (Phase Q) ----
export const nativeWorkspace = {
  saveLayout:          (project_id: string, name: string, layout_json: string, is_default?: boolean) =>
    call<NativeWorkspaceLayout>('save_native_workspace_layout', { projectId: project_id, name, layoutJson: layout_json, isDefault: is_default }),
  listLayouts:         (project_id: string) =>
    call<NativeWorkspaceLayout[]>('list_native_workspace_layouts', { projectId: project_id }),
  loadLayout:          (layout_id: string) =>
    call<NativeWorkspaceLayout>('load_native_workspace_layout', { layoutId: layout_id }),
  saveWindow:          (opts: { project_id: string; window_key: string; title: string; module: string; mode: string; x: number; y: number; width: number; height: number; z_index: number; pinned: boolean; layout_id?: string; state_json?: string }) =>
    call<NativeWorkspaceWindow>('save_native_workspace_window', { projectId: opts.project_id, windowKey: opts.window_key, title: opts.title, module: opts.module, mode: opts.mode, x: opts.x, y: opts.y, width: opts.width, height: opts.height, zIndex: opts.z_index, pinned: opts.pinned, layoutId: opts.layout_id, stateJson: opts.state_json }),
  listWindows:         (project_id: string, layout_id?: string) =>
    call<NativeWorkspaceWindow[]>('list_native_workspace_windows', { projectId: project_id, layoutId: layout_id }),
  createRecoveryPoint: (project_id: string, layout_id?: string, reason?: string) =>
    call<NativeWorkspaceRecoveryPoint>('create_native_workspace_recovery_point', { projectId: project_id, layoutId: layout_id, reason }),
  restoreRecoveryPoint:(confirm: boolean, recovery_point_id: string) =>
    call<NativeWorkspaceRecoveryPoint>('restore_native_workspace_recovery_point', { confirm, recoveryPointId: recovery_point_id }),
  registerShortcut:    (project_id: string, shortcut_key: string, action: string, scope?: string) =>
    call<NativeWorkspaceShortcut>('register_native_workspace_shortcut', { projectId: project_id, shortcutKey: shortcut_key, action, scope }),
  listShortcuts:       (project_id: string) =>
    call<NativeWorkspaceShortcut[]>('list_native_workspace_shortcuts', { projectId: project_id }),
  exportReport:        (project_id: string) =>
    call<NativeWorkspaceReport>('export_native_workspace_report', { projectId: project_id }),
};

// Phase P: Release Candidate Gate
export const releaseCandidateGate = {
  createRcRun:        (project_id: string, rc_version?: string)                                         => call<import('./types').ReleaseCandidateRun>('create_release_candidate_run',          { projectId: project_id, rcVersion: rc_version }),
  runRcChecks:        (confirm: boolean, rc_run_id: string, project_id: string)                         => call<import('./types').ReleaseCandidateCheckResult[]>('run_release_candidate_checks', { confirm, rcRunId: rc_run_id, projectId: project_id }),
  getRcRun:           (rc_run_id: string)                                                               => call<import('./types').ReleaseCandidateRun>('get_release_candidate_run',              { rcRunId: rc_run_id }),
  listRcRuns:         (project_id: string)                                                              => call<import('./types').ReleaseCandidateRun[]>('list_release_candidate_runs',          { projectId: project_id }),
  createApproval:     (confirm: boolean, rc_run_id: string, decision: string, reason?: string)          => call<import('./types').ReleaseCandidateApproval>('create_release_candidate_approval', { confirm, rcRunId: rc_run_id, decision, reason }),
  exportReport:       (project_id: string)                                                              => call<import('./types').ReleaseCandidateReport>('export_release_candidate_report',     { projectId: project_id }),
  explainBlockers:    (project_id: string)                                                              => call<import('./types').ReleaseCandidateBlockerExplanation>('explain_release_candidate_blockers', { projectId: project_id }),
};

// ---- Tauri Native Bridge (Phase R) ----
export const tauriNativeBridge = {
  detectCapabilities:   (project_id: string) =>
    call<import('./types').TauriNativeCapability[]>('detect_tauri_native_capabilities', { projectId: project_id }),
  listCapabilities:     (project_id: string) =>
    call<import('./types').TauriNativeCapability[]>('list_tauri_native_capabilities', { projectId: project_id }),
  saveWindowState:      (opts: { project_id: string; window_key: string; title: string; x: number; y: number; width: number; height: number; is_maximized: boolean; is_fullscreen: boolean; is_focused: boolean; state_json?: string }) =>
    call<import('./types').TauriNativeWindowState>('save_tauri_window_state', { projectId: opts.project_id, windowKey: opts.window_key, title: opts.title, x: opts.x, y: opts.y, width: opts.width, height: opts.height, isMaximized: opts.is_maximized, isFullscreen: opts.is_fullscreen, isFocused: opts.is_focused, stateJson: opts.state_json }),
  listWindowStates:     (project_id: string) =>
    call<import('./types').TauriNativeWindowState[]>('list_tauri_window_states', { projectId: project_id }),
  registerShortcut:     (project_id: string, shortcut_key: string, action: string, scope?: string, native_registered?: boolean, fallback_registered?: boolean) =>
    call<import('./types').TauriNativeShortcut>('register_tauri_shortcut', { projectId: project_id, shortcutKey: shortcut_key, action, scope, nativeRegistered: native_registered, fallbackRegistered: fallback_registered }),
  listShortcuts:        (project_id: string) =>
    call<import('./types').TauriNativeShortcut[]>('list_tauri_shortcuts', { projectId: project_id }),
  recordMenuEvent:      (project_id: string, menu_id: string, label: string, action: string, source?: string) =>
    call<import('./types').TauriNativeMenuEvent>('record_tauri_menu_event', { projectId: project_id, menuId: menu_id, label, action, source }),
  exportBridgeReport:   (project_id: string) =>
    call<import('./types').TauriNativeBridgeReport>('export_tauri_native_bridge_report', { projectId: project_id }),
};

export const runtimeDiagnostics = {
  runDiagnostics:    (project_id: string, actor?: string) =>
    call<import('./types').RuntimeDiagnosticsEvent[]>('run_runtime_diagnostics', { projectId: project_id, actor }),
  exportReport:      (project_id: string) =>
    call<import('./types').RuntimeDiagnosticsReport>('export_diagnostics_report', { projectId: project_id }),
  clearEvents:       (project_id: string) =>
    call<number>('clear_diagnostics_events', { projectId: project_id }),
};

export default { system, project, gen, timeline, render, creds, chat, agents, workflow, snapshots, health, qaAutofix, audit, delivery, driveOAuth, debug, native, capabilities, genGated, aiDrafts, aiDraftReview, aiCommitOrchestrator, aiCommitIntelligence, aiCommitObservability, releaseControl, releaseCandidateGate, nativeWorkspace, tauriNativeBridge, runtimeDiagnostics, configureInvoke };
