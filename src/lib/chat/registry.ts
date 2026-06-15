// lib/chat/registry.ts — frontend mirror of src-tauri/src/chat/registry.rs.
// Keep in sync with the Rust copy (Rust is authoritative for native routing).
// Drives the slash autocomplete, command palette, and preview cards.

export type Group =
  | "Story" | "Shot" | "Prompt" | "Generation" | "Timeline"
  | "Caption" | "Audio" | "Render" | "QA" | "Delivery" | "System";

export interface CommandDef {
  slash: string;
  action: string;       // routed action id (shared with UI)
  group: Group;
  expensive: boolean;   // spends Google credits => confirm gate
  baseCredits: number;  // per-unit estimate
  arg?: string;
  module: string;       // navigate target
  label: string;
  desc: string;
}

export const COMMANDS: CommandDef[] = [
  // Story
  { slash: "/create-project", action: "project.create", group: "Story", expensive: false, baseCredits: 0, module: "library", label: "Create project", desc: "Scaffold a new vertical film project." },
  { slash: "/adapt-script", action: "script.adapt", group: "Story", expensive: true, baseCredits: 1, module: "script", label: "Adapt script", desc: "Compress to a 75–90s cut; mark beats." },
  { slash: "/create-character-bible", action: "characters.create_bible", group: "Story", expensive: true, baseCredits: 1, module: "characters", label: "Create character bible", desc: "Generate strict reusable character continuity." },
  { slash: "/create-location-bible", action: "locations.create_bible", group: "Story", expensive: true, baseCredits: 1, module: "locations", label: "Create location bible", desc: "Generate strict reusable location continuity." },
  { slash: "/plan-scenes", action: "scenes.plan", group: "Story", expensive: false, baseCredits: 0, module: "scenes", label: "Plan scenes", desc: "Rebuild the scene plan from beats." },
  // Shot
  { slash: "/build-shotlist", action: "shots.generate", group: "Shot", expensive: false, baseCredits: 0, module: "shots", label: "Build shot list", desc: "Generate the full shot list." },
  { slash: "/approve-shot", action: "assets.approve", group: "Shot", expensive: false, baseCredits: 0, arg: "shot code", module: "review", label: "Approve shot", desc: "Approve a clip + assign to timeline." },
  // Prompt
  { slash: "/generate-prompts", action: "prompts.generate", group: "Prompt", expensive: true, baseCredits: 2, module: "prompts", label: "Generate prompts", desc: "Image + Veo prompts per shot." },
  // Generation
  { slash: "/queue-images", action: "images.generate", group: "Generation", expensive: true, baseCredits: 2, module: "queue", label: "Queue images", desc: "Queue reference-image jobs." },
  { slash: "/queue-veo", action: "videos.generate", group: "Generation", expensive: true, baseCredits: 18, module: "queue", label: "Queue Veo clips", desc: "Queue Veo video jobs." },
  { slash: "/regenerate-shot", action: "videos.generate", group: "Generation", expensive: true, baseCredits: 18, arg: "shot code", module: "queue", label: "Regenerate shot", desc: "Re-queue a shot for generation." },
  { slash: "/run-queue", action: "gen.run", group: "Generation", expensive: true, baseCredits: 0, module: "queue", label: "Run queue", desc: "Execute all queued generations." },
  { slash: "/import-clip", action: "assets.import", group: "Generation", expensive: false, baseCredits: 0, arg: "shot code", module: "queue", label: "Import clip", desc: "Manual fallback import." },
  // Timeline
  { slash: "/build-timeline", action: "timeline.assemble", group: "Timeline", expensive: false, baseCredits: 0, module: "timeline", label: "Build timeline", desc: "Assemble approved clips." },
  { slash: "/split-clip", action: "timeline.split", group: "Timeline", expensive: false, baseCredits: 0, arg: "at seconds", module: "timeline", label: "Split clip", desc: "Split at the playhead." },
  // Caption
  { slash: "/create-captions", action: "captions.generate", group: "Caption", expensive: false, baseCredits: 0, module: "captions", label: "Create captions", desc: "From dialogue timing." },
  { slash: "/export-srt", action: "captions.export", group: "Caption", expensive: false, baseCredits: 0, module: "captions", label: "Export SRT", desc: "Write a SubRip sidecar." },
  // Audio
  { slash: "/mix-audio", action: "audio.mix", group: "Audio", expensive: false, baseCredits: 0, module: "audio", label: "Mix audio", desc: "Normalize + duck + beds." },
  // Render
  { slash: "/render-draft", action: "render.start", group: "Render", expensive: true, baseCredits: 0, module: "render", label: "Render draft", desc: "FFmpeg draft MP4." },
  { slash: "/render-final", action: "render.start", group: "Render", expensive: true, baseCredits: 0, module: "render", label: "Render final", desc: "Final 1080×1920 MP4." },
  { slash: "/add-watermark", action: "visual.applyLook", group: "Render", expensive: false, baseCredits: 0, module: "visual", label: "Add watermark", desc: "Add the overlay." },
  // QA
  { slash: "/run-qa", action: "qa.run", group: "QA", expensive: false, baseCredits: 0, module: "qa", label: "Run QA", desc: "Checklist + readiness score." },
  { slash: "/run-qa-ai-review", action: "qa.ai_review", group: "QA", expensive: true, baseCredits: 1, module: "qa", label: "AI QA review", desc: "Gemini continuity and production-risk review." },
  // Delivery
  { slash: "/upload-drive", action: "drive.upload", group: "Delivery", expensive: true, baseCredits: 0, module: "submission", label: "Upload to Drive", desc: "Final + pack to Drive." },
  { slash: "/create-submission-pack", action: "submission.createPack", group: "Delivery", expensive: false, baseCredits: 0, module: "submission", label: "Submission pack", desc: "Assemble all deliverables." },
  // System
  { slash: "/test-api", action: "creds.test", group: "System", expensive: false, baseCredits: 0, module: "integration", label: "Test API", desc: "Validate the Gemini key." },
  { slash: "/detect-routes", action: "routes.detect", group: "System", expensive: false, baseCredits: 0, module: "integration", label: "Detect routes", desc: "Refresh route availability." },
  { slash: "/set-budget", action: "project.setBudget", group: "System", expensive: false, baseCredits: 0, arg: "credits", module: "integration", label: "Set budget", desc: "Credit guardrail." },
];

export function findCommand(slash: string): CommandDef | undefined {
  return COMMANDS.find((c) => c.slash === slash);
}

export const GROUPS: Group[] = ["Story", "Shot", "Prompt", "Generation", "Timeline", "Caption", "Audio", "Render", "QA", "Delivery", "System"];
