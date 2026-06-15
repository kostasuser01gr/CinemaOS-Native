// ScriptStudio.tsx — port of cinemaos/mod-develop.jsx (ModScript section)
// Two-column layout: left = scene cards with dialogue; right = story beats + source script stub.
// Version selector is UI-only local state. Re-adapt is disabled (paid Gemini call).
// All mutations are UI-only; no generation, no paid calls, no Gemini, no auto-commit.
// Security: no adaptScript execution, no script rewrite, no external editor, no file deletion.

import { useState, useMemo } from "react";
import { useStore } from "@store/index";
import type { Scene, Shot } from "@lib/db/types";
import {
  StatusPill, SceneTag, MiniKpi, ProgressBar,
} from "./ui/Primitives";

// ── Beat colours ──────────────────────────────────────────────────────────────

const BEAT_COLORS: Readonly<Record<string, string>> = {
  Hook:        "var(--ac)",
  Inciting:    "#7fd1ff",
  Rising:      "var(--violet)",
  Escalation:  "var(--warn)",
  Climax:      "var(--danger)",
  Cliffhanger: "var(--good)",
};

// ── Constants ─────────────────────────────────────────────────────────────────

const STATUS_OPTIONS = ["all", "ready", "planning"] as const;
type StatusOption = typeof STATUS_OPTIONS[number];

const VERSIONS = ["v1", "v2", "v3"] as const;
type Version = typeof VERSIONS[number];

// ── Helpers ───────────────────────────────────────────────────────────────────

function beatColor(beat: string): string {
  return BEAT_COLORS[beat] ?? "var(--tx-2)";
}

function beatBg(beat: string): string {
  const c = beatColor(beat);
  return `color-mix(in srgb, ${c} 14%, transparent)`;
}

// Status normaliser — avoids nested ternary (S3358).
function sceneStatusLabel(status: string): string {
  if (status === "ready")    return "ready";
  if (status === "planning") return "planning";
  return status;
}

// ── Scene card ────────────────────────────────────────────────────────────────

interface SceneCardProps {
  readonly scene: Scene;
  readonly shots: Shot[];
}

function SceneCard({ scene, shots }: SceneCardProps) {
  const sceneShots = shots.filter((sh) => sh.scene_id === scene.id);
  const approvedCount = sceneShots.filter((sh) => sh.clip_id != null).length;
  const progressPct = sceneShots.length > 0
    ? Math.round((approvedCount / sceneShots.length) * 100)
    : 0;

  const dialogueLines = sceneShots.filter(
    (sh) => sh.dialogue != null && !sh.dialogue.startsWith("("),
  );

  const bc = beatColor(scene.beat ?? "");

  return (
    <div
      className="panel scene-card"
      style={{ "--cc": bc } as React.CSSProperties}
      data-testid="script-studio-scene-card"
    >
      <div className="row" style={{ gap: 9, marginBottom: 7 }}>
        <SceneTag id={scene.id} data-testid="script-studio-scene-tag" />
        <span className="b" style={{ fontSize: 13 }}>{scene.title}</span>
        <span
          className="tag"
          style={{
            color: bc,
            background: beatBg(scene.beat ?? ""),
            fontSize: 10.5,
            padding: "1.5px 7px",
          }}
        >
          {scene.beat}
        </span>
        <span className="spacer" />
        <span className="dim mono" style={{ fontSize: 11 }}>{scene.dur}s</span>
      </div>

      <div
        className="muted"
        style={{ fontSize: 12, marginBottom: dialogueLines.length > 0 ? 8 : 0 }}
        data-testid="script-studio-action-preview"
      >
        {scene.purpose}.
      </div>

      {dialogueLines.map((d) => {
        const colonIdx = (d.dialogue ?? "").indexOf(":");
        const speaker = colonIdx > -1 ? (d.dialogue ?? "").slice(0, colonIdx) : "";
        const line    = colonIdx > -1 ? (d.dialogue ?? "").slice(colonIdx + 1).trim() : (d.dialogue ?? "");
        return (
          <div
            key={d.id}
            style={{
              fontSize: 12,
              padding: "2px 0 2px 12px",
              borderLeft: "2px solid var(--line-2)",
              marginBottom: 3,
            }}
            data-testid="script-studio-dialogue-preview"
          >
            <span className="mono" style={{ fontSize: 10.5, color: "var(--tx-2)" }}>
              {speaker}
            </span>{" "}
            <span style={{ color: "var(--tx-1)" }}>{line}</span>
          </div>
        );
      })}

      <div style={{ marginTop: 10 }}>
        <ProgressBar value={progressPct} data-testid="script-studio-progress" />
        <div className="row" style={{ marginTop: 6 }}>
          <StatusPill
            status={sceneStatusLabel(scene.status ?? "planning")}
            data-testid="script-studio-status-pill"
          />
          <span className="spacer" />
          <span className="dim" style={{ fontSize: 10.5 }}>
            {approvedCount}/{sceneShots.length} clips
          </span>
        </div>
      </div>
    </div>
  );
}

// ── Main component ────────────────────────────────────────────────────────────

