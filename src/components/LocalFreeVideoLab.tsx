// LocalFreeVideoLab.tsx — CinemaOS Local Free Video Lab panel.
// Shows ComfyUI/MPS status, real clip count, fallback/final state, and launch buttons.
// Integrates with the existing CapabilityCenter pattern.

import { useState, useCallback } from "react";
import {
  FREE_VIDEO_MODELS,
  SHOT_PLAN,
  getReadinessStatus,
  explainCurrentBlocker,
} from "@lib/localVideoBrain";
import { LOCAL_VIDEO_COMMANDS } from "@lib/localVideoCommands";
import type { LocalVideoStatus, LocalVideoHealthSnapshot } from "@lib/localVideoTypes";

// ── Shared primitives (matches CapabilityCenter aesthetic) ────────────────────

function StatusDot({ ok, warn }: { ok: boolean; warn?: boolean }) {
  const color = ok ? "#4cff91" : warn ? "#ffc94c" : "#ff4c6a";
  return <span style={{ color, fontSize: 10 }}>●</span>;
}

function Row({ label, ok, warn, detail }: { label: string; ok: boolean; warn?: boolean; detail: string }) {
  return (
    <div style={{ display: "flex", gap: 8, alignItems: "flex-start", fontSize: 12, padding: "4px 0", borderBottom: "1px solid #1e2433" }}>
      <StatusDot ok={ok} warn={warn} />
      <span style={{ color: "#c5cfe8", minWidth: 200 }}>{label}</span>
      <span style={{ color: "#7888a4", flex: 1 }}>{detail}</span>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div style={{ marginBottom: 18 }}>
      <div style={{ fontSize: 11, color: "#4c6ef5", fontWeight: 700, letterSpacing: 1, marginBottom: 6, textTransform: "uppercase" }}>{title}</div>
      {children}
    </div>
  );
}

function StatusBadge({ status }: { status: LocalVideoStatus }) {
  const colors: Record<LocalVideoStatus, { bg: string; fg: string }> = {
    READY: { bg: "#0d2e1a", fg: "#4cff91" },
    READY_CANDIDATE: { bg: "#0d2e1a", fg: "#4cff91" },
    LOCAL_DRAFT_READY: { bg: "#1a2e10", fg: "#9aff6b" },
    LOCAL_GENERATION_BLOCKED: { bg: "#2e1a10", fg: "#ff9a6b" },
    PARTIAL_IMPORT: { bg: "#2e2710", fg: "#ffc94c" },
    NOT_READY_FOR_FINAL_UPLOAD: { bg: "#2e1a10", fg: "#ff6b6b" },
    FALLBACK_PROOF_ONLY: { bg: "#2e1a10", fg: "#ff6b6b" },
    UNKNOWN: { bg: "#1e2433", fg: "#7888a4" },
  };
  const { bg, fg } = colors[status] ?? colors.UNKNOWN;
  return (
    <span style={{
      display: "inline-block", padding: "3px 10px", borderRadius: 4,
      background: bg, color: fg, fontSize: 11, fontWeight: 700, letterSpacing: 0.5
    }}>
      {status}
    </span>
  );
}

function ActionButton({
  label, onClick, disabled, variant = "primary", testId
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  variant?: "primary" | "secondary" | "danger";
  testId?: string;
}) {
  const bg = disabled ? "#1e2433" :
    variant === "primary" ? "#4c6ef5" :
    variant === "danger" ? "#5c1a1a" : "#1e2433";
  return (
    <button
      data-testid={testId}
      onClick={onClick}
      disabled={disabled}
      style={{
        padding: "7px 14px", background: bg, color: disabled ? "#4a5568" : "#fff",
        border: variant === "secondary" ? "1px solid #2a3350" : "none",
        borderRadius: 6, cursor: disabled ? "not-allowed" : "pointer",
        fontSize: 12, fontWeight: 600, marginRight: 6, marginBottom: 6,
      }}
    >
      {label}
    </button>
  );
}

