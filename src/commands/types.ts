// commands/types.ts — shared wire types. The error shape mirrors
// src-tauri/src/error.rs::ErrorPayload so the UI can branch on retry/fallback.

export interface ErrorPayload {
  kind: string;       // db|io|http|ffmpeg|route_unavailable|confirm_required|…
  message: string;
  retryable: boolean;
  fallback: boolean;  // true => offer "switch to manual import"
}

export type RouteStatus = "available" | "limited" | "unavailable" | "unknown" | "error" | "manual_fallback";

export interface RouteInfo {
  route: "gemini_text" | "gemini_structured_json" | "gemini_image" | "veo_video";
  model_id?: string | null;
  status: RouteStatus;
  detail?: string | null;
  last_error?: string | null;
  checked_at?: string | null;
}

export interface GeminiKeyStatus {
  key_exists: boolean;
  status: string;
  last_tested?: string | null;
  available_models: string[];
}

export interface GeminiKeyTest {
  ok: boolean;
  status: GeminiKeyStatus;
  message: string;
}

export interface LiveGeminiResult {
  ok: boolean;
  status: GeminiKeyStatus;
  message: string;
  available_models: string[];
  fallback: boolean;
}

export interface Estimate {
  count: number;
  per_unit: number;
  total: number;
  route: string;
  route_available: boolean;
}

export interface ResolvedCommand {
  slash: string;
  action: string;
  group: string;
  args: unknown;
  expensive: boolean;
  credits_estimate: number;
  inputs: string;
  output: string;
  target_module: string;
}

export interface ExecResult {
  ok: boolean;
  message: string;
  retryable: boolean;
  fallback: boolean;
  undo?: string | null;
}

export interface QaCheck { id: string; label: string; ok: boolean; detail: string; fix?: string | null }
export interface QaReport { checks: QaCheck[]; passed: number; total: number; score: number }
export type RenderMode = "real_render" | "simulated_render" | "missing_media" | "ffmpeg_unavailable";
export interface StartedRender { job_id: string; stages: string[]; simulate: boolean; render_mode: RenderMode }
export interface CreditSummary { estimated: number; confirmed: number; failed: number; refunded: number; budget?: number | null }

export interface AgentRunResult {
  run: import('../lib/db/types').AgentRun;
  ok: boolean;
  message: string;
}

export interface WorkflowState {
  nodes: import('../lib/db/types').WorkflowNode[];
  edges: import('../lib/db/types').WorkflowEdge[];
}

// ---- Phase B: Self-Heal ----

export interface DiagnosticIssue {
  category: string;
  kind: string;
  severity: string;
  fixable: boolean;
  target_id: string | null;
  detail: string;
}

export interface DiagnosticResult {
  project_id: string;
  health_check_id: string;
  report_id: string;
  issues: DiagnosticIssue[];
  total: number;
  fixable: number;
}

export interface RepairResult {
  kind: string;
  target_id: string | null;
  detail: string;
  status: 'fixed' | 'skipped' | 'failed';
}

export interface SelfHealSummary {
  project_id: string;
  snapshot_id: string;
  report_id: string;
  fixed: number;
  skipped: number;
  failed: number;
  repairs: RepairResult[];
}

// ---- Phase C: QA Autofix + Security + Cost Audit ----

export interface QaAutofixEntry {
  kind: string;
  check_id: string | null;
  detail: string;
  status: 'fixed' | 'skipped' | 'requires_manual' | 'failed';
  reason: string | null;
}

export interface QaAutofixReport {
  project_id: string;
  snapshot_id: string;
  report_id: string;
  fixed: number;
  skipped: number;
  requires_manual: number;
  fixes: QaAutofixEntry[];
}

export interface SecurityFinding {
  check: string;
  passed: boolean;
  severity: 'error' | 'warning' | 'info';
  detail: string;
  fix_suggestion: string | null;
}

export interface SecurityAuditResult {
  audit_id: string;
  passed: boolean;
  checks_total: number;
  checks_passed: number;
  findings: SecurityFinding[];
}

export interface RouteDistribution {
  route: string;
  count: number;
  estimated_credits: number;
}

