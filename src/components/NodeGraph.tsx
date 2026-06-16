// NodeGraph.tsx — visual pipeline graph showing all workflow nodes in a DAG grid.

import { useEffect } from "react";
import { useStore } from "@store/index";
import type { WorkflowNode } from "@lib/db/types";
import type { ModuleKey } from "@store/index";

// ---- layout ----------------------------------------------------------------

const ROWS: { kind: string; module: ModuleKey }[][] = [
  [
    { kind: "idea",             module: "command"    },
    { kind: "script",           module: "script"     },
    { kind: "adaptation",       module: "script"     },
    { kind: "scene_plan",       module: "scenes"     },
    { kind: "shot_list",        module: "shots"      },
  ],
  [
    { kind: "character_bible",  module: "characters" },
    { kind: "location_bible",   module: "locations"  },
    { kind: "style_bible",      module: "visual"     },
    { kind: "prompt_pack",      module: "prompts"    },
  ],
  [
    { kind: "image_generation", module: "queue"      },
    { kind: "video_generation", module: "queue"      },
    { kind: "manual_import",    module: "assets"     },
    { kind: "clip_review",      module: "review"     },
  ],
  [
    { kind: "timeline",         module: "timeline"   },
    { kind: "captions",         module: "captions"   },
    { kind: "audio_mix",        module: "audio"      },
    { kind: "watermark",        module: "visual"     },
  ],
  [
    { kind: "render",           module: "render"     },
    { kind: "qa",               module: "qa"         },
    { kind: "delivery_pack",    module: "submission" },
  ],
];

// ---- status colours --------------------------------------------------------

const STATUS_COLOR: Record<string, string> = {
  idle:     "#555f78",
  ready:    "#5b7fa6",
  running:  "#3dd6f5",
  blocked:  "#f5a623",
  failed:   "#ff4d4d",
  complete: "#4ade80",
};

const STATUS_BG: Record<string, string> = {
  idle:     "rgba(85,95,120,0.15)",
  ready:    "rgba(91,127,166,0.15)",
  running:  "rgba(61,214,245,0.12)",
  blocked:  "rgba(245,166,35,0.12)",
  failed:   "rgba(255,77,77,0.12)",
  complete: "rgba(74,222,128,0.12)",
};

// ---- helpers ----------------------------------------------------------------

