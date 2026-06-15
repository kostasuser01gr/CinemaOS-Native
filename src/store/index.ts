// store/index.ts — the frontend state engine (Zustand). This is the TypeScript
// successor to the prototype's vanilla store.js: same connective-tissue role,
// but typed and backed by Rust commands instead of localStorage.
//
// Pattern: actions call the typed command bindings, then refresh the relevant
// slice from the backend. The browser prototype registers a mock backend
// (mockBackend.ts) so the exact same store runs without a Tauri runtime.

import { create } from "zustand";
import type {
  Project, Scene, Shot, Asset, TimelineItem, Caption, RenderJob, Character, Location,
  AgentRun, WorkflowNode, WorkflowEdge, SelfHealReport, AssetHealth,
} from "@lib/db/types";
import type {
  RouteInfo, CreditSummary, GeminiKeyStatus, QaReport,
  DiagnosticResult, SelfHealSummary,
  QaAutofixReport, SecurityAuditResult, CostAuditResult,
  DeliveryPack, DriveStatus,
  FirstRunDiagnostics,
  GeminiCapabilitiesResult,
  GatedTextResult, GatedStructuredResult,
  AIDraftArtifact, AIDraftGenerateResult, AIDraftCommitResult,
  AIDraftVersion, AIDraftReviewEvent, DiffResult, CommitPreview,
  AICommitPlan, AICommitPlanResult, AICommitApplyResult, AICommitRevertResult,
  AICommitAuditPack,
  AICommitQueueRow, AICommitPlanLink, AICommitResolutionSuggestion,
  AICommitMergeGroup, AICommitMergeGroupResult, AICommitMergeApplyResult,
  AICommitPlanComparison, AICommitQueueReport,
  AICommitMetricsSnapshot, AICommitFailureReplay, AICommitReviewAnalytics,
  AICommitHealthCheck, AICommitBlockerExplanation, AICommitObservabilityReport,
  ReleaseReadinessCheck, ReleaseManifest, ReleaseRunbook, ReleaseRecoveryDrill,
  ReleaseGateDecision, ReleaseBlockerExplanation, ReleaseControlReport,
  ReleaseCandidateRun, ReleaseCandidateCheckResult, ReleaseCandidateApproval,
  ReleaseCandidateBlockerExplanation, ReleaseCandidateReport,
  NativeWorkspaceLayout, NativeWorkspaceWindow, NativeWorkspaceShortcut,
  NativeWorkspaceRecoveryPoint, NativeWorkspaceReport,
  TauriNativeCapability, TauriNativeWindowState, TauriNativeShortcut,
  TauriNativeBridgeReport,
  RuntimeDiagnosticsEvent, RuntimeDiagnosticsReport,
} from "@commands/types";
import api from "@commands/index";

export interface FloatingPanel {
  id: string;
  key: string;
  title: string;
  module: string;
  mode: 'open' | 'minimized' | 'docked';
  pinned: boolean;
  x: number;
  y: number;
  width: number;
  height: number;
  zIndex: number;
}

export type ModuleKey =
  | "command" | "library" | "script" | "scenes" | "shots" | "characters"
  | "locations" | "prompts" | "integration" | "queue" | "assets" | "review"
  | "timeline" | "captions" | "audio" | "visual" | "render" | "qa"
  | "process" | "submission" | "nodes" | "agents" | "health" | "audit" | "delivery"
  | "native" | "capability" | "gemini_prod" | "ai_drafts";

export type Mode = "manual_google" | "google_api" | "autopilot";

export interface LogEntry { ts: string; level: "ok" | "info" | "warn" | "err"; source: string; msg: string }
export interface ChatMsg { id: string; role: "sys" | "user" | "assist"; text?: string; cmd?: string; arg?: string; state?: string }
export interface Health { db_connected: boolean; db_path: string; seeded: boolean; ffmpeg: { found: boolean; source: string }; ffprobe: { found: boolean }; storage_root: string }

interface AppStore {
  // ui
  active: ModuleKey;
  chatOpen: boolean;
  paletteOpen: boolean;
  mode: Mode;
  setActive: (m: ModuleKey) => void;
  toggleChat: () => void;
  setPalette: (b: boolean) => void;
  setMode: (m: Mode) => void;

  // data slices (hydrated from backend)
  project: Project | null;
  scenes: Scene[];
  shots: Shot[];
  assets: Asset[];
  timeline: TimelineItem[];
  captions: Caption[];
  renders: RenderJob[];
  characters: Character[];
  locations: Location[];
  routes: Record<string, RouteInfo>;
  credits: CreditSummary | null;
  logs: LogEntry[];
  chat: ChatMsg[];
  health: Health | null;
  qa: QaReport | null;
  gemini: GeminiKeyStatus | null;

  // agent / workflow slices
  agentRuns: AgentRun[];
  workflowNodes: WorkflowNode[];
  workflowEdges: WorkflowEdge[];
  agentsRunning: boolean;

  // self-heal slices (Phase B)
  healReports: SelfHealReport[];
  assetHealth: AssetHealth[];
  diagResult: DiagnosticResult | null;
  healResult: SelfHealSummary | null;

  // audit slices (Phase C)
  qaAutofixResult: QaAutofixReport | null;
  securityAuditResult: SecurityAuditResult | null;
  costAuditResult: CostAuditResult | null;

  // delivery + drive slices (Phase D)
  deliveryPack: DeliveryPack | null;
  driveStatus: DriveStatus | null;

  // native readiness (Phase F)
  nativeDiagnostics: FirstRunDiagnostics | null;

  // Gemini capability discovery (Phase H)
  geminiCapabilities: GeminiCapabilitiesResult | null;

  // Gated generation results (Phase I)
  gatedTextResult: GatedTextResult | null;
  gatedStructuredResult: GatedStructuredResult | null;

  // AI draft artifacts (Phase J)
  aiDraftArtifacts: AIDraftArtifact[];
  selectedDraft: AIDraftArtifact | null;

  // AI draft versioning + review (Phase K)
  draftVersions: AIDraftVersion[];
  draftReviewEvents: AIDraftReviewEvent[];
  draftDiff: DiffResult | null;
  draftCommitPreview: CommitPreview | null;

  // Safe Commit Orchestrator (Phase L)
  commitPlan: AICommitPlanResult | null;
  commitPlans: AICommitPlan[];
  commitAuditPack: AICommitAuditPack | null;

  // Commit Intelligence + Plan Merge + Human Review Queue (Phase M)
  commitQueue: AICommitQueueRow[];
  commitPlanLinks: AICommitPlanLink[];
  commitResolutionSuggestions: AICommitResolutionSuggestion[];
  commitMergeGroup: AICommitMergeGroupResult | null;
  commitPlanComparison: AICommitPlanComparison | null;
  commitQueueReport: AICommitQueueReport | null;

  // Commit Observability + Review Analytics + Failure Replay (Phase N)
  commitMetricsSnapshots: AICommitMetricsSnapshot[];
  commitReviewAnalytics: AICommitReviewAnalytics | null;
  commitHealthChecks: AICommitHealthCheck[];
  commitFailureReplays: AICommitFailureReplay[];
  commitBlockerExplanation: AICommitBlockerExplanation | null;
  commitObservabilityReport: AICommitObservabilityReport | null;