export interface CostAuditResult {
  audit_id: string;
  project_id: string;
  estimated_credits: number;
  confirmed_credits: number;
  failed_credits: number;
  budget_credits: number | null;
  remaining_budget: number | null;
  regen_count: number;
  route_distribution: RouteDistribution[];
  high_risk_actions: string[];
  recommendations: string[];
}

// ---- Phase D: Delivery Pack + Drive ----

export interface DeliveryFile {
  filename: string;
  present: boolean;
  size_bytes: number | null;
}

export interface DeliveryPack {
  pack_id: string;
  project_id: string;
  version: string;          // "v001"
  local_path: string;
  files: DeliveryFile[];
  created_at: string;
  drive_upload_status: 'none' | 'uploading' | 'done' | 'failed';
  drive_folder_id: string | null;
  share_link: string | null;
  verified_at: string | null;
}

export interface DriveOAuthStart {
  auth_url: string;
  state_token: string;
  // verifier stays in Rust — never sent to frontend
}

export interface DriveStatus {
  connected: boolean;
  email: string | null;
  scopes: string[];
  connected_at: string | null;
  last_upload_status: string | null;
}

export interface DriveUploadResult {
  pack_id: string;
  folder_id: string;
  files_uploaded: number;
  share_link: string | null;
  status: 'done' | 'partial' | 'failed';
}

export interface DriveVerifyResult {
  verified: boolean;
  files_found: number;
  files_missing: string[];
}

// ---- Phase E: Debug Bundle + Live Acceptance ----

export interface DebugBundleResult {
  bundle_path: string;
  included: string[];
  table_counts: Record<string, number>;
  env_versions: Record<string, string>;
}

export interface LiveAcceptanceStatus {
  ready: boolean;
  requires_confirm: boolean;
  blockers: string[];
  description: string;
}

// ---- Phase F: First-run diagnostics ----

export interface FirstRunDiagnostics {
  build_mode: string;           // "dev" | "release"
  db_path: string;
  db_connected: boolean;
  migrations_applied: number;
  storage_root: string;
  projects_folder_writable: boolean;
  delivery_folder_writable: boolean;
  debug_folder_writable: boolean;
  ffmpeg_found: boolean;
  ffprobe_found: boolean;
  ffmpeg_path: string | null;
  ffprobe_path: string | null;
  keychain_reachable: boolean;
  gemini_key_present: boolean;  // bool only — no key content
  drive_connected: boolean;     // bool only — no token content
  last_delivery_version: string | null;
  debug_bundle_dir: string;
}

// Phase J: AI draft artifact system — no secrets, draft-first
export interface AIDraftArtifact {
  id: string;
  created_at: string;
  updated_at: string;
  project_id: string;
  artifact_type: string;  // scene_plan|prompt_pack|character_bible|location_bible|qa_suggestions
  source_route: string;
  model: string;
  title: string;
  status: 'draft' | 'approved' | 'rejected' | 'committed';
  schema_version: string;
  content_json: string;              // raw JSON string
  validation_errors_json: string;    // raw JSON array string
  prompt_hash: string | null;
  source_context_hash: string | null;
  committed_at: string | null;
  committed_by: string | null;
  notes: string | null;
}

export interface AIDraftGenerateResult {
  id: string;
  artifact_type: string;
  title: string;
  status: string;
  validation_errors: string[];
  model: string;
  tokens_estimated: number;
}

export interface AIDraftCommitResult {
  id: string;
  artifact_type: string;
  committed: boolean;
  rows_created: number;
  message: string;
}