function humanKind(kind: string) {
  return kind.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

function parsePayload(json: string | null | undefined): { next_action?: string } {
  if (!json) return {};
  try { return JSON.parse(json); } catch { return {}; }
}

// ---- NodeCard --------------------------------------------------------------

function NodeCard({
  node,
  fallbackKind,
  onClick,
}: {
  node: WorkflowNode | undefined;
  fallbackKind: string;
  onClick: () => void;
}) {
  const status     = node?.status ?? "idle";
  const label      = node?.label  ?? humanKind(fallbackKind);
  const color      = STATUS_COLOR[status] ?? STATUS_COLOR.idle;
  const bg         = STATUS_BG[status]    ?? STATUS_BG.idle;
  const isRunning  = status === "running";
  const isBlocked  = status === "blocked";
  const payload    = parsePayload(node?.payload_json);
  const nextAction = payload.next_action ?? null;
  const blockReason = isBlocked ? (node?.error ?? null) : null;

  return (
    <button
      data-testid={`node-card-${fallbackKind}`}
      onClick={onClick}
      title={node?.error ?? label}
      style={{
        background: bg,
        border: `1px solid ${isRunning ? "#3dd6f5" : "rgba(255,255,255,0.08)"}`,
        borderRadius: 8,
        padding: "10px 12px",
        cursor: "pointer",
        textAlign: "left",
        display: "flex",
        flexDirection: "column",
        gap: 4,
        minWidth: 0,
        animation: isRunning ? "pulse-border 1.6s ease-in-out infinite" : "none",
        transition: "box-shadow 0.2s",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
        <span style={{
          width: 7, height: 7, borderRadius: "50%",
          background: color, flexShrink: 0,
          boxShadow: isRunning ? `0 0 6px ${color}` : "none",
        }} />
        <span style={{
          fontSize: 11, fontWeight: 600, color: "#e8ecf4",
          overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap",
        }}>
          {label}
        </span>
      </div>

      <span style={{
        fontSize: 9, fontWeight: 700, letterSpacing: "0.06em",
        textTransform: "uppercase", color,
      }}>
        {status}
      </span>

      {node?.agent_owner && (
        <span style={{ fontSize: 9, color: "rgba(232,236,244,0.4)", marginTop: 1 }}>
          {node.agent_owner}
        </span>
      )}

      {node?.estimated_cost != null && (
        <span style={{
          fontSize: 9, color: "#f5a623",
          background: "rgba(245,166,35,0.12)",
          borderRadius: 3, padding: "1px 4px", alignSelf: "flex-start",
        }}>
          ~{node.estimated_cost} cr
        </span>
      )}

      {blockReason && (
        <span data-testid={`node-blocked-reason-${fallbackKind}`} style={{
          fontSize: 9, color: "#f5a623",
          overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap",
        }}>
          ⚠ {blockReason}
        </span>
      )}

      {nextAction && !isBlocked && (
        <span data-testid={`node-next-action-${fallbackKind}`} style={{
          fontSize: 9, color: "rgba(61,214,245,0.7)",
          overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap",
        }}>
          → {nextAction}
        </span>
      )}
    </button>
  );
}

// ---- Legend ----------------------------------------------------------------

function Legend() {
  return (
    <div style={{
      display: "flex", gap: 16, flexWrap: "wrap",
      padding: "10px 16px",
      borderTop: "1px solid rgba(255,255,255,0.07)",
      background: "rgba(0,0,0,0.15)",
    }}>
      {Object.entries(STATUS_COLOR).map(([s, c]) => (
        <div key={s} style={{ display: "flex", alignItems: "center", gap: 5 }}>
          <span style={{ width: 7, height: 7, borderRadius: "50%", background: c }} />
          <span style={{ fontSize: 10, color: "rgba(232,236,244,0.5)", textTransform: "capitalize" }}>{s}</span>
        </div>
      ))}
    </div>
  );
}

// ---- Main module ------------------------------------------------------------

export function NodeGraphModule() {
  const { workflowNodes, agentsRunning, refreshWorkflow, runAllAgents, setActive } = useStore();

  useEffect(() => {
    refreshWorkflow();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const byKind = new Map(workflowNodes.map((n) => [n.kind, n]));

  return (
    <div data-testid="node-graph-module" style={{
      display: "flex", flexDirection: "column", height: "100%",
      background: "#0f1420", color: "#e8ecf4",
      fontFamily: "system-ui, sans-serif",
    }}>
      {/* header */}
      <div style={{
        display: "flex", alignItems: "center", gap: 10,
        padding: "14px 20px",
        borderBottom: "1px solid rgba(255,255,255,0.07)",
        background: "#141927",
      }}>
        <h1 style={{ fontWeight: 700, fontSize: 15, flex: 1, margin: 0 }}>Node Graph</h1>
        <button
          className="btn sm"
          data-testid="refresh-workflow"
          onClick={() => refreshWorkflow()}
          style={{ fontSize: 11 }}
        >
          Refresh
        </button>
        <button
          className="btn sm pri"
          data-testid="run-all-agents"
          onClick={() => runAllAgents()}
          disabled={agentsRunning}
          style={{ fontSize: 11 }}
        >
          {agentsRunning ? "Running…" : "Run All Agents"}
        </button>
      </div>

      {/* grid */}
      <div style={{ flex: 1, overflowY: "auto", padding: "20px 20px 0" }}>
        {workflowNodes.length === 0 ? (
          <EmptyState onRefresh={refreshWorkflow} />
        ) : (
          <div data-testid="node-graph-grid" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            {ROWS.map((row, ri) => (
              <div key={ri} style={{
                display: "grid",
                gridTemplateColumns: "repeat(5, 1fr)",
                gap: 10,
              }}>
                {row.map((cell) => (
                  <NodeCard
                    key={cell.kind}
                    node={byKind.get(cell.kind)}
                    fallbackKind={cell.kind}
                    onClick={() => setActive(cell.module)}
                  />
                ))}
                {Array.from({ length: 5 - row.length }).map((_, i) => (
                  <div key={`empty-${ri}-${i}`} />
                ))}
              </div>
            ))}
          </div>
        )}
      </div>

      <Legend />

      <style>{`
        @keyframes pulse-border {
          0%, 100% { box-shadow: 0 0 0 1px #3dd6f5, 0 4px 24px rgba(61,214,245,0.25); }
          50%       { box-shadow: 0 0 0 1px #3dd6f5, 0 8px 40px rgba(61,214,245,0.5); }
        }
        @keyframes spin { to { transform: rotate(360deg); } }
      `}</style>
    </div>
  );
}

// ---- Empty state with auto-refresh -----------------------------------------

function EmptyState({ onRefresh }: { onRefresh: () => void }) {
  useEffect(() => {
    const t = setInterval(onRefresh, 3000);
    return () => clearInterval(t);
  }, [onRefresh]);

  return (
    <div style={{
      display: "flex", flexDirection: "column", alignItems: "center",
      justifyContent: "center", gap: 12, padding: "60px 0",
      color: "rgba(232,236,244,0.5)",
    }}>
      <div style={{
        width: 36, height: 36, border: "2px solid #3dd6f5",
        borderTopColor: "transparent", borderRadius: "50%",
        animation: "spin 0.9s linear infinite",
      }} />
      <span style={{ fontSize: 13 }}>Computing pipeline state…</span>
    </div>
  );
}