  // Release Control Center + Runbooks + Recovery Drills (Phase O)
  releaseReadinessChecks: ReleaseReadinessCheck[];
  releaseManifest: ReleaseManifest | null;
  releaseRunbooks: ReleaseRunbook[];
  releaseRecoveryDrills: ReleaseRecoveryDrill[];
  releaseGateDecision: ReleaseGateDecision | null;
  releaseBlockerExplanation: ReleaseBlockerExplanation | null;
  releaseControlReport: ReleaseControlReport | null;

  // Release Candidate Gate (Phase P)
  rcCurrentRun: ReleaseCandidateRun | null;
  rcCheckResults: ReleaseCandidateCheckResult[];
  rcRuns: ReleaseCandidateRun[];
  rcApproval: ReleaseCandidateApproval | null;
  rcBlockerExplanation: ReleaseCandidateBlockerExplanation | null;
  rcReport: ReleaseCandidateReport | null;
  // Phase P actions
  createRcRun: (rcVersion?: string) => Promise<ReleaseCandidateRun | null>;
  runRcChecks: (rcRunId: string) => Promise<ReleaseCandidateCheckResult[]>;
  loadRcRuns: () => Promise<void>;
  getRcRun: (rcRunId: string) => Promise<ReleaseCandidateRun | null>;
  createRcApproval: (rcRunId: string, decision: string, reason?: string) => Promise<ReleaseCandidateApproval | null>;
  explainRcBlockers: () => Promise<ReleaseCandidateBlockerExplanation | null>;
  exportRcReport: () => Promise<ReleaseCandidateReport | null>;

  // Phase Q: Native Workspace Layer
  workspaceLayouts: NativeWorkspaceLayout[];
  workspaceWindows: NativeWorkspaceWindow[];
  workspaceShortcuts: NativeWorkspaceShortcut[];
  workspaceRecoveryPoint: NativeWorkspaceRecoveryPoint | null;
  workspaceReport: NativeWorkspaceReport | null;
  floatingPanels: FloatingPanel[];
  workspacePaletteOpen: boolean;
  recoveryPanelOpen: boolean;
  // Phase Q actions
  saveWorkspaceLayout: (name: string, layoutJson: string, isDefault?: boolean) => Promise<NativeWorkspaceLayout | null>;
  loadWorkspaceLayouts: () => Promise<void>;
  loadWorkspaceLayout: (layoutId: string) => Promise<NativeWorkspaceLayout | null>;
  saveWorkspaceWindow: (windowKey: string, title: string, module: string, mode: string, x: number, y: number, width: number, height: number, zIndex: number, pinned: boolean) => Promise<NativeWorkspaceWindow | null>;
  loadWorkspaceWindows: (layoutId?: string) => Promise<void>;
  createWorkspaceRecoveryPoint: (reason?: string) => Promise<NativeWorkspaceRecoveryPoint | null>;
  restoreWorkspaceRecoveryPoint: (recoveryPointId: string) => Promise<NativeWorkspaceRecoveryPoint | null>;
  registerShortcut: (shortcutKey: string, action: string, scope?: string) => Promise<NativeWorkspaceShortcut | null>;
  loadWorkspaceShortcuts: () => Promise<void>;
  exportWorkspaceReport: () => Promise<NativeWorkspaceReport | null>;
  openFloatingPanel: (key: string, title: string, module: string) => Promise<FloatingPanel>;
  closeFloatingPanel: (panelId: string) => void;
  minimizeFloatingPanel: (panelId: string) => void;
  pinFloatingPanel: (panelId: string) => void;
  moveFloatingPanel: (panelId: string, x: number, y: number) => void;
  bringPanelToFront: (panelId: string) => void;
  setWorkspacePalette: (open: boolean) => void;
  setRecoveryPanel: (open: boolean) => void;

  // Phase R: Tauri Native Bridge
  tauriNativeCapabilities: TauriNativeCapability[];
  tauriNativeWindowStates: TauriNativeWindowState[];
  tauriNativeShortcuts: TauriNativeShortcut[];
  tauriNativeBridgeReport: TauriNativeBridgeReport | null;
  tauriNativeBridgeMessage: string;
  isTauriRuntimeDetected: boolean;
  // Phase R actions
  detectNativeCapabilities: (project_id: string) => Promise<TauriNativeCapability[]>;
  loadNativeWindowStates: (project_id: string) => Promise<void>;
  saveNativeWindowState: (project_id: string, window_key: string, x: number, y: number, width: number, height: number, is_maximized: boolean, is_fullscreen: boolean) => Promise<TauriNativeWindowState | null>;
  registerNativeShortcut: (project_id: string, shortcut_key: string, action: string, scope?: string) => Promise<TauriNativeShortcut | null>;
  loadNativeShortcuts: (project_id: string) => Promise<void>;
  recordMenuEvent: (project_id: string, menu_id: string, label: string, action: string) => Promise<unknown>;
  exportNativeBridgeReport: (project_id: string) => Promise<TauriNativeBridgeReport | null>;
  setTauriNativeBridgeMessage: (msg: string) => void;
  setIsTauriRuntimeDetected: (val: boolean) => void;

  // Phase V: Runtime Diagnostics
  diagnosticsEvents: RuntimeDiagnosticsEvent[];
  diagnosticsReport: RuntimeDiagnosticsReport | null;
  diagnosticsMessage: string;
  runDiagnostics: (project_id: string) => Promise<RuntimeDiagnosticsEvent[]>;
  exportDiagnosticsReport: (project_id: string) => Promise<RuntimeDiagnosticsReport | null>;
  clearDiagnosticsEvents: (project_id: string) => Promise<number>;
  setDiagnosticsMessage: (msg: string) => void;

  // Phase O actions
  runReleaseReadinessChecks: () => Promise<ReleaseReadinessCheck[]>;
  loadReleaseReadinessChecks: () => Promise<void>;
  createReleaseManifest: (version?: string) => Promise<ReleaseManifest | null>;
  loadReleaseManifest: () => Promise<void>;
  createReleaseRunbook: (type: string) => Promise<ReleaseRunbook | null>;
  loadReleaseRunbooks: () => Promise<void>;
  runReleaseRecoveryDrill: (drillType: string) => Promise<ReleaseRecoveryDrill | null>;
  loadReleaseRecoveryDrills: () => Promise<void>;
  createReleaseGateDecision: (manifestId: string, decision: string, reason?: string) => Promise<ReleaseGateDecision | null>;
  explainReleaseBlockers: () => Promise<ReleaseBlockerExplanation | null>;
  exportReleaseControlReport: () => Promise<ReleaseControlReport | null>;