// Phase L: Safe Commit Orchestrator
export interface AICommitPlan {
  id: string; created_at: string; draft_id: string; project_id: string;
  artifact_type: string;
  status: 'planned' | 'applied' | 'failed' | 'reverted';
  dry_run_json: string; blockers_json: string; warnings_json: string;
  rows_planned: number; rows_applied: number; target_tables_json: string;
  snapshot_id: string | null; applied_at: string | null; reverted_at: string | null;
  actor: string; notes: string | null;
}
export interface AICommitOperation {
  id: string; commit_plan_id: string; op_index: number;
  operation_type: 'insert' | 'update' | 'skip' | 'conflict';
  target_table: string; target_id: string | null;
  before_json: string; after_json: string;
  status: 'pending' | 'applied' | 'failed' | 'skipped';
  message: string | null;
}
export interface AICommitSnapshot {
  id: string; created_at: string; commit_plan_id: string; project_id: string;
  snapshot_json: string; row_count: number; target_tables_json: string; actor: string;
}
export interface AICommitUndoRecord {
  id: string; created_at: string; commit_plan_id: string; project_id: string;
  undo_json: string; reverted_at: string | null; reverted_by: string | null;
  status: 'available' | 'reverted' | 'expired'; notes: string | null;
}
export interface CommitConflict {
  severity: 'blocker' | 'warning' | 'info';
  area: string; message: string; path: string; suggested_fix: string;
}
export interface CommitConflictResult {
  draft_id: string; artifact_type: string;
  conflicts: CommitConflict[]; has_blockers: boolean; has_warnings: boolean;
}
export interface AICommitPlanResult {
  plan: AICommitPlan; operations: AICommitOperation[]; conflicts: CommitConflict[];
}
export interface AICommitApplyResult {
  plan_id: string; status: string; rows_applied: number; snapshot_id: string; message: string;
}
export interface AICommitRevertResult {
  plan_id: string; status: string; rows_reverted: number; message: string;
}
export interface AICommitAuditPack {
  plan_id: string; exported_at: string; plan: AICommitPlan;
  operations: AICommitOperation[]; snapshot: AICommitSnapshot | null;
  undo_record: AICommitUndoRecord | null; redacted: boolean;
}

// Phase K: AI Draft Versioning + Review + Diff
export interface AIDraftVersion {
  id: string;
  created_at: string;
  draft_id: string;
  version_number: number;
  source: 'generated' | 'edited' | 'forked' | 'rollback' | 'imported';
  content_json: string;
  validation_errors_json: string;
  content_hash: string;
  notes: string | null;
  created_by: string;
}

export interface AIDraftReviewEvent {
  id: string;
  created_at: string;
  draft_id: string;
  event_type: string; // created|approved|rejected|committed|edited|forked|rollback|note_added|status_changed
  from_status: string | null;
  to_status: string | null;
  message: string | null;
  actor: string;
  metadata_json: string;
}

export interface DiffRow {
  path: string;
  change_type: 'added' | 'removed' | 'changed';
  left_value: unknown;
  right_value: unknown;
}

export interface DiffResult {
  left_version_id: string;
  right_version_id: string;
  total_rows: number;
  truncated: boolean;
  rows: DiffRow[];
}

export interface CommitPreview {
  artifact_type: string;
  status: string;
  can_commit: boolean;
  blockers: string[];
  rows_that_would_be_created: number;
  target_tables: string[];
  summary: string;
}