export function ScriptStudio() {
  const { project, scenes, shots, setActive } = useStore();
  const [ver, setVer] = useState<Version>("v3");
  const [query, setQuery] = useState("");
  const [fStatus, setFStatus] = useState<StatusOption>("all");

  const totalDur = useMemo(
    () => scenes.reduce((acc, sc) => acc + sc.dur, 0),
    [scenes],
  );

  const readyCount    = useMemo(() => scenes.filter((sc) => sc.status === "ready").length,    [scenes]);
  const planningCount = useMemo(() => scenes.filter((sc) => sc.status === "planning").length, [scenes]);

  const filtered = useMemo(() => {
    const q = query.toLowerCase();
    return scenes.filter((sc) => {
      if (fStatus !== "all" && sc.status !== fStatus) return false;
      if (q) {
        return (
          (sc.title ?? "").toLowerCase().includes(q) ||
          (sc.purpose ?? "").toLowerCase().includes(q) ||
          (sc.beat ?? "").toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [scenes, query, fStatus]);

  const targetMin = project?.target_min ?? 75;
  const targetMax = project?.target_max ?? 90;

  return (
    <div className="modwrap" data-testid="script-studio">
      {/* ── header ── */}
      <div className="modhead">
        <div>
          <h1>Script Studio</h1>
          <div className="sub">
            Adapted cut · {scenes.length} scene{scenes.length === 1 ? "" : "s"} · ~{totalDur}s · target {targetMin}–{targetMax}s
          </div>
        </div>
        <div className="spacer" />

        {/* version selector — UI-only local state */}
        <div className="seg">
          {VERSIONS.map((v) => (
            <button
              key={v}
              className={ver === v ? "on" : undefined}
              onClick={() => setVer(v)}
              aria-pressed={ver === v}
            >
              {v}
            </button>
          ))}
        </div>

        {/* Re-adapt disabled — calls Actions.adaptScript() in prototype (paid Gemini) */}
        <button className="btn" disabled title="Requires Gemini capability gate">
          Re-adapt
        </button>
      </div>

      {/* ── KPI bar ── */}
      <div className="row" style={{ padding: "10px 20px", gap: 16 }} data-testid="script-studio-kpis">
        <MiniKpi lab="Scenes"    val={scenes.length} />
        <MiniKpi lab="Total dur" val={`${totalDur}s`} />
        <MiniKpi lab="Target"    val={`${targetMin}–${targetMax}s`} />
        <MiniKpi lab="Ready"     val={readyCount}    good={readyCount === scenes.length && scenes.length > 0} />
        <MiniKpi lab="Planning"  val={planningCount} warn={planningCount > 0} />
      </div>

      {/* ── filter bar ── */}
      <div className="row" style={{ padding: "0 20px 12px", gap: 10 }}>
        <label htmlFor="script-studio-search-input" className="sr-only">Search scenes</label>
        <input
          id="script-studio-search-input"
          className="field"
          placeholder="Search scenes…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          style={{ maxWidth: 240 }}
          data-testid="script-studio-search"
        />
        <div className="seg" data-testid="script-studio-status-filter">
          {STATUS_OPTIONS.map((s) => (
            <button
              key={s}
              className={fStatus === s ? "on" : undefined}
              onClick={() => setFStatus(s)}
              aria-pressed={fStatus === s}
            >
              {s}
            </button>
          ))}
        </div>
        <div className="spacer" />
        {/* Open Shot List — safe navigation only */}
        <button
          className="btn ghost sm"
          onClick={() => setActive("shots")}
          data-testid="script-studio-safe-action"
        >
          Open Shot List
        </button>
      </div>

      {/* ── main content ── */}
      <div className="scroll modpad">
        <div className="two-col">
          {/* left: scene cards */}
          <div className="col" style={{ gap: 11 }}>
            <div data-testid="script-studio-scene-list">
              {filtered.length === 0 ? (
                <div
                  className="panel"
                  style={{ padding: 24, textAlign: "center", color: "var(--tx-3)" }}
                  data-testid="script-studio-empty"
                >
                  No scenes match.
                </div>
              ) : (
                filtered.map((sc) => (
                  <SceneCard key={sc.id} scene={sc} shots={shots} />
                ))
              )}
            </div>
          </div>

          {/* right: story beats + source script */}
          <div className="col" style={{ gap: 14 }}>
            <div className="panel">
              <div className="ph">
                <h3>Story Beats</h3>
              </div>
              <div style={{ padding: 13 }}>
                {scenes.map((sc) => (
                  <div key={sc.id} className="row" style={{ gap: 9, padding: "5px 0" }}>
                    <span className="mono dim" style={{ width: 26 }}>S{sc.n}</span>
                    <span
                      className="tag"
                      style={{
                        color: beatColor(sc.beat ?? ""),
                        background: beatBg(sc.beat ?? ""),
                        width: 84,
                        textAlign: "center" as const,
                        fontSize: 10.5,
                        padding: "1.5px 7px",
                      }}
                    >
                      {sc.beat}
                    </span>
                    <span className="truncate" style={{ fontSize: 11.5 }}>{sc.title}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* source script — import disabled */}
            <div className="panel">
              <div className="ph">
                <h3>Source Script</h3>
                <span className="spacer" />
                {/* Import disabled — no safe gated action exists for file import */}
                <button className="btn ghost sm" disabled title="Import not available">
                  Import
                </button>
              </div>
              <div style={{ padding: 13 }}>
                <label htmlFor="script-source-textarea" className="sr-only">Source script text</label>
                <textarea
                  id="script-source-textarea"
                  className="field mono"
                  rows={6}
                  style={{ fontSize: 11 }}
                  readOnly
                  defaultValue={
                    `${project?.title ?? "Project"} — source script\n\n` +
                    "(Paste full source script to re-adapt.\n" +
                    "Import and adapt are disabled in this build.)"
                  }
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
