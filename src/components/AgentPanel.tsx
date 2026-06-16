// AgentPanel.tsx — agent activity panel for the 5 core AI agents.

import { useState } from "react";
import { useStore } from "@store/index";
import api from "@commands/index";
import type { AgentRun } from "@lib/db/types";

// ---- agent registry --------------------------------------------------------

const AGENTS: {
  key: string;
  label: string;
  run: (pid: string) => Promise<AgentRun>;
}[] = [
  { key: "director",        label: "Director",          run: (pid) => api.agents.runDirector(pid)        },
  { key: "producer",        label: "Producer",          run: (pid) => api.agents.runProducer(pid)        },
  { key: "editor",          label: "Editor",            run: (pid) => api.agents.runEditor(pid)          },
  { key: "qa_supervisor",   label: "QA Supervisor",     run: (pid) => api.agents.runQaSupervisor(pid)    },
  { key: "self_healing",    label: "Self-Healing",      run: (pid) => api.agents.runSelfHealing(pid)     },
  { key: "security",        label: "Security",          run: (pid) => api.agents.runSecurity(pid)        },
  { key: "cost_controller", label: "Cost Controller",   run: (pid) => api.agents.runCostController(pid)  },
];

// ---- status styling --------------------------------------------------------

const STATUS_COLOR: Record<string, string> = {
  pending: "#555f78",
  running: "#3dd6f5",
  done:    "#4ade80",
  failed:  "#ff4d4d",
  skipped: "rgba(232,236,244,0.4)",
};

// ---- helpers ---------------------------------------------------------------

function latestPerAgent(runs: AgentRun[]): Map<string, AgentRun> {
  const map = new Map<string, AgentRun>();
  for (const r of runs) {
    const prev = map.get(r.agent);
    if (!prev || (r.finished_at ?? "") > (prev.finished_at ?? "")) {
      map.set(r.agent, r);
    }
  }
  return map;
}

interface ProposedAction {
  label: string;
  cmd: string;
  risky?: boolean;
  args?: Record<string, unknown>;
}

function parseProposed(json: string | null): ProposedAction[] {
  if (!json) return [];
  try {
    const v = JSON.parse(json);
    if (!Array.isArray(v)) return [];
    return v
      .filter((x): x is Record<string, unknown> => x !== null && typeof x === "object")
      .filter((x) => typeof x["label"] === "string" && typeof x["cmd"] === "string")
      .map((x) => ({
        label: x["label"] as string,
        cmd:   x["cmd"]   as string,
        risky: typeof x["risky"] === "boolean" ? x["risky"] : false,
        args:  typeof x["args"]  === "object" && x["args"] !== null
                 ? x["args"] as Record<string, unknown>
                 : undefined,
      }));
  } catch {
    return [];
  }
}

function confBarColor(conf: number | null): string {
  if (conf === null || conf < 50) return "#ff4d4d";
  if (conf < 80) return "#f5a623";
  return "#4ade80";
}

// ---- AgentCard -------------------------------------------------------------