// Phase M: Commit Intelligence + Plan Merge + Human Review Queue
export interface AICommitQueueRow {
  id: string; created_at: string; updated_at: string;
  project_id: string; draft_id: string; plan_id: string;
  queue_status: 'pending' | 'in_review' | 'approved' | 'rejected' | 'applied' | 'reverted' | 'blocked';
  priority: 'low' | 'normal' | 'high' | 'critical';
  reviewer: string | null; assigned_to: string | null; review_notes: string | null;
  blocker_count: number; warning_count: number; target_tables_json: string;
  due_at: string | null; actor: string;
}
export interface AICommitPlanLink {
  id: string; created_at: string; project_id: string;
  source_plan_id: string; target_plan_id: string;
  relation_type: 'conflicts_with' | 'supersedes' | 'duplicates' | 'depends_on' | 'merge_candidate';
  severity: 'info' | 'warning' | 'blocker';
  message: string; metadata_json: string;
}
export interface AICommitResolutionSuggestion {
  id: string; created_at: string; project_id: string; draft_id: string; plan_id: string;
  conflict_path: string; conflict_area: string; severity: string;
  suggestion_type: 'rename' | 'skip' | 'merge' | 'update_existing' | 'manual_review' | 'split_plan';
  suggested_patch_json: string; message: string;
  status: 'open' | 'accepted' | 'rejected' | 'applied'; actor: string;
}
export interface AICommitMergeGroup {
  id: string; created_at: string; project_id: string;
  status: 'draft' | 'validated' | 'applied' | 'rejected';
  title: string; description: string; merged_plan_json: string;
  blockers_json: string; warnings_json: string; actor: string;
}
export interface AICommitMergeItem {
  id: string; merge_group_id: string; plan_id: string; draft_id: string;
  ord: number; status: 'included' | 'excluded' | 'conflict'; reason: string | null;
}
export interface AICommitPlanComparison {
  left_plan_id: string; right_plan_id: string;
  relation_type: string; severity: string;
  conflicts: CommitConflict[];
  shared_targets: string[];
  safe_to_apply_together: boolean;
  recommended_order: string[];
}
export interface AICommitMergeGroupResult {
  group: AICommitMergeGroup; items: AICommitMergeItem[];
}
export interface AICommitMergeApplyResult {
  group_id: string; status: string; plans_applied: number; plans_failed: number; message: string;
}
export interface AICommitQueueReport {
  project_id: string; exported_at: string;
  queue: AICommitQueueRow[]; total: number;
  pending: number; in_review: number; approved: number;
  rejected: number; applied: number; blocked: number;
  plan_links: AICommitPlanLink[]; redacted: boolean;
}

// Phase N: Commit Observability + Review Analytics + Failure Replay
export interface AICommitMetricsSnapshot {
  id: string; created_at: string; project_id: string;
  total_plans: number; planned_count: number; applied_count: number;
  reverted_count: number; failed_count: number; queued_count: number;
  blocked_count: number; merge_group_count: number;
  avg_blockers_per_plan: number; avg_warnings_per_plan: number;
  avg_rows_planned: number; avg_rows_applied: number;
  target_table_counts_json: string; artifact_type_counts_json: string;
  queue_status_counts_json: string; reviewer_counts_json: string;
  source_json: string; actor: string;
}
export interface AICommitFailureReplay {
  id: string; created_at: string; project_id: string;
  plan_id: string | null; merge_group_id: string | null;
  failure_stage: string; error_kind: string; error_message: string;
  input_snapshot_json: string; replay_steps_json: string;
  expected_outcome_json: string;
  status: 'open' | 'replayed' | 'resolved' | 'ignored';
  resolved_at: string | null; actor: string;
}
export interface AICommitObservabilityEvent {
  id: string; created_at: string; project_id: string;
  event_type: string; entity_type: string; entity_id: string;
  severity: 'info' | 'warning' | 'blocker' | 'critical';
  message: string; metadata_json: string; actor: string;
}
export interface AICommitReviewAnalytics {
  id: string; created_at: string; project_id: string;
  period_start: string; period_end: string;
  total_reviewed: number; approved_count: number; rejected_count: number;
  blocked_count: number; applied_count: number; reverted_count: number;
  avg_time_to_review_seconds: number; avg_time_to_apply_seconds: number;
  reviewer_breakdown_json: string; artifact_breakdown_json: string;
  bottlenecks_json: string; recommendations_json: string; actor: string;
}
export interface AICommitHealthCheck {
  id: string; created_at: string; project_id: string;
  check_name: string;
  status: 'pass' | 'warn' | 'fail';
  severity: 'info' | 'warning' | 'blocker' | 'critical';
  message: string; details_json: string; suggested_fix: string; actor: string;
}
export interface AICommitBlockerExplanation {
  plan_id: string; status: string; can_apply_now: boolean;
  blocker_count: number; warning_count: number;
  blockers: unknown[]; warnings: unknown[];
  related_queue_rows: unknown[]; related_plan_links: unknown[];
  open_suggestions: unknown[];
  explanation: string; recommended_next_actions: string[];
}
export interface AICommitObservabilityReport {
  project_id: string; exported_at: string;
  metrics_snapshot: unknown; analytics: unknown;
  health_checks: unknown[]; failure_replays: unknown[];
  observability_events: unknown[];
  total_failures: number; open_failures: number;
  health_pass: number; health_warn: number; health_fail: number;
  redacted: boolean;
}

