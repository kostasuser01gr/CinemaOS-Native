// components/index.ts — the module registry. Each of the 29 modules is loaded
// lazily via React.lazy() so only the active module's chunk is fetched on first
// visit. All 29 modules were eagerly imported before Phase AW; lazy splitting
// reduces initial parse cost and speeds up first meaningful paint in Tauri.

import { lazy, createElement } from "react";
import type { ModuleKey } from "@store/index";
import type { ComponentType } from "react";

// lazyComp wraps React.lazy + named-export reshape into ComponentType so the
// MODULES record keeps its typed signature without per-entry casts.
function lazyComp<T extends ComponentType>(
  factory: () => Promise<{ default: T }>
): ComponentType {
  return lazy(factory) as unknown as ComponentType;
}

const CommandCenter = lazyComp(() =>
  import("./CommandCenter").then((m) => ({ default: m.CommandCenter }))
);
const TimelineModule = lazyComp(() =>
  import("./CoreModules").then((m) => ({ default: m.TimelineModule }))
);
const RenderModule = lazyComp(() =>
  import("./CoreModules").then((m) => ({ default: m.RenderModule }))
);
const CaptionModule = lazyComp(() =>
  import("./CoreModules").then((m) => ({ default: m.CaptionModule }))
);
const QaModule = lazyComp(() =>
  import("./CoreModules").then((m) => ({ default: m.QaModule }))
);
const NodeGraphModule = lazyComp(() =>
  import("./NodeGraph").then((m) => ({ default: m.NodeGraphModule }))
);
const AgentPanelModule = lazyComp(() =>
  import("./AgentPanel").then((m) => ({ default: m.AgentPanelModule }))
);
const SelfHealPanelModule = lazyComp(() =>
  import("./SelfHealPanel").then((m) => ({ default: m.SelfHealPanelModule }))
);
const AuditPanelModule = lazyComp(() =>
  import("./AuditPanel").then((m) => ({ default: m.AuditPanelModule }))
);
const DeliveryPanelModule = lazyComp(() =>
  import("./DeliveryPanel").then((m) => ({ default: m.DeliveryPanelModule }))
);
const NativeReadinessPanelModule = lazyComp(() =>
  import("./NativeReadinessPanel").then((m) => ({ default: m.NativeReadinessPanelModule }))
);
const CapabilityCenterModule = lazyComp(() =>
  import("./CapabilityCenter").then((m) => ({ default: m.CapabilityCenterModule }))
);
const GeminiProductionPanelModule = lazyComp(() =>
  import("./GeminiProductionPanel").then((m) => ({ default: m.GeminiProductionPanelModule }))
);
const AIDraftsPanelModule = lazyComp(() =>
  import("./AIDraftsPanel").then((m) => ({ default: m.AIDraftsPanelModule }))
);
const ShotListStudio = lazyComp(() =>
  import("./ShotListStudio").then((m) => ({ default: m.ShotListStudio }))
);
const GenerationQueueStudio = lazyComp(() =>
  import("./GenerationQueueStudio").then((m) => ({ default: m.GenerationQueueStudio }))
);
const ClipReviewBoard = lazyComp(() =>
  import("./ClipReviewBoard").then((m) => ({ default: m.ClipReviewBoard }))
);
const AssetManagerStudio = lazyComp(() =>
  import("./AssetManagerStudio").then((m) => ({ default: m.AssetManagerStudio }))
);
const ScriptStudio = lazyComp(() =>
  import("./ScriptStudio").then((m) => ({ default: m.ScriptStudio }))
);
const ScenePlannerStudio = lazyComp(() =>
  import("./ScenePlannerStudio").then((m) => ({ default: m.ScenePlannerStudio }))
);
const CharacterBibleStudio = lazyComp(() =>
  import("./CharacterBibleStudio").then((m) => ({ default: m.CharacterBibleStudio }))
);
const LocationBibleStudio = lazyComp(() =>
  import("./LocationBibleStudio").then((m) => ({ default: m.LocationBibleStudio }))
);
const PromptStudio = lazyComp(() =>
  import("./PromptStudio").then((m) => ({ default: m.PromptStudio }))
);
const ProjectLibraryStudio = lazyComp(() =>
  import("./ProjectLibraryStudio").then((m) => ({ default: m.ProjectLibraryStudio }))
);
const GoogleIntegrationStudio = lazyComp(() =>
  import("./GoogleIntegrationStudio").then((m) => ({ default: m.GoogleIntegrationStudio }))
);
const AudioStudio = lazyComp(() =>
  import("./AudioStudio").then((m) => ({ default: m.AudioStudio }))
);
const VisualLookStudio = lazyComp(() =>
  import("./VisualLookStudio").then((m) => ({ default: m.VisualLookStudio }))
);
const ProcessNoteStudio = lazyComp(() =>
  import("./ProcessNoteStudio").then((m) => ({ default: m.ProcessNoteStudio }))
);
const SubmissionPackStudio = lazyComp(() =>
  import("./SubmissionPackStudio").then((m) => ({ default: m.SubmissionPackStudio }))
);

// Phase BJ: Creator Brief — named export, integrated into CommandCenter as a section.
// Not in MODULES (no new ModuleKey added — all 29 slots occupied).
export { CreatorBriefStudio } from "./CreatorBriefStudio";

// Retained for future modules; not wired into MODULES.
export const Placeholder = (name: string): ComponentType => {
  const label = name.replace(/([A-Z])/g, " $1").trim();
  return function P() {
    return createElement("div", { style: { padding: "20px 24px" } },
      createElement("h1", { style: { fontSize: 16, fontWeight: 700, color: "#e8ecf4", margin: 0 } }, label)
    );
  };
};

export const MODULES: Record<ModuleKey, ComponentType> = {
  command: CommandCenter,
  library: ProjectLibraryStudio,
  script: ScriptStudio,
  scenes: ScenePlannerStudio,
  shots: ShotListStudio,
  characters: CharacterBibleStudio,
  locations: LocationBibleStudio,
  prompts: PromptStudio,
  integration: GoogleIntegrationStudio,
  queue: GenerationQueueStudio,
  assets: AssetManagerStudio,
  review: ClipReviewBoard,
  timeline: TimelineModule,
  captions: CaptionModule,
  audio: AudioStudio,
  visual: VisualLookStudio,
  render: RenderModule,
  qa: QaModule,
  process: ProcessNoteStudio,
  submission: SubmissionPackStudio,
  nodes: NodeGraphModule,
  agents: AgentPanelModule,
  health: SelfHealPanelModule,
  audit: AuditPanelModule,
  delivery: DeliveryPanelModule,
  native: NativeReadinessPanelModule,
  capability: CapabilityCenterModule,
  gemini_prod: GeminiProductionPanelModule,
  ai_drafts: AIDraftsPanelModule,
};
