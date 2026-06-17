// App.tsx — application shell: sidebar nav, topbar status, command palette,
// chat dock, and the module router. Mirrors the prototype shell, now typed.

import { useEffect, Suspense } from "react";
import { useStore, type ModuleKey, type Mode } from "@store/index";
import { MODULES } from "@components/index";
import { CommandChat } from "@components/CommandChat";
import { NativeWorkspaceShell } from "@components/NativeWorkspaceShell";
import { ModuleErrorBoundary } from "@components/ModuleErrorBoundary";

const NAV: { group: string; items: { key: ModuleKey; label: string }[] }[] = [
  { group: "Production", items: [
    { key: "nodes",   label: "Node Graph"      },
    { key: "agents",  label: "Agent System"    },
    { key: "health",  label: "System Health"   },
    { key: "audit",      label: "Audit Center"       },
    { key: "capability",   label: "Capability Center"  },
    { key: "gemini_prod", label: "Gemini Production"  },
    { key: "ai_drafts",   label: "AI Drafts"          },
    { key: "native",       label: "Native Readiness"   },
    { key: "command", label: "Command Center"  },
    { key: "library", label: "Project Library" },
  ] },
  { group: "Develop", items: [
    { key: "script", label: "Script Studio" }, { key: "scenes", label: "Scene Planner" },
    { key: "shots", label: "Shot List" }, { key: "characters", label: "Character Bible" },
    { key: "locations", label: "Location Bible" }, { key: "prompts", label: "Prompt Studio" } ] },
  { group: "Generate", items: [
    { key: "integration", label: "Google Integration" }, { key: "queue", label: "Generation Queue" },
    { key: "assets", label: "Asset Manager" }, { key: "review", label: "Clip Review" } ] },
  { group: "Assemble", items: [
    { key: "timeline", label: "Timeline Editor" }, { key: "captions", label: "Caption Studio" },
    { key: "audio", label: "Audio Studio" }, { key: "visual", label: "Visual Look" } ] },
  { group: "Deliver", items: [
    { key: "render", label: "Render Engine" }, { key: "qa", label: "QA Engine" },
    { key: "delivery", label: "Delivery Center" },
    { key: "process", label: "Process Note" }, { key: "submission", label: "Submission Pack" } ] },
];

export default function App() {
  const { active, setActive, chatOpen, hydrate, mode, setMode } = useStore();
  const Module = MODULES[active];

  useEffect(() => {
    // PLANNED: read last-open project id from settings; seed in the prototype.
    hydrate("last_fare_ep1").catch(() => {});
  }, [hydrate]);

  return (
    <NativeWorkspaceShell>
    <div className={`shell${chatOpen ? " chat-open" : ""}`} data-testid="app-shell">
      <Topbar />
      <aside className="sidebar">
        <div className="brand"><div className="logo">C</div><div className="nm">CinemaOS<small>Native</small></div></div>
        <nav className="nav">
          {NAV.map((g) => (
            <div key={g.group}>
              <div className="nav-grp">{g.group}</div>
              {g.items.map((it) => (
                <button
                  key={it.key}
                  className={`nav-item${active === it.key ? " active" : ""}`}
                  data-testid={`nav-${it.key}`}
                  onClick={() => setActive(it.key)}
                >
                  {it.label}
                </button>
              ))}
            </div>
          ))}
        </nav>
        <div className="sidefoot">
          <div className="mode-pill" data-testid="cinema-mode-pill">
            {(
              [
                ["manual_google", "Manual",     "cinema-mode-manual"    ],
                ["google_api",    "Google API", "cinema-mode-google-api"],
                ["autopilot",     "Auto-Pilot", "cinema-mode-auto-pilot"],
              ] as [Mode, string, string][]
            ).map(([k, l, tid]) => (
              <button
                key={k}
                className={mode === k ? "on" : ""}
                data-testid={tid}
                onClick={() => setMode(k)}
              >
                {l}
              </button>
            ))}
          </div>
        </div>
      </aside>
      <main className="main">
        <ModuleErrorBoundary>
          <Suspense fallback={<ModuleFallback />}>
            <Module />
          </Suspense>
        </ModuleErrorBoundary>
      </main>
      {chatOpen && <ChatDock />}
    </div>
    </NativeWorkspaceShell>
  );
}

function ModuleFallback() {
  return (
    <div
      data-testid="module-fallback"
      style={{ display: "flex", alignItems: "center", justifyContent: "center", height: "100%", color: "#3b4466", fontSize: 13, letterSpacing: "0.04em" }}
    >
      Loading…
    </div>
  );
}

function Topbar() {
  const { project, toggleChat, setPalette, health, qa } = useStore();
  return (
    <div className="topbar">
      <div className="traffic"><i className="r" /><i className="y" /><i className="g" /></div>
      <div className="tb-title">{project?.title ?? "CinemaOS"} <small>· {project?.episode}</small></div>
      <div className="tb-search" onClick={() => setPalette(true)}>Search & commands ⌘K</div>
      <div style={{ flex: 1 }} />
      <div className="tb-stat" data-testid="db-status"><span className={`dot ${health?.db_connected ? "dot-ok" : "dot-err"}`} />DB</div>
      <div className="tb-stat" data-testid="ffmpeg-status"><span className={`dot ${health?.ffmpeg.found ? "dot-ok" : "dot-warn"}`} />FFmpeg{health?.ffmpeg.found ? "" : " (sim)"}</div>
      <div className="tb-stat" data-testid="qa-status">QA <b>{qa?.score ?? 0}%</b></div>
      <button className="btn sm pri" data-testid="topbar-chat-btn" onClick={toggleChat}>Chat</button>
    </div>
  );
}

// ChatDock ports from cinemaos/chat.jsx; resolve()/execute() now route through
// lib/chat/router.ts (which calls the Rust chat_resolve / chat_execute commands).
function ChatDock() {
  return <CommandChat />;
}