// Phase O: Release Control Center + Runbooks + Recovery Drills
export interface ReleaseReadinessCheck {
  id: string; created_at: string; project_id: string;
  check_name: string; category: string;
  status: 'pass' | 'warn' | 'fail';
  severity: 'info' | 'warning' | 'blocker' | 'critical';
  message: string; details_json: string; suggested_fix: string; actor: string;
}
export interface ReleaseManifest {
  id: string; created_at: string; project_id: string;
  release_version: string; git_branch: string | null; git_commit: string | null;
  build_status: string; test_status: string; package_status: string;
  db_status: string; security_status: string; observability_status: string;
  readiness_score: number; blocker_count: number; warning_count: number;
  files_changed_json: string; commands_run_json: string;
  checks_summary_json: string; redacted_report_json: string; actor: string;
}
export interface ReleaseRunbook {
  id: string; created_at: string; project_id: string;
  runbook_type: string; title: string;
  steps_json: string; expected_outcome_json: string;
  severity: string; status: string; actor: string;
}
export interface ReleaseRecoveryDrill {
  id: string; created_at: string; project_id: string;
  drill_type: string; status: string;
  started_at: string | null; completed_at: string | null;
  input_json: string; result_json: string;
  failure_reason: string | null; actor: string;
}
export interface ReleaseGateDecision {
  id: string; created_at: string; project_id: string;
  release_manifest_id: string; decision: string; reason: string;
  approved_by: string; readiness_score: number;
  blocker_count: number; warning_count: number;
  conditions_json: string; actor: string;
}
export interface ReleaseBlockerExplanation {
  project_id: string; can_release_now: boolean;
  readiness_score: number; blocker_count: number; warning_count: number; critical_count: number;
  blockers: unknown[]; warnings: unknown[];
  latest_manifest: unknown; latest_gate_decision: unknown;
  related_commit_health_issues: unknown[]; open_failure_replays: unknown[];
  explanation: string; recommended_next_actions: string[];
}
export interface ReleaseControlReport {
  project_id: string; exported_at: string;
  latest_manifest: unknown; latest_gate_decision: unknown;
  readiness_checks: unknown[]; runbooks: unknown[];
  recovery_drills: unknown[]; operator_events: unknown[];
  total_checks: number; blocker_count: number; warning_count: number;
  readiness_score: number; redacted: boolean;
}

// Phase P: Release Candidate Gate
export interface ReleaseCandidateRun {
  id: string; created_at: string; project_id: string;
  rc_version: string; status: string;
  blocker_count: number; critical_count: number; warning_count: number;
  info_count: number; passed_count: number; total_checks: number;
  tests_failed: number; tests_flaky: number; score: number; actor: string;
}

export interface ReleaseCandidateCheckResult {
  id: string; created_at: string; rc_run_id: string; project_id: string;
  check_name: string; category: string; status: string; severity: string;
  command: string; output_summary: string; details_json: string;
  suggested_fix: string; actor: string;
}

export interface ReleaseCandidateApproval {
  id: string; created_at: string; rc_run_id: string; project_id: string;
  decision: string; reason: string; actor: string; gate_event_id: string;
}

export interface ReleaseCandidateBlockerExplanation {
  project_id: string; can_pass: boolean;
  latest_run_status: string; blocker_count: number; warning_count: number;
  critical_count: number; tests_failed: number; tests_flaky: number; score: number;
  blockers: unknown[]; warnings: unknown[];
  latest_approval: unknown; explanation: string; recommended_next_actions: string[];
}

export interface ReleaseCandidateReport {
  project_id: string; exported_at: string;
  rc_run: unknown; check_results: unknown[]; gate_events: unknown[];
  approvals: unknown[]; total_checks: number; blocker_count: number;
  warning_count: number; score: number;
}

// Phase I: Gated generation results — no raw key, no token
export interface GatedTextResult {
  ok: boolean;
  text: string;
  model: string;
  route: string;
  tokens_estimated: number;
  retry_suggested: boolean;
}