  // lifecycle
  hydrate: (projectId: string) => Promise<void>;
  loadProject: (id: string) => Promise<void>;
  loadScenes: () => Promise<void>;
  loadCharacters: () => Promise<void>;
  loadLocations: () => Promise<void>;
  loadShots: () => Promise<void>;
  loadCredits: () => Promise<void>;
  loadTimeline: () => Promise<void>;
  loadAssets: () => Promise<void>;
  loadCaptions: () => Promise<void>;
  loadRenderJobs: () => Promise<void>;
  loadQA: () => Promise<void>;
  checkHealth: () => Promise<void>;
  refreshShots: () => Promise<void>;
  refreshRoutes: () => Promise<void>;
  refreshGemini: () => Promise<void>;
  loadAgentRuns: () => Promise<void>;
  loadWorkflow: () => Promise<void>;
  refreshWorkflow: () => Promise<void>;
  runAllAgents: () => Promise<void>;
  diagnoseProject: () => Promise<DiagnosticResult | null>;
  selfHealProject: () => Promise<SelfHealSummary | null>;
  scanAssetHealth: () => Promise<AssetHealth[]>;
  loadHealReports: () => Promise<void>;
  runQaAutofix: () => Promise<QaAutofixReport | null>;
  runSecurityAudit: () => Promise<SecurityAuditResult | null>;
  runCostAudit: () => Promise<CostAuditResult | null>;
  buildDeliveryPack: () => Promise<DeliveryPack | null>;
  refreshDeliveryStatus: () => Promise<void>;
  refreshDriveStatus: () => Promise<void>;
  connectDrive: () => Promise<DriveStatus | null>;
  disconnectDrive: () => Promise<void>;
  uploadDeliveryPack: (pack_id: string) => Promise<void>;
  verifyUpload: (pack_id: string) => Promise<void>;
  runFirstRunDiagnostics: () => Promise<FirstRunDiagnostics | null>;
  discoverCapabilities: () => Promise<GeminiCapabilitiesResult | null>;
  loadCapabilities: () => Promise<void>;
  generateTextGated: (prompt: string, model?: string, system?: string) => Promise<GatedTextResult | null>;
  generateStructuredJsonGated: (prompt: string, schema: unknown, model?: string, system?: string) => Promise<GatedStructuredResult | null>;
  loadAIDrafts: () => Promise<void>;
  generateScenePlanDraft: (brief: string) => Promise<AIDraftGenerateResult | null>;
  generatePromptPackDraft: (brief: string, sceneId?: string) => Promise<AIDraftGenerateResult | null>;
  generateCharacterBibleDraft: (brief: string) => Promise<AIDraftGenerateResult | null>;
  generateLocationBibleDraft: (brief: string) => Promise<AIDraftGenerateResult | null>;
  generateQaSuggestionsDraft: () => Promise<AIDraftGenerateResult | null>;
  selectDraft: (id: string | null) => Promise<void>;
  approveAIDraft: (id: string) => Promise<void>;
  rejectAIDraft: (id: string, reason?: string) => Promise<void>;
  commitAIDraft: (id: string) => Promise<AIDraftCommitResult | null>;
  // Phase K: versioning + review
  loadDraftVersions: (draftId: string) => Promise<void>;
  createDraftVersion: (draftId: string, contentJson: string, notes?: string) => Promise<void>;
  rollbackDraft: (draftId: string, versionId: string) => Promise<void>;
  forkDraft: (draftId: string, title?: string) => Promise<AIDraftArtifact | null>;
  duplicateDraft: (draftId: string) => Promise<AIDraftArtifact | null>;
  addDraftNote: (draftId: string, note: string) => Promise<void>;
  loadDraftEvents: (draftId: string) => Promise<void>;
  diffDraftVersions: (draftId: string, leftId: string, rightId: string) => Promise<void>;
  getDraftCommitPreview: (draftId: string) => Promise<void>;
  // Phase L: commit orchestrator
  planCommit: (draftId: string) => Promise<AICommitPlanResult | null>;
  applyCommitPlan: (planId: string) => Promise<AICommitApplyResult | null>;
  revertCommitPlan: (planId: string) => Promise<AICommitRevertResult | null>;
  loadCommitPlans: (projectId: string) => Promise<void>;
  exportCommitAuditPack: (planId: string) => Promise<AICommitAuditPack | null>;
  // Phase M: commit intelligence + review queue + merge groups
  enqueueCommitPlan: (planId: string, priority?: string) => Promise<AICommitQueueRow | null>;
  loadCommitQueue: () => Promise<void>;
  updateQueueStatus: (queueId: string, status: string, notes?: string) => Promise<AICommitQueueRow | null>;
  compareCommitPlans: (leftPlanId: string, rightPlanId: string) => Promise<AICommitPlanComparison | null>;
  loadPlanLinks: () => Promise<void>;
  generateResolutionSuggestions: (planId: string) => Promise<AICommitResolutionSuggestion[]>;
  applySuggestion: (suggestionId: string) => Promise<AICommitResolutionSuggestion | null>;
  createMergeGroup: (planIds: string[], title?: string) => Promise<AICommitMergeGroupResult | null>;
  validateMergeGroup: (groupId: string) => Promise<AICommitMergeGroupResult | null>;
  applyMergeGroup: (groupId: string) => Promise<AICommitMergeApplyResult | null>;
  rejectMergeGroup: (groupId: string, reason?: string) => Promise<AICommitMergeGroup | null>;
  exportQueueReport: () => Promise<AICommitQueueReport | null>;
  // Phase N: observability
  createMetricsSnapshot: () => Promise<AICommitMetricsSnapshot | null>;
  loadMetricsSnapshots: () => Promise<void>;
  refreshReviewAnalytics: (periodStart?: string, periodEnd?: string) => Promise<AICommitReviewAnalytics | null>;
  loadReviewAnalytics: () => Promise<void>;
  runHealthChecks: () => Promise<AICommitHealthCheck[]>;
  loadHealthChecks: () => Promise<void>;
  recordFailure: (planId: string | null, mergeGroupId: string | null, stage: string, kind: string, msg: string, snap?: string) => Promise<AICommitFailureReplay | null>;
  createFailureReplay: (failureId: string) => Promise<AICommitFailureReplay | null>;
  runFailureReplay: (replayId: string) => Promise<AICommitFailureReplay | null>;
  resolveFailureReplay: (replayId: string, notes?: string) => Promise<AICommitFailureReplay | null>;
  loadFailureReplays: () => Promise<void>;
  explainBlockers: (planId: string) => Promise<AICommitBlockerExplanation | null>;
  exportObservabilityReport: () => Promise<AICommitObservabilityReport | null>;
  pushLog: (e: LogEntry) => void;
  pushChat: (m: ChatMsg) => void;
}