// ── Main component ────────────────────────────────────────────────────────────

const SHOTS = Array.from({ length: 12 }, (_, i) => String(i + 1).padStart(2, "0"));

export function LocalFreeVideoLabModule() {
  const [health, setHealth] = useState<LocalVideoHealthSnapshot | null>(null);
  const [running, setRunning] = useState<string | null>(null);
  const [log, setLog] = useState<string[]>([]);
  const [expanded, setExpanded] = useState<"models" | "shots" | "commands" | null>(null);

  const appendLog = (msg: string) => setLog(prev => [...prev.slice(-50), msg]);

  const runNpmScript = useCallback(async (scriptKey: string, label: string) => {
    if (running) return;
    setRunning(label);
    appendLog(`→ ${label}...`);

    try {
      // In native Tauri mode this would invoke a Rust command.
      // In browser prototype mode we emit a mock status.
      appendLog(`[INFO] Would run: npm run ${scriptKey}`);
      appendLog(`[INFO] Open a terminal and run the command above.`);
    } catch (e: unknown) {
      appendLog(`[ERROR] ${String(e)}`);
    } finally {
      setRunning(null);
    }
  }, [running]);

  const mockRefreshHealth = useCallback(() => {
    // Optimistic snapshot — in real usage would call a Tauri health command.
    setHealth({
      comfyuiRunning: false,
      mpsAvailable: true,
      venvReady: true,
      ffmpegAvailable: true,
      modelsInstalled: [],
      realClipCount: 0,
      localGeneratedCount: 0,
      status: "NOT_READY_FOR_FINAL_UPLOAD",
      blocker: "0/12 real clips. ComfyUI not started.",
    });
    appendLog("[INFO] Health refreshed (browser prototype — open terminal for live data)");
  }, []);

  const clipCount = health?.realClipCount ?? 0;
  const status = health?.status ?? getReadinessStatus(clipCount, false);
  const blocker = health ? explainCurrentBlocker({
    comfyuiRunning: health.comfyuiRunning,
    mpsAvailable: health.mpsAvailable,
    modelsInstalled: health.modelsInstalled,
    realClipCount: health.realClipCount,
  }) : null;

  return (
    <div data-testid="local-free-video-lab-panel" style={{ padding: 24, maxWidth: 780 }}>
      {/* Header */}
      <div style={{ fontSize: 18, fontWeight: 700, color: "#e8eaf6", marginBottom: 4 }}>
        Local Free Video Lab
      </div>
      <div style={{ fontSize: 12, color: "#7888a4", marginBottom: 16 }}>
        ComfyUI + LTX-Video/SVD on Apple Silicon MPS — free, local, no paid API.
        Manual web generation fallback: Kling, Runway Gen-4, Pika.
      </div>

      {/* Status badge */}
      <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 20 }}>
        <StatusBadge status={status} />
        <span style={{ fontSize: 12, color: "#7888a4" }}>
          {clipCount}/12 real clips
        </span>
        {blocker && (
          <span style={{ fontSize: 11, color: "#ffc94c", fontStyle: "italic" }}>
            {blocker.slice(0, 80)}{blocker.length > 80 ? "…" : ""}
          </span>
        )}
      </div>

      {/* Primary buttons */}
      <div style={{ marginBottom: 20, display: "flex", flexWrap: "wrap" }}>
        <ActionButton
          testId="btn-local-video-health"
          label="Check Readiness"
          onClick={mockRefreshHealth}
          disabled={!!running}
        />
        <ActionButton
          testId="btn-local-video-start"
          label="Start ComfyUI"
          onClick={() => runNpmScript("local-video:start", "Start ComfyUI")}
          disabled={!!running || health?.comfyuiRunning}
          variant="secondary"
        />
        <ActionButton
          testId="btn-local-video-stop"
          label="Stop ComfyUI"
          onClick={() => runNpmScript("local-video:stop", "Stop ComfyUI")}
          disabled={!!running || !health?.comfyuiRunning}
          variant="secondary"
        />
        <ActionButton
          testId="btn-local-video-test"
          label="Generate Test Clip"
          onClick={() => runNpmScript("local-video:test", "Test Clip")}
          disabled={!!running}
          variant="secondary"
        />
        <ActionButton
          testId="btn-local-video-generate-all"
          label="Generate All 12 Shots"
          onClick={() => runNpmScript("local-video:generate-all", "Generate All 12")}
          disabled={!!running}
          variant="secondary"
        />
        <ActionButton
          testId="btn-free-movie-finalize"
          label="Finalize Real Movie Only"
          onClick={() => runNpmScript("free-movie:finalize-real-only", "Finalize Real Only")}
          disabled={!!running || clipCount < 12}
          variant={clipCount === 12 ? "primary" : "secondary"}
        />
      </div>

      {/* Health section */}
      <Section title="System">
        <Row label="ComfyUI server (127.0.0.1:8188)"
          ok={health?.comfyuiRunning ?? false}
          warn={health === null}
          detail={health?.comfyuiRunning ? "RUNNING" : "NOT RUNNING — npm run local-video:start"} />
        <Row label="MPS (Apple Silicon GPU)"
          ok={health?.mpsAvailable ?? true}
          detail={health?.mpsAvailable !== false ? "AVAILABLE — acceleration enabled" : "UNAVAILABLE — CPU only"} />
        <Row label="Python venv"
          ok={health?.venvReady ?? false}
          warn={health === null}
          detail={health?.venvReady ? "/Volumes/CORSAIR/Workspace/AI_LOCAL_VIDEO/ComfyUI/.venv" : "not created — run local-video:start"} />
        <Row label="ffmpeg"
          ok={health?.ffmpegAvailable ?? true}
          detail={health?.ffmpegAvailable !== false ? "available" : "missing — brew install ffmpeg"} />
      </Section>

      {/* Clip status */}
      <Section title="Real Clips">
        <Row label="Clips in manual_imports"
          ok={clipCount === 12}
          warn={clipCount > 0 && clipCount < 12}
          detail={`${clipCount} / 12 found`} />
        <Row label="final_real/final.mp4"
          ok={status === "READY"}
          warn={false}
          detail={status === "READY" ? "EXISTS and verified" : "NOT YET CREATED"} />
        <Row label="YouTube pack"
          ok={false}
          warn={true}
          detail="FALLBACK_PROOF_OF_CONCEPT only — real final upload blocked until 12 clips exist" />
        <Row label="Fallback cut"
          ok={false}
          warn={true}
          detail="EXISTS — proof-of-concept title-card only, do NOT upload as final" />
      </Section>

      {/* Installed models */}
      <Section title="Local Models (ComfyUI)">
        {FREE_VIDEO_MODELS.filter(m => !m.id.includes("manual")).map(m => (
          <Row key={m.id}
            label={m.name}
            ok={health?.modelsInstalled.includes(m.id) ?? false}
            warn={m.status === "INSTALLABLE" || m.status === "MPS_RISK"}
            detail={`${m.sizeGB}GB — ${m.status} — ${m.bestFor.slice(0, 2).join(", ")}`}
          />
        ))}
      </Section>

      {/* Shot routing table (collapsible) */}
      <div style={{ marginBottom: 12 }}>
        <button
          data-testid="btn-toggle-shot-plan"
          onClick={() => setExpanded(expanded === "shots" ? null : "shots")}
          style={{ background: "none", border: "1px solid #2a3350", borderRadius: 4, color: "#7888a4", fontSize: 11, padding: "4px 10px", cursor: "pointer" }}
        >
          {expanded === "shots" ? "▾" : "▸"} Shot Plan (12 shots)
        </button>
      </div>
      {expanded === "shots" && (
        <Section title="Shot Routing">
          {SHOT_PLAN.map(s => (
            <div key={s.id} style={{ fontSize: 11, display: "flex", gap: 8, padding: "3px 0", borderBottom: "1px solid #1e2433" }}>
              <span style={{ color: "#4c6ef5", minWidth: 60 }}>shot_{s.id}</span>
              <span style={{ color: "#c5cfe8", minWidth: 160 }}>{s.name}</span>
              <span style={{ color: "#7888a4", minWidth: 80 }}>{s.preferredModel === "manual" ? s.webToolFallback : s.preferredModel.toUpperCase()}</span>
              <span style={{ color: s.criticalRules.length > 2 ? "#ff9a6b" : "#7888a4" }}>
                {s.criticalRules[0]}
              </span>
            </div>
          ))}
        </Section>
      )}

      {/* Per-shot generate buttons */}
      <div style={{ marginBottom: 16 }}>
        <div style={{ fontSize: 11, color: "#4c6ef5", fontWeight: 700, letterSpacing: 1, marginBottom: 8, textTransform: "uppercase" }}>Generate Individual Shot</div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>
          {SHOTS.map(s => (
            <button
              key={s}
              data-testid={`btn-generate-shot-${s}`}
              onClick={() => runNpmScript(`local-video:generate-shot -- --shot ${s}`, `Generate shot ${s}`)}
              disabled={!!running}
              style={{
                padding: "5px 10px", background: "#1e2433", color: "#c5cfe8",
                border: "1px solid #2a3350", borderRadius: 4, cursor: running ? "not-allowed" : "pointer", fontSize: 11
              }}
            >
              {s}
            </button>
          ))}
        </div>
      </div>

      {/* Available commands (collapsible) */}
      <div style={{ marginBottom: 12 }}>
        <button
          data-testid="btn-toggle-commands"
          onClick={() => setExpanded(expanded === "commands" ? null : "commands")}
          style={{ background: "none", border: "1px solid #2a3350", borderRadius: 4, color: "#7888a4", fontSize: 11, padding: "4px 10px", cursor: "pointer" }}
        >
          {expanded === "commands" ? "▾" : "▸"} All Slash Commands
        </button>
      </div>
      {expanded === "commands" && (
        <Section title="Commands">
          {LOCAL_VIDEO_COMMANDS.map(c => (
            <div key={c.slash} style={{ fontSize: 11, display: "flex", gap: 8, padding: "3px 0", borderBottom: "1px solid #1e2433" }}>
              <code style={{ color: "#4cff91", minWidth: 240 }}>{c.slash}</code>
              <span style={{ color: "#7888a4" }}>{c.description}</span>
            </div>
          ))}
        </Section>
      )}

      {/* Log */}
      {log.length > 0 && (
        <div style={{ marginTop: 16 }}>
          <div style={{ fontSize: 11, color: "#4c6ef5", fontWeight: 700, letterSpacing: 1, marginBottom: 6, textTransform: "uppercase" }}>Activity Log</div>
          <div style={{
            background: "#0d1117", border: "1px solid #1e2433", borderRadius: 6,
            padding: 12, maxHeight: 140, overflowY: "auto", fontSize: 11, fontFamily: "monospace"
          }}>
            {log.map((l, i) => (
              <div key={i} style={{ color: l.startsWith("[ERROR]") ? "#ff6b6b" : l.startsWith("[INFO]") ? "#7888a4" : "#c5cfe8" }}>
                {l}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Next action */}
      {blocker && (
        <div style={{ marginTop: 16, padding: "10px 14px", background: "#1a1e2e", border: "1px solid #2a3350", borderRadius: 6 }}>
          <div style={{ fontSize: 11, color: "#ffc94c", fontWeight: 700, marginBottom: 4 }}>NEXT ACTION</div>
          <div style={{ fontSize: 12, color: "#c5cfe8" }}>{blocker}</div>
        </div>
      )}
    </div>
  );
}