export interface GatedStructuredResult {
  ok: boolean;
  value: unknown;
  model: string;
  route: string;
  tokens_estimated: number;
  validation_errors: string[];
  retry_suggested: boolean;
}

// Phase H: Gemini capability discovery — no secrets
export interface GeminiCapability {
  model_name: string;
  display_name: string;
  version: string;
  supported_actions: string[];
  input_token_limit: number;
  output_token_limit: number;
  capability_kind: string;  // "text_generation" | "image_generation" | "veo_video" | "embedding" | "unknown"
  available: boolean;
  notes: string;
}

export interface DisabledRoute {
  route: string;
  reason: string;
}

export interface GeminiCapabilitiesResult {
  discovered_at: string;
  total_models: number;
  text_generation: boolean;
  structured_json: boolean;
  image_generation_available: boolean;
  veo_video_available: boolean;
  embedding_available: boolean;
  capabilities: GeminiCapability[];
  disabled_routes: DisabledRoute[];
}

// Phase Q: Native macOS Workspace Layer
export interface NativeWorkspaceLayout {
  id: string; created_at: string; updated_at: string; project_id: string;
  name: string; layout_json: string; is_default: number; actor: string;
}

export interface NativeWorkspaceWindow {
  id: string; created_at: string; updated_at: string; project_id: string;
  window_key: string; title: string; module: string;
  mode: 'open' | 'minimized' | 'hidden' | 'docked';
  x: number; y: number; width: number; height: number;
  z_index: number; pinned: number; layout_id: string;
  state_json: string; actor: string;
}

export interface NativeWorkspaceShortcut {
  id: string; created_at: string; updated_at: string; project_id: string;
  shortcut_key: string; action: string; scope: string;
  enabled: number; metadata_json: string; actor: string;
}

export interface NativeWorkspaceEvent {
  id: string; created_at: string; project_id: string;
  event_type: string; severity: string; message: string;
  metadata_json: string; actor: string;
}

export interface NativeWorkspaceRecoveryPoint {
  id: string; created_at: string; project_id: string;
  layout_id: string; reason: string; snapshot_json: string; actor: string;
}

export interface NativeWorkspaceReport {
  project_id: string; exported_at: string;
  layouts: unknown[]; windows: unknown[];
  shortcuts: unknown[]; events: unknown[];
  recovery_points: unknown[];
  total_layouts: number; total_windows: number; total_shortcuts: number;
}

// Phase R: Tauri Native Bridge
export interface TauriNativeCapability {
  id: string; created_at: string; updated_at: string; project_id: string;
  capability_name: string; available: number; source: string; notes: string; actor: string;
}

export interface TauriNativeWindowState {
  id: string; created_at: string; updated_at: string; project_id: string;
  window_key: string; title: string;
  x: number; y: number; width: number; height: number;
  is_maximized: number; is_fullscreen: number; is_focused: number;
  state_json: string; actor: string;
}

export interface TauriNativeShortcut {
  id: string; created_at: string; updated_at: string; project_id: string;
  shortcut_key: string; action: string; scope: string;
  native_registered: number; fallback_registered: number; enabled: number; actor: string;
}

export interface TauriNativeMenuEvent {
  id: string; created_at: string; project_id: string;
  menu_id: string; label: string; action: string; source: string; actor: string;
}

export interface TauriNativeBridgeReport {
  project_id: string; exported_at: string; redacted: boolean;
  capabilities: unknown[]; window_states: unknown[];
  shortcuts: unknown[]; menu_events: unknown[]; bridge_events: unknown[];
  total_capabilities: number; total_window_states: number;
  total_shortcuts: number; total_menu_events: number;
}

// Phase V: Runtime Diagnostics
export interface RuntimeDiagnosticsEvent {
  id: number; created_at: string; project_id: string;
  level: string; category: string; message: string;
  details_json: string | null; actor: string;
}

export interface RuntimeDiagnosticsReport {
  project_id: string; exported_at: string; redacted: boolean;
  events: RuntimeDiagnosticsEvent[]; total_events: number;
}