export const useStore = create<AppStore>((set, get) => ({
  active: "command",
  chatOpen: true,
  paletteOpen: false,
  mode: "google_api",
  setActive: (m) => set({ active: m }),
  toggleChat: () => set((s) => ({ chatOpen: !s.chatOpen })),
  setPalette: (b) => set({ paletteOpen: b }),
  setMode: (m) => set({ mode: m }),

  project: null,
  scenes: [], shots: [], assets: [], timeline: [], captions: [],
  renders: [], characters: [], locations: [], routes: {}, credits: null,
  logs: [], chat: [], health: null,
  qa: null, gemini: null,
  agentRuns: [], workflowNodes: [], workflowEdges: [], agentsRunning: false,
  healReports: [], assetHealth: [], diagResult: null, healResult: null,
  qaAutofixResult: null, securityAuditResult: null, costAuditResult: null,
  deliveryPack: null, driveStatus: null,
  nativeDiagnostics: null,
  geminiCapabilities: null,
  gatedTextResult: null,
  gatedStructuredResult: null,
  aiDraftArtifacts: [],
  selectedDraft: null,
  draftVersions: [],
  draftReviewEvents: [],
  draftDiff: null,
  draftCommitPreview: null,
  commitPlan: null,
  commitPlans: [],
  commitAuditPack: null,
  commitQueue: [],
  commitPlanLinks: [],
  commitResolutionSuggestions: [],
  commitMergeGroup: null,
  commitPlanComparison: null,
  commitQueueReport: null,
  commitMetricsSnapshots: [],
  commitReviewAnalytics: null,
  commitHealthChecks: [],
  commitFailureReplays: [],
  commitBlockerExplanation: null,
  commitObservabilityReport: null,
  releaseReadinessChecks: [],
  releaseManifest: null,
  releaseRunbooks: [],
  releaseRecoveryDrills: [],
  releaseGateDecision: null,
  releaseBlockerExplanation: null,
  releaseControlReport: null,
  rcCurrentRun: null,
  rcCheckResults: [],
  rcRuns: [],
  rcApproval: null,
  rcBlockerExplanation: null,
  rcReport: null,
  workspaceLayouts: [],
  workspaceWindows: [],
  workspaceShortcuts: [],
  workspaceRecoveryPoint: null,
  workspaceReport: null,
  floatingPanels: [],
  workspacePaletteOpen: false,
  recoveryPanelOpen: false,
  // Phase R
  tauriNativeCapabilities: [],
  tauriNativeWindowStates: [],
  tauriNativeShortcuts: [],
  tauriNativeBridgeReport: null,
  tauriNativeBridgeMessage: '',
  isTauriRuntimeDetected: false,
  // Phase V
  diagnosticsEvents: [],
  diagnosticsReport: null,
  diagnosticsMessage: '',

  async hydrate(projectId) {
    // Boot the native foundation: ensure DB is seeded, probe health, then load
    // every slice from SQLite via the load* commands. (In browser preview the
    // mock backend answers these identically.)
    await api.system.seed().catch(() => {});
    await get().checkHealth();
    await get().loadProject(projectId);
    await Promise.all([
      get().loadScenes(), get().loadCharacters(), get().loadLocations(), get().loadShots(), get().loadTimeline(), get().loadAssets(), get().loadCredits(),
      get().loadCaptions(), get().loadRenderJobs(), get().refreshRoutes(),
      get().loadQA(), get().refreshGemini(),
      get().loadAgentRuns(), get().loadWorkflow(),
    ]);
    const logs = (await api.system.loadLogs(projectId).catch(() => [])) as LogEntry[];
    set({ logs });
  },
  async loadProject(id) { set({ project: await api.system.loadProject(id) }); },
  async loadScenes() { const p = get().project; if (p) set({ scenes: (await api.system.loadScenes(p.id)) as Scene[] }); },
  async loadCharacters() { const p = get().project; if (p) set({ characters: (await api.system.loadCharacters(p.id)) as Character[] }); },
  async loadLocations() { const p = get().project; if (p) set({ locations: (await api.system.loadLocations(p.id)) as Location[] }); },
  async loadCredits() { const p = get().project; if (p) set({ credits: await api.system.loadCredits(p.id).catch(() => null) }); },
  async loadShots() { const p = get().project; if (p) set({ shots: await api.system.loadShots(p.id) }); },
  async loadTimeline() { const p = get().project; if (p) { const t = await api.system.loadTimeline(p.id); set({ timeline: (t.items as TimelineItem[]) }); } },
  async loadAssets() { const p = get().project; if (p) set({ assets: (await api.system.loadAssets(p.id)) as Asset[] }); },
  async loadCaptions() { const p = get().project; if (p) set({ captions: (await api.system.loadCaptions(p.id)) as Caption[] }); },
  async loadRenderJobs() { const p = get().project; if (p) set({ renders: (await api.system.loadRenderJobs(p.id)) as RenderJob[] }); },
  async loadQA() {
    const p = get().project;
    if (!p) return;
    const qa = await api.system.loadQa(p.id).catch(() => null);
    set({ qa });
  },
  async checkHealth() { set({ health: (await api.system.health().catch(() => null)) as Health | null }); },

  async refreshShots() {
    const p = get().project; if (!p) return;
    set({ shots: await api.system.loadShots(p.id) });
  },
  async refreshRoutes() {
    const list = (await api.system.loadRoutes().catch(() => [])) as RouteInfo[];
    set({ routes: Object.fromEntries(list.map((r) => [r.route, r])) });
  },
  async refreshGemini() {
    set({ gemini: await api.creds.status().catch(() => null) });
  },
  async loadAgentRuns() {
    const p = get().project;
    if (!p) return;
    const runs = await api.agents.listRuns(p.id, 50).catch((): AgentRun[] => []);
    set({ agentRuns: runs });
  },
  async loadWorkflow() {
    const p = get().project;
    if (!p) return;
    const [nodes, edges] = await Promise.all([
      api.workflow.listNodes(p.id).catch((): WorkflowNode[] => []),
      api.workflow.listEdges(p.id).catch((): WorkflowEdge[] => []),
    ]);
    set({ workflowNodes: nodes, workflowEdges: edges });
  },
  async refreshWorkflow() {
    const p = get().project;
    if (!p) return;
    const [nodes, edges] = await Promise.all([
      api.workflow.refresh(p.id).catch((): WorkflowNode[] => []),
      api.workflow.listEdges(p.id).catch((): WorkflowEdge[] => []),
    ]);
    set({ workflowNodes: nodes, workflowEdges: edges });
  },
  async runAllAgents() {
    const p = get().project;
    if (!p) return;
    set({ agentsRunning: true });
    try {
      await api.agents.runAll(p.id);
      await get().loadAgentRuns();
      await get().refreshWorkflow();
    } finally {
      set({ agentsRunning: false });
    }
  },
  async diagnoseProject() {
    const p = get().project;
    if (!p) return null;
    const result = await api.health.diagnose(p.id).catch(() => null);
    if (result) set({ diagResult: result });
    return result;
  },
  async selfHealProject() {
    const p = get().project;
    if (!p) return null;
    const result = await api.health.selfHeal(p.id).catch(() => null);
    if (result) {
      set({ healResult: result });
      await get().loadHealReports();
    }
    return result;
  },
  async scanAssetHealth() {
    const p = get().project;
    if (!p) return [];
    const rows = await api.health.scanAssets(p.id).catch((): AssetHealth[] => []);
    set({ assetHealth: rows });
    return rows;
  },
  async loadHealReports() {
    const p = get().project;
    if (!p) return;
    const reports = await api.health.listReports(p.id).catch((): SelfHealReport[] => []);
    set({ healReports: reports });
  },
  async runQaAutofix() {
    const p = get().project;
    if (!p) return null;
    const result = await api.qaAutofix.run(p.id).catch(() => null);
    if (result) {
      set({ qaAutofixResult: result });
      await get().refreshWorkflow();
    }
    return result;
  },
  async runSecurityAudit() {
    const p = get().project;
    const result = await api.audit.security(p?.id).catch(() => null);
    if (result) set({ securityAuditResult: result });
    return result;
  },
  async runCostAudit() {
    const p = get().project;
    if (!p) return null;
    const result = await api.audit.cost(p.id).catch(() => null);
    if (result) set({ costAuditResult: result });
    return result;
  },

  // ---- Phase D: delivery + drive ----
  async buildDeliveryPack() {
    const p = get().project;
    if (!p) return null;
    const pack = await api.delivery.build(p.id).catch(() => null);
    if (pack) {
      set({ deliveryPack: pack });
      await get().refreshWorkflow();
    }
    return pack;
  },
  async refreshDeliveryStatus() {
    const p = get().project;
    if (!p) return;
    const pack = await api.delivery.getStatus(p.id).catch(() => null);
    set({ deliveryPack: pack });
  },
  async refreshDriveStatus() {
    const status = await api.driveOAuth.status().catch(() => null);
    set({ driveStatus: status });
  },
  async connectDrive() {
    const result = await api.driveOAuth.start().catch(() => null);
    if (result) {
      // In Tauri: open auth_url in system browser; callback handled by deep link.
      // In tests: mock returns connected DriveStatus directly.
    }
    // Refresh status after start attempt.
    await get().refreshDriveStatus();
    return get().driveStatus;
  },
  async disconnectDrive() {
    await api.driveOAuth.disconnect().catch(() => null);
    await get().refreshDriveStatus();
  },
  async uploadDeliveryPack(pack_id) {
    const p = get().project;
    if (!p) return;
    await api.driveOAuth.uploadPack(p.id, pack_id, true).catch(() => null);
    await get().refreshDeliveryStatus();
    await get().refreshDriveStatus();
    await get().refreshWorkflow();
  },
  async verifyUpload(pack_id) {
    const p = get().project;
    if (!p) return;
    await api.driveOAuth.verify(p.id, pack_id).catch(() => null);
    await get().refreshDeliveryStatus();
    await get().refreshWorkflow();
  },

  async runFirstRunDiagnostics() {
    const result = await api.native.firstRunDiagnostics().catch(() => null);
    if (result) set({ nativeDiagnostics: result });
    return result;
  },

  async discoverCapabilities() {
    const result = await api.capabilities.discover(true).catch(() => null);
    if (result) set({ geminiCapabilities: result });
    return result;
  },
  async loadCapabilities() {
    const result = await api.capabilities.get().catch(() => null);
    if (result) set({ geminiCapabilities: result });
  },

  async generateTextGated(prompt, model, system) {
    const result = await api.genGated.generateText(true, prompt, model, system).catch(() => null);
    if (result) set({ gatedTextResult: result });
    return result;
  },
  async generateStructuredJsonGated(prompt, schema, model, system) {
    const result = await api.genGated.generateStructuredJson(true, prompt, schema, model, system).catch(() => null);
    if (result) set({ gatedStructuredResult: result });
    return result;
  },

  // ---- Phase J: AI draft authoring ----
  async loadAIDrafts() {
    const p = get().project;
    if (!p) return;
    const rows = await api.aiDrafts.list(p.id).catch(() => []);
    set({ aiDraftArtifacts: rows });
  },
  async generateScenePlanDraft(brief) {
    const p = get().project;
    if (!p) return null;
    const result = await api.aiDrafts.generateScenePlan(true, p.id, brief).catch(() => null);
    if (result) await get().loadAIDrafts();
    return result;
  },
  async generatePromptPackDraft(brief, sceneId) {
    const p = get().project;
    if (!p) return null;
    const result = await api.aiDrafts.generatePromptPack(true, p.id, brief, sceneId).catch(() => null);
    if (result) await get().loadAIDrafts();
    return result;
  },
  async generateCharacterBibleDraft(brief) {
    const p = get().project;
    if (!p) return null;
    const result = await api.aiDrafts.generateCharacterBible(true, p.id, brief).catch(() => null);
    if (result) await get().loadAIDrafts();
    return result;
  },
  async generateLocationBibleDraft(brief) {
    const p = get().project;
    if (!p) return null;
    const result = await api.aiDrafts.generateLocationBible(true, p.id, brief).catch(() => null);
    if (result) await get().loadAIDrafts();
    return result;
  },
  async generateQaSuggestionsDraft() {
    const p = get().project;
    if (!p) return null;
    const result = await api.aiDrafts.generateQaSuggestions(true, p.id).catch(() => null);
    if (result) await get().loadAIDrafts();
    return result;
  },
  async selectDraft(id) {
    if (!id) { set({ selectedDraft: null }); return; }
    const draft = await api.aiDrafts.get(id).catch(() => null);
    set({ selectedDraft: draft });
  },
  async approveAIDraft(id) {
    await api.aiDrafts.approve(true, id).catch(() => null);
    await get().loadAIDrafts();
    const s = get().selectedDraft;
    if (s?.id === id) await get().selectDraft(id);
  },
  async rejectAIDraft(id, reason) {
    await api.aiDrafts.reject(true, id, reason).catch(() => null);
    await get().loadAIDrafts();
    const s = get().selectedDraft;
    if (s?.id === id) await get().selectDraft(id);
  },
  async commitAIDraft(id) {
    const result = await api.aiDrafts.commit(true, id).catch(() => null);
    if (result) {
      await get().loadAIDrafts();
      await get().refreshWorkflow();
    }
    return result;
  },

  // ---- Phase K: AI draft versioning + review ----
  async loadDraftVersions(draftId) {
    const versions = await api.aiDraftReview.listVersions(draftId).catch((): AIDraftVersion[] => []);
    set({ draftVersions: versions });
  },
  async createDraftVersion(draftId, contentJson, notes) {
    await api.aiDraftReview.createVersion(true, draftId, contentJson, notes).catch(() => null);
    await get().loadDraftVersions(draftId);
  },
  async rollbackDraft(draftId, versionId) {
    await api.aiDraftReview.rollback(true, draftId, versionId).catch(() => null);
    await get().loadDraftVersions(draftId);
    await get().loadDraftEvents(draftId);
    await get().selectDraft(draftId);
  },
  async forkDraft(draftId, title) {
    const result = await api.aiDraftReview.fork(true, draftId, title).catch(() => null);
    if (result) await get().loadAIDrafts();
    return result;
  },
  async duplicateDraft(draftId) {
    const result = await api.aiDraftReview.duplicate(true, draftId).catch(() => null);
    if (result) await get().loadAIDrafts();
    return result;
  },
  async addDraftNote(draftId, note) {
    await api.aiDraftReview.addNote(true, draftId, note).catch(() => null);
    await get().loadDraftEvents(draftId);
  },
  async loadDraftEvents(draftId) {
    const events = await api.aiDraftReview.listEvents(draftId).catch((): AIDraftReviewEvent[] => []);
    set({ draftReviewEvents: events });
  },
  async diffDraftVersions(draftId, leftId, rightId) {
    const diff = await api.aiDraftReview.diff(draftId, leftId, rightId).catch(() => null);
    set({ draftDiff: diff });
  },
  async getDraftCommitPreview(draftId) {
    const preview = await api.aiDraftReview.commitPreview(draftId).catch(() => null);
    set({ draftCommitPreview: preview });
  },

  // ---- Phase L: Safe Commit Orchestrator ----
  async planCommit(draftId) {
    const result = await api.aiCommitOrchestrator.planCommit(draftId).catch(() => null);
    if (result) set({ commitPlan: result });
    return result;
  },
  async applyCommitPlan(planId) {
    const result = await api.aiCommitOrchestrator.applyPlan(true, planId).catch(() => null);
    if (result) {
      // Refresh plan state and draft list after successful apply
      const updated = await api.aiCommitOrchestrator.getPlan(planId).catch(() => null);
      if (updated) set({ commitPlan: updated });
      await get().loadAIDrafts();
      await get().refreshWorkflow();
    }
    return result;
  },
  async revertCommitPlan(planId) {
    const result = await api.aiCommitOrchestrator.revertPlan(true, planId).catch(() => null);
    if (result) {
      const updated = await api.aiCommitOrchestrator.getPlan(planId).catch(() => null);
      if (updated) set({ commitPlan: updated });
    }
    return result;
  },
  async loadCommitPlans(projectId) {
    const plans = await api.aiCommitOrchestrator.listPlans(projectId).catch(() => []);
    set({ commitPlans: plans });
  },
  async exportCommitAuditPack(planId) {
    const pack = await api.aiCommitOrchestrator.exportAuditPack(planId).catch(() => null);
    if (pack) set({ commitAuditPack: pack });
    return pack;
  },

  // ---- Phase M: Commit Intelligence + Plan Merge + Human Review Queue ----
  async enqueueCommitPlan(planId, priority) {
    const result = await api.aiCommitIntelligence.enqueue(planId, priority).catch(() => null);
    if (result) set((s) => ({ commitQueue: [...s.commitQueue, result] }));
    return result;
  },
  async loadCommitQueue() {
    const p = get().project;
    if (!p) return;
    const rows = await api.aiCommitIntelligence.listQueue(p.id).catch((): AICommitQueueRow[] => []);
    set({ commitQueue: rows });
  },
  async updateQueueStatus(queueId, status, notes) {
    const result = await api.aiCommitIntelligence.updateQueueStatus(true, queueId, status, notes).catch(() => null);
    if (result) set((s) => ({ commitQueue: s.commitQueue.map((q) => q.id === queueId ? result : q) }));
    return result;
  },
  async compareCommitPlans(leftPlanId, rightPlanId) {
    const result = await api.aiCommitIntelligence.comparePlans(leftPlanId, rightPlanId).catch(() => null);
    if (result) set({ commitPlanComparison: result });
    return result;
  },
  async loadPlanLinks() {
    const p = get().project;
    if (!p) return;
    const links = await api.aiCommitIntelligence.inspectPlanLinks(p.id).catch((): AICommitPlanLink[] => []);
    set({ commitPlanLinks: links });
  },
  async generateResolutionSuggestions(planId) {
    const result = await api.aiCommitIntelligence.generateSuggestions(planId).catch((): AICommitResolutionSuggestion[] => []);
    set({ commitResolutionSuggestions: result });
    return result;
  },
  async applySuggestion(suggestionId) {
    const result = await api.aiCommitIntelligence.applySuggestion(true, suggestionId).catch(() => null);
    if (result) set((s) => ({ commitResolutionSuggestions: s.commitResolutionSuggestions.map((x) => x.id === suggestionId ? result : x) }));
    return result;
  },
  async createMergeGroup(planIds, title) {
    const p = get().project;
    if (!p) return null;
    const result = await api.aiCommitIntelligence.createMergeGroup(p.id, planIds, title).catch(() => null);
    if (result) set({ commitMergeGroup: result });
    return result;
  },
  async validateMergeGroup(groupId) {
    const result = await api.aiCommitIntelligence.validateMergeGroup(groupId).catch(() => null);
    if (result) set({ commitMergeGroup: result });
    return result;
  },
  async applyMergeGroup(groupId) {
    const result = await api.aiCommitIntelligence.applyMergeGroup(true, groupId).catch(() => null);
    if (result) {
      await get().loadCommitQueue();
      await get().loadCommitPlans(get().project?.id ?? "");
      await get().loadAIDrafts();
      await get().refreshWorkflow();
    }
    return result;
  },
  async rejectMergeGroup(groupId, reason) {
    const group = await api.aiCommitIntelligence.rejectMergeGroup(true, groupId, reason).catch(() => null);
    if (group) set({ commitMergeGroup: { group, items: get().commitMergeGroup?.items ?? [] } });
    return group;
  },
  async exportQueueReport() {
    const p = get().project;
    if (!p) return null;
    const result = await api.aiCommitIntelligence.exportQueueReport(p.id).catch(() => null);
    if (result) set({ commitQueueReport: result });
    return result;
  },

  // ---- Phase N: Commit Observability + Review Analytics + Failure Replay ----
  async createMetricsSnapshot() {
    const p = get().project;
    if (!p) return null;
    const result = await api.aiCommitObservability.createMetricsSnapshot(p.id).catch(() => null);
    if (result) set((s) => ({ commitMetricsSnapshots: [result, ...s.commitMetricsSnapshots] }));
    return result;
  },
  async loadMetricsSnapshots() {
    const p = get().project;
    if (!p) return;
    const snaps = await api.aiCommitObservability.listMetricsSnapshots(p.id).catch((): AICommitMetricsSnapshot[] => []);
    set({ commitMetricsSnapshots: snaps });
  },
  async refreshReviewAnalytics(periodStart, periodEnd) {
    const p = get().project;
    if (!p) return null;
    const result = await api.aiCommitObservability.refreshAnalytics(p.id, periodStart, periodEnd).catch(() => null);
    if (result) set({ commitReviewAnalytics: result });
    return result;
  },
  async loadReviewAnalytics() {
    const p = get().project;
    if (!p) return;
    const result = await api.aiCommitObservability.getAnalytics(p.id).catch(() => null);
    if (result) set({ commitReviewAnalytics: result });
  },
  async runHealthChecks() {
    const p = get().project;
    if (!p) return [];
    const checks = await api.aiCommitObservability.runHealthChecks(p.id).catch((): AICommitHealthCheck[] => []);
    set((s) => ({ commitHealthChecks: [...checks, ...s.commitHealthChecks].slice(0, 200) }));
    return checks;
  },
  async loadHealthChecks() {
    const p = get().project;
    if (!p) return;
    const checks = await api.aiCommitObservability.listHealthChecks(p.id).catch((): AICommitHealthCheck[] => []);
    set({ commitHealthChecks: checks });
  },
  async recordFailure(planId, mergeGroupId, stage, kind, msg, snap) {
    const result = await api.aiCommitObservability.recordFailure(planId, mergeGroupId, stage, kind, msg, snap).catch(() => null);
    if (result) set((s) => ({ commitFailureReplays: [result, ...s.commitFailureReplays] }));
    return result;
  },
  async createFailureReplay(failureId) {
    const result = await api.aiCommitObservability.createFailureReplay(failureId).catch(() => null);
    if (result) set((s) => ({ commitFailureReplays: s.commitFailureReplays.map((r) => r.id === failureId ? result : r) }));
    return result;
  },
  async runFailureReplay(replayId) {
    const result = await api.aiCommitObservability.runFailureReplay(true, replayId).catch(() => null);
    if (result) set((s) => ({ commitFailureReplays: s.commitFailureReplays.map((r) => r.id === replayId ? result : r) }));
    return result;
  },
  async resolveFailureReplay(replayId, notes) {
    const result = await api.aiCommitObservability.resolveFailureReplay(true, replayId, notes).catch(() => null);
    if (result) set((s) => ({ commitFailureReplays: s.commitFailureReplays.map((r) => r.id === replayId ? result : r) }));
    return result;
  },
  async loadFailureReplays() {
    const p = get().project;
    if (!p) return;
    const replays = await api.aiCommitObservability.listFailureReplays(p.id).catch((): AICommitFailureReplay[] => []);
    set({ commitFailureReplays: replays });
  },
  async explainBlockers(planId) {
    const result = await api.aiCommitObservability.explainBlockers(planId).catch(() => null);
    if (result) set({ commitBlockerExplanation: result });
    return result;
  },
  async exportObservabilityReport() {
    const p = get().project;
    if (!p) return null;
    const result = await api.aiCommitObservability.exportObservabilityReport(p.id).catch(() => null);
    if (result) set({ commitObservabilityReport: result });
    return result;
  },

  // ---- Phase O: Release Control Center ----
  async runReleaseReadinessChecks() {
    const p = get().project;
    if (!p) return [];
    const checks = await api.releaseControl.runReadinessChecks(p.id).catch((): ReleaseReadinessCheck[] => []);
    set({ releaseReadinessChecks: checks });
    return checks;
  },
  async loadReleaseReadinessChecks() {
    const p = get().project;
    if (!p) return;
    const checks = await api.releaseControl.listReadinessChecks(p.id).catch((): ReleaseReadinessCheck[] => []);
    set({ releaseReadinessChecks: checks });
  },
  async createReleaseManifest(version) {
    const p = get().project;
    if (!p) return null;
    const result = await api.releaseControl.createManifest(p.id, version).catch(() => null);
    if (result) set({ releaseManifest: result });
    return result;
  },
  async loadReleaseManifest() {
    const p = get().project;
    if (!p) return;
    const result = await api.releaseControl.getLatestManifest(p.id).catch(() => null);
    if (result) set({ releaseManifest: result });
  },
  async createReleaseRunbook(type) {
    const p = get().project;
    if (!p) return null;
    const result = await api.releaseControl.createRunbook(p.id, type).catch(() => null);
    if (result) set((s) => ({ releaseRunbooks: [result, ...s.releaseRunbooks] }));
    return result;
  },
  async loadReleaseRunbooks() {
    const p = get().project;
    if (!p) return;
    const books = await api.releaseControl.listRunbooks(p.id).catch((): ReleaseRunbook[] => []);
    set({ releaseRunbooks: books });
  },
  async runReleaseRecoveryDrill(drillType) {
    const p = get().project;
    if (!p) return null;
    const result = await api.releaseControl.runRecoveryDrill(true, p.id, drillType).catch(() => null);
    if (result) set((s) => ({ releaseRecoveryDrills: [result, ...s.releaseRecoveryDrills] }));
    return result;
  },
  async loadReleaseRecoveryDrills() {
    const p = get().project;
    if (!p) return;
    const drills = await api.releaseControl.listRecoveryDrills(p.id).catch((): ReleaseRecoveryDrill[] => []);
    set({ releaseRecoveryDrills: drills });
  },
  async createReleaseGateDecision(manifestId, decision, reason) {
    const result = await api.releaseControl.createGateDecision(true, manifestId, decision, reason).catch(() => null);
    if (result) set({ releaseGateDecision: result });
    return result;
  },
  async explainReleaseBlockers() {
    const p = get().project;
    if (!p) return null;
    const result = await api.releaseControl.explainBlockers(p.id).catch(() => null);
    if (result) set({ releaseBlockerExplanation: result });
    return result;
  },
  async exportReleaseControlReport() {
    const p = get().project;
    if (!p) return null;
    const result = await api.releaseControl.exportReport(p.id).catch(() => null);
    if (result) set({ releaseControlReport: result });
    return result;
  },

  // ---- Phase P: Release Candidate Gate ----
  async createRcRun(rcVersion) {
    const p = get().project;
    if (!p) return null;
    const result = await api.releaseCandidateGate.createRcRun(p.id, rcVersion).catch(() => null);
    if (result) set((s) => ({ rcCurrentRun: result, rcRuns: [result, ...s.rcRuns] }));
    return result;
  },
  async runRcChecks(rcRunId) {
    const p = get().project;
    if (!p) return [];
    const results = await api.releaseCandidateGate.runRcChecks(true, rcRunId, p.id).catch((): ReleaseCandidateCheckResult[] => []);
    set({ rcCheckResults: results });
    const updated = await api.releaseCandidateGate.getRcRun(rcRunId).catch(() => null);
    if (updated) set({ rcCurrentRun: updated });
    return results;
  },
  async loadRcRuns() {
    const p = get().project;
    if (!p) return;
    const runs = await api.releaseCandidateGate.listRcRuns(p.id).catch((): ReleaseCandidateRun[] => []);
    set({ rcRuns: runs });
  },
  async getRcRun(rcRunId) {
    const result = await api.releaseCandidateGate.getRcRun(rcRunId).catch(() => null);
    if (result) set({ rcCurrentRun: result });
    return result;
  },
  async createRcApproval(rcRunId, decision, reason) {
    const p = get().project;
    if (!p) return null;
    const result = await api.releaseCandidateGate.createApproval(true, rcRunId, decision, reason).catch(() => null);
    if (result) set({ rcApproval: result });
    return result;
  },
  async explainRcBlockers() {
    const p = get().project;
    if (!p) return null;
    const result = await api.releaseCandidateGate.explainBlockers(p.id).catch(() => null);
    if (result) set({ rcBlockerExplanation: result });
    return result;
  },
  async exportRcReport() {
    const p = get().project;
    if (!p) return null;
    const result = await api.releaseCandidateGate.exportReport(p.id).catch(() => null);
    if (result) set({ rcReport: result });
    return result;
  },

  // ---- Phase Q: Native Workspace Layer ----
  async saveWorkspaceLayout(name, layoutJson, isDefault) {
    const p = get().project;
    if (!p) return null;
    const result = await api.nativeWorkspace.saveLayout(p.id, name, layoutJson, isDefault).catch(() => null);
    if (result) set((s) => {
      const existing = s.workspaceLayouts.findIndex((l) => l.id === result.id);
      const updated = existing >= 0
        ? s.workspaceLayouts.map((l) => l.id === result.id ? result : l)
        : [result, ...s.workspaceLayouts];
      return { workspaceLayouts: updated };
    });
    return result;
  },
  async loadWorkspaceLayouts() {
    const p = get().project;
    if (!p) return;
    const layouts = await api.nativeWorkspace.listLayouts(p.id).catch((): NativeWorkspaceLayout[] => []);
    set({ workspaceLayouts: layouts });
  },
  async loadWorkspaceLayout(layoutId) {
    const result = await api.nativeWorkspace.loadLayout(layoutId).catch(() => null);
    return result;
  },
  async saveWorkspaceWindow(windowKey, title, module, mode, x, y, width, height, zIndex, pinned) {
    const p = get().project;
    if (!p) return null;
    const result = await api.nativeWorkspace.saveWindow({ project_id: p.id, window_key: windowKey, title, module, mode, x, y, width, height, z_index: zIndex, pinned }).catch(() => null);
    if (result) set((s) => {
      const existing = s.workspaceWindows.findIndex((w) => w.id === result.id);
      const updated = existing >= 0
        ? s.workspaceWindows.map((w) => w.id === result.id ? result : w)
        : [result, ...s.workspaceWindows];
      return { workspaceWindows: updated };
    });
    return result;
  },
  async loadWorkspaceWindows(layoutId) {
    const p = get().project;
    if (!p) return;
    const windows = await api.nativeWorkspace.listWindows(p.id, layoutId).catch((): NativeWorkspaceWindow[] => []);
    set({ workspaceWindows: windows });
  },
  async createWorkspaceRecoveryPoint(reason) {
    const p = get().project;
    if (!p) return null;
    const result = await api.nativeWorkspace.createRecoveryPoint(p.id, undefined, reason).catch(() => null);
    if (result) set({ workspaceRecoveryPoint: result });
    return result;
  },
  async restoreWorkspaceRecoveryPoint(recoveryPointId) {
    const result = await api.nativeWorkspace.restoreRecoveryPoint(true, recoveryPointId).catch(() => null);
    if (result) await get().loadWorkspaceWindows();
    return result;
  },
  async registerShortcut(shortcutKey, action, scope) {
    const p = get().project;
    if (!p) return null;
    const result = await api.nativeWorkspace.registerShortcut(p.id, shortcutKey, action, scope).catch(() => null);
    if (result) set((s) => {
      const existing = s.workspaceShortcuts.findIndex((sc) => sc.id === result.id);
      const updated = existing >= 0
        ? s.workspaceShortcuts.map((sc) => sc.id === result.id ? result : sc)
        : [result, ...s.workspaceShortcuts];
      return { workspaceShortcuts: updated };
    });
    return result;
  },
  async loadWorkspaceShortcuts() {
    const p = get().project;
    if (!p) return;
    const shortcuts = await api.nativeWorkspace.listShortcuts(p.id).catch((): NativeWorkspaceShortcut[] => []);
    set({ workspaceShortcuts: shortcuts });
  },
  async exportWorkspaceReport() {
    const p = get().project;
    if (!p) return null;
    const result = await api.nativeWorkspace.exportReport(p.id).catch(() => null);
    if (result) set({ workspaceReport: result });
    return result;
  },
  async openFloatingPanel(key, title, module) {
    const existing = get().floatingPanels.find((p) => p.key === key);
    if (existing) {
      set((s) => ({ floatingPanels: s.floatingPanels.map((p) => p.key === key ? { ...p, mode: 'open' as const } : p) }));
      return existing;
    }
    const maxZ = get().floatingPanels.reduce((m, p) => Math.max(m, p.zIndex), 100);
    const panel: FloatingPanel = {
      id: String(Date.now() + Math.random()),
      key, title, module,
      mode: 'open',
      pinned: false,
      x: 80 + get().floatingPanels.length * 24,
      y: 80 + get().floatingPanels.length * 24,
      width: 480,
      height: 360,
      zIndex: maxZ + 1,
    };
    set((s) => ({ floatingPanels: [...s.floatingPanels, panel] }));
    return panel;
  },
  closeFloatingPanel: (panelId) => set((s) => ({ floatingPanels: s.floatingPanels.filter((p) => p.id !== panelId) })),
  minimizeFloatingPanel: (panelId) => set((s) => ({ floatingPanels: s.floatingPanels.map((p) => p.id === panelId ? { ...p, mode: 'minimized' as const } : p) })),
  pinFloatingPanel: (panelId) => set((s) => ({ floatingPanels: s.floatingPanels.map((p) => p.id === panelId ? { ...p, pinned: !p.pinned } : p) })),
  moveFloatingPanel: (panelId, x, y) => set((s) => ({ floatingPanels: s.floatingPanels.map((p) => p.id === panelId ? { ...p, x, y } : p) })),
  bringPanelToFront: (panelId) => {
    const maxZ = get().floatingPanels.reduce((m, p) => Math.max(m, p.zIndex), 100);
    set((s) => ({ floatingPanels: s.floatingPanels.map((p) => p.id === panelId ? { ...p, zIndex: maxZ + 1 } : p) }));
  },
  setWorkspacePalette: (open) => set({ workspacePaletteOpen: open }),
  setRecoveryPanel: (open) => set({ recoveryPanelOpen: open }),

  // Phase R: Tauri Native Bridge actions
  async detectNativeCapabilities(project_id) {
    const rows = await api.tauriNativeBridge.detectCapabilities(project_id).catch((): TauriNativeCapability[] => []);
    set({ tauriNativeCapabilities: rows });
    return rows;
  },
  async loadNativeWindowStates(project_id) {
    const rows = await api.tauriNativeBridge.listWindowStates(project_id).catch((): TauriNativeWindowState[] => []);
    set({ tauriNativeWindowStates: rows });
  },
  async saveNativeWindowState(project_id, window_key, x, y, width, height, is_maximized, is_fullscreen) {
    const result = await api.tauriNativeBridge.saveWindowState({ project_id, window_key, title: window_key, x, y, width, height, is_maximized, is_fullscreen, is_focused: false }).catch(() => null);
    if (result) {
      set((s) => {
        const idx = s.tauriNativeWindowStates.findIndex((w) => w.window_key === result.window_key);
        const updated = idx >= 0
          ? s.tauriNativeWindowStates.map((w) => w.window_key === result.window_key ? result : w)
          : [result, ...s.tauriNativeWindowStates];
        return { tauriNativeWindowStates: updated };
      });
    }
    return result;
  },
  async registerNativeShortcut(project_id, shortcut_key, action, scope) {
    const result = await api.tauriNativeBridge.registerShortcut(project_id, shortcut_key, action, scope).catch(() => null);
    if (result) {
      set((s) => {
        const idx = s.tauriNativeShortcuts.findIndex((sc) => sc.shortcut_key === result.shortcut_key);
        const updated = idx >= 0
          ? s.tauriNativeShortcuts.map((sc) => sc.shortcut_key === result.shortcut_key ? result : sc)
          : [result, ...s.tauriNativeShortcuts];
        return { tauriNativeShortcuts: updated };
      });
    }
    return result;
  },
  async loadNativeShortcuts(project_id) {
    const rows = await api.tauriNativeBridge.listShortcuts(project_id).catch((): TauriNativeShortcut[] => []);
    set({ tauriNativeShortcuts: rows });
  },
  async recordMenuEvent(project_id, menu_id, label, action) {
    return api.tauriNativeBridge.recordMenuEvent(project_id, menu_id, label, action).catch(() => null);
  },
  async exportNativeBridgeReport(project_id) {
    const result = await api.tauriNativeBridge.exportBridgeReport(project_id).catch(() => null);
    if (result) set({ tauriNativeBridgeReport: result });
    return result;
  },
  setTauriNativeBridgeMessage: (msg) => set({ tauriNativeBridgeMessage: msg }),
  setIsTauriRuntimeDetected: (val) => set({ isTauriRuntimeDetected: val }),

  // Phase V: Runtime Diagnostics actions
  async runDiagnostics(project_id) {
    const events = await api.runtimeDiagnostics.runDiagnostics(project_id).catch((): RuntimeDiagnosticsEvent[] => []);
    set({ diagnosticsEvents: events });
    return events;
  },
  async exportDiagnosticsReport(project_id) {
    const report = await api.runtimeDiagnostics.exportReport(project_id).catch(() => null);
    if (report) set({ diagnosticsReport: report });
    return report;
  },
  async clearDiagnosticsEvents(project_id) {
    const count = await api.runtimeDiagnostics.clearEvents(project_id).catch(() => 0);
    set({ diagnosticsEvents: [] });
    return count;
  },
  setDiagnosticsMessage: (msg) => set({ diagnosticsMessage: msg }),

  pushLog: (e) => set((s) => ({ logs: [e, ...s.logs].slice(0, 200) })),
  pushChat: (m) => set((s) => ({ chat: [...s.chat, m] })),
}));
