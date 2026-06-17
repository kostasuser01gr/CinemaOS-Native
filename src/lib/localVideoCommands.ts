// lib/localVideoCommands.ts — Slash command definitions for the Local Free Video Brain.
// Maps /local-video-* and /free-movie-* commands to descriptions and npm scripts.

export interface LocalVideoCommand {
  slash: string;
  description: string;
  npmScript: string | null;
  requiresConfirm: boolean;
  category: "generation" | "health" | "movie" | "info";
}

export const LOCAL_VIDEO_COMMANDS: LocalVideoCommand[] = [
  // ── Health / status ──────────────────────────────────────────────────────
  {
    slash: "/local-video-health",
    description: "Run full local video health check — ComfyUI, MPS, models, clips",
    npmScript: "local-video:health",
    requiresConfirm: true,
    category: "health",
  },
  {
    slash: "/local-video-discover",
    description: "Discover available local video models and write model matrix doc",
    npmScript: "local-video:discover",
    requiresConfirm: true,
    category: "health",
  },
  {
    slash: "/free-movie-check-readiness",
    description: "Check how many real clips exist and whether the movie is ready to finalize",
    npmScript: "free-movie:check-readiness",
    requiresConfirm: true,
    category: "movie",
  },

  // ── ComfyUI server ────────────────────────────────────────────────────────
  {
    slash: "/local-video-start",
    description: "Start the local ComfyUI server on 127.0.0.1:8188",
    npmScript: "local-video:start",
    requiresConfirm: true,
    category: "health",
  },
  {
    slash: "/local-video-stop",
    description: "Stop the local ComfyUI server",
    npmScript: "local-video:stop",
    requiresConfirm: true,
    category: "health",
  },

  // ── Generation ───────────────────────────────────────────────────────────
  {
    slash: "/local-video-test",
    description: "Generate a single test clip to verify local stack works",
    npmScript: "local-video:test",
    requiresConfirm: true,
    category: "generation",
  },
  {
    slash: "/local-video-generate-shot",
    description: "Generate a specific shot locally (e.g. /local-video-generate-shot 01)",
    npmScript: "local-video:generate-shot",
    requiresConfirm: true,
    category: "generation",
  },
  {
    slash: "/local-video-generate-all",
    description: "Generate all 12 Last Fare shots locally via ComfyUI",
    npmScript: "local-video:generate-all",
    requiresConfirm: true,
    category: "generation",
  },

  // ── Movie pipeline ────────────────────────────────────────────────────────
  {
    slash: "/free-movie-finalize-real-only",
    description: "Finalize real movie — requires all 12 clips, gates on import/render/SHA",
    npmScript: "free-movie:finalize-real-only",
    requiresConfirm: true,
    category: "movie",
  },
  {
    slash: "/free-movie-open-todo",
    description: "Show the real clip generation TODO list",
    npmScript: null,
    requiresConfirm: false,
    category: "info",
  },
  {
    slash: "/free-movie-open-prompt-pack",
    description: "Show the free generation pack folder",
    npmScript: null,
    requiresConfirm: false,
    category: "info",
  },
];

export function findCommand(slash: string): LocalVideoCommand | undefined {
  const normalized = slash.startsWith("/") ? slash : `/${slash}`;
  return LOCAL_VIDEO_COMMANDS.find(c => c.slash === normalized);
}

export function getCommandsByCategory(category: LocalVideoCommand["category"]): LocalVideoCommand[] {
  return LOCAL_VIDEO_COMMANDS.filter(c => c.category === category);
}

export function getNpmRunCommand(slash: string): string | null {
  const cmd = findCommand(slash);
  if (!cmd?.npmScript) return null;
  return `npm run ${cmd.npmScript}${cmd.requiresConfirm ? " -- --confirm" : ""}`;
}

export function listCommands(): string {
  const byCategory: Record<string, LocalVideoCommand[]> = {};
  for (const cmd of LOCAL_VIDEO_COMMANDS) {
    byCategory[cmd.category] ??= [];
    byCategory[cmd.category].push(cmd);
  }

  const lines: string[] = ["## Local Free Video Commands", ""];
  for (const [cat, cmds] of Object.entries(byCategory)) {
    lines.push(`### ${cat.charAt(0).toUpperCase() + cat.slice(1)}`);
    for (const c of cmds) {
      lines.push(`- \`${c.slash}\` — ${c.description}`);
    }
    lines.push("");
  }
  return lines.join("\n");
}