function AgentCard({
  agentKey,
  label,
  run: runFn,
  lastRun,
}: Readonly<{
  agentKey: string;
  label: string;
  run: (pid: string) => Promise<AgentRun>;
  lastRun: AgentRun | undefined;
}>) {
  const { project, loadAgentRuns, refreshWorkflow } = useStore();
  const [running, setRunning] = useState(false);

  const status  = lastRun?.status ?? null;
  // confidence is an integer 0-100 from the backend
  const conf    = lastRun?.confidence ?? null;
  const color   = status ? (STATUS_COLOR[status] ?? "rgba(232,236,244,0.4)") : "#555f78";
  const actions = parseProposed(lastRun?.proposed_actions ?? null);

  async function handleRun() {
    if (!project || running) return;
    setRunning(true);
    try {
      await runFn(project.id);
      await loadAgentRuns();
      await refreshWorkflow();
    } finally {
      setRunning(false);
    }
  }

  return (
    <div
      data-testid={`agent-card-${agentKey}`}
      style={{
        background: "rgba(255,255,255,0.03)",
        border: "1px solid rgba(255,255,255,0.07)",
        borderRadius: 8,
        padding: "12px 14px",
        display: "flex",
        flexDirection: "column",
        gap: 8,
      }}
    >
      {/* top row */}
      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <span style={{
          fontSize: 12, fontWeight: 700, color: "#e8ecf4", flex: 1,
          overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap",
        }}>
          {label}
        </span>
        {status && (
          <span style={{
            fontSize: 9, fontWeight: 700, letterSpacing: "0.07em",
            textTransform: "uppercase", color,
            background: `color-mix(in srgb, ${color} 15%, transparent)`,
            padding: "2px 6px", borderRadius: 4,
          }}>
            {status}
          </span>
        )}
        <button
          className="btn sm pri"
          data-testid={`run-agent-${agentKey}`}
          onClick={handleRun}
          disabled={running || !project}
          style={{ fontSize: 10, padding: "3px 8px" }}
        >
          {running ? "…" : "Run"}
        </button>
      </div>

      {/* last action */}
      {lastRun?.action && (
        <div style={{
          fontSize: 11, color: "rgba(232,236,244,0.5)",
          overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap",
        }}>
          {lastRun.action}
        </div>
      )}

      {/* confidence bar — integer 0-100 */}
      {conf != null && (
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <div style={{
            flex: 1, height: 3, background: "rgba(255,255,255,0.08)",
            borderRadius: 2, overflow: "hidden",
          }}>
            <div style={{
              width: `${Math.min(100, Math.max(0, conf))}%`,
              height: "100%",
              background: confBarColor(conf),
              borderRadius: 2,
              transition: "width 0.4s",
            }} />
          </div>
          <span style={{ fontSize: 9, color: "rgba(232,236,244,0.5)", flexShrink: 0 }}>
            {conf}%
          </span>
        </div>
      )}

      {/* proposed actions as chips — label + cmd, never [object Object] */}
      {actions.length > 0 && (
        <div style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>
          {actions.slice(0, 4).map((a, i) => (
            <span
              key={a.cmd}
              data-testid={`proposed-action-${i}`}
              title={a.risky ? "⚠ Destructive — requires confirmation" : a.cmd}
              style={{
                fontSize: 9,
                color: a.risky ? "#ff4d4d" : "#3dd6f5",
                background: a.risky ? "rgba(255,77,77,0.1)" : "rgba(61,214,245,0.1)",
                border: `1px solid ${a.risky ? "rgba(255,77,77,0.2)" : "rgba(61,214,245,0.2)"}`,
                borderRadius: 4,
                padding: "2px 6px",
                cursor: "default",
                display: "flex",
                gap: 4,
                alignItems: "center",
              }}
            >
              <span data-testid={`proposed-label-${i}`}>{a.label}</span>
              <span style={{ opacity: 0.6, fontFamily: "monospace" }} data-testid={`proposed-cmd-${i}`}>{a.cmd}</span>
            </span>
          ))}
        </div>
      )}

      {/* error */}
      {lastRun?.error && (
        <div style={{ fontSize: 10, color: "#ff4d4d", wordBreak: "break-word" }}>
          {lastRun.error}
        </div>
      )}
    </div>
  );
}

// ---- Main module ------------------------------------------------------------

export function AgentPanelModule() {
  const { agentRuns, agentsRunning, runAllAgents, project } = useStore();
  const latest = latestPerAgent(agentRuns);

  return (
    <div data-testid="agent-panel-module" style={{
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
        <h1 style={{ fontWeight: 700, fontSize: 15, flex: 1, margin: 0 }}>Agent System</h1>
        {project && (
          <button
            className="btn sm pri"
            data-testid="run-all-agents"
            onClick={() => runAllAgents()}
            disabled={agentsRunning}
            style={{ fontSize: 11 }}
          >
            {agentsRunning ? "Running all…" : "Run All"}
          </button>
        )}
      </div>

      {/* body */}
      <div style={{ flex: 1, overflowY: "auto", padding: 16, display: "flex", flexDirection: "column", gap: 10 }}>
        {agentRuns.length === 0 && (
          <div style={{
            textAlign: "center", padding: "20px 20px 12px",
            color: "rgba(232,236,244,0.4)", fontSize: 12, lineHeight: 1.6,
          }}>
            No agent runs yet.<br />Click <strong style={{ color: "rgba(232,236,244,0.7)" }}>Run All</strong> to analyse this project.
          </div>
        )}

        {AGENTS.map((a) => (
          <AgentCard
            key={a.key}
            agentKey={a.key}
            label={a.label}
            run={a.run}
            lastRun={latest.get(a.key)}
          />
        ))}
      </div>
    </div>
  );
}
