// components/index.ts — the module registry. Each of the 21 modules from the
// prototype ports to a component here 1:1 (same UI, now reading the typed store
// and calling action functions instead of the vanilla store).
//
// Port status:
//   ✓ scaffolded here   → App shell, CommandCenter (reference port below)
//   ◻ port from prototype → the remaining modules. Their markup is identical to
//     ../../CinemaOS Native.html (cinemaos/mod-*.jsx); only the data source
//     changes (useStore() hook + actions.* + @commands bindings).
//
// This file is the single map the App router uses.

import { createElement } from "react";
import type { ModuleKey } from "@store/index";
import type { ComponentType } from "react";

import { CommandCenter } from "./CommandCenter";
import { CaptionModule, QaModule, RenderModule, TimelineModule } from "./CoreModules";
import { NodeGraphModule } from "./NodeGraph";
import { AgentPanelModule } from "./AgentPanel";
import { SelfHealPanelModule } from "./SelfHealPanel";
import { AuditPanelModule } from "./AuditPanel";
import { DeliveryPanelModule } from "./DeliveryPanel";
import { NativeReadinessPanelModule } from "./NativeReadinessPanel";
import { CapabilityCenterModule } from "./CapabilityCenter";
import { GeminiProductionPanelModule } from "./GeminiProductionPanel";
import { AIDraftsPanelModule } from "./AIDraftsPanel";
import { ShotListStudio } from "./ShotListStudio";
import { GenerationQueueStudio } from "./GenerationQueueStudio";
import { ClipReviewBoard } from "./ClipReviewBoard";
import { AssetManagerStudio } from "./AssetManagerStudio";
import { ScriptStudio } from "./ScriptStudio";
import { ScenePlannerStudio } from "./ScenePlannerStudio";
import { CharacterBibleStudio } from "./CharacterBibleStudio";
import { LocationBibleStudio } from "./LocationBibleStudio";
import { PromptStudio } from "./PromptStudio";
import { ProjectLibraryStudio } from "./ProjectLibraryStudio";
import { GoogleIntegrationStudio } from "./GoogleIntegrationStudio";
import { AudioStudio } from "./AudioStudio";

// PLANNED ports — implement by lifting each prototype module into a .tsx file:
//   Timeline, CaptionStudio,
//   AudioStudio, VisualLook, RenderEngine, QAEngine, GoogleIntegration,
//   CharacterBible, LocationBible, PromptStudio,
//   ProjectLibrary, ProcessNote, SubmissionPack
const Placeholder = (name: string): ComponentType => {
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
  visual: Placeholder("VisualLook"),
  render: RenderModule,
  qa: QaModule,
  process: Placeholder("ProcessNote"),
  submission: Placeholder("SubmissionPack"),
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
