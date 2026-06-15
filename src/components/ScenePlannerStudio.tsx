// ScenePlannerStudio.tsx — port of cinemaos/mod-develop.jsx (ModScenes section)
// Three-column card grid with a slide-in inspector panel when a scene is selected.
// "Rebuild plan" is disabled (calls Actions.planScenes() in prototype — paid/unsafe).
// Notes textarea is UI-only local state (no safe persisted action exists for scene notes).
// Security: no generation, no veo, no image generation, no queue execution, no auto-commit, no external editor.

import { useState, useMemo } from "react";
import { useStore } from "@store/index";
import type { Scene, Shot } from "@lib/db/types";
import {
  StatusPill, SceneTag, MiniKpi, ProgressBar, RouteTag, Thumb,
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

function beatColor(beat: string): string {
  return BEAT_COLORS[beat] ?? "var(--tx-2)";
}

function beatBg(beat: string): string {
  const c = beatColor(beat);
  return `color-mix(in srgb, ${c} 14%, transparent)`;
}

// ── Constants ─────────────────────────────────────────────────────────────────

const STATUS_OPTIONS = ["all", "ready", "planning"] as const;
type StatusOption = typeof STATUS_OPTIONS[number];

// ── Helpers ───────────────────────────────────────────────────────────────────

// Map scene status to StatusPill class — avoids nested ternary (S3358).
function sceneStatusClass(status: string): string {
  if (status === "ready")    return "approved";
  if (status === "planning") return "queued";
  return status;
}

function progressVariant(pct: number): "good" | "warn" | "default" {
  if (pct === 100) return "good";
  if (pct > 0)     return "warn";
  return "default";
}

// ── Scene card ────────────────────────────────────────────────────────────────

interface SceneCardProps {
  readonly scene: Scene;
  readonly shots: Shot[];
  readonly selected: boolean;
  readonly onSelect: () => void;
  readonly onOpenShots: () => void;
}

function SceneCard({ scene, shots, selected, onSelect, onOpenShots }: SceneCardProps) {
  const sceneShots  = shots.filter((sh) => sh.scene_id === scene.id);
  const approved    = sceneShots.filter((sh) => sh.clip_id != null).length;
  const pct         = sceneShots.length > 0
    ? Math.round((approved / sceneShots.length) * 100)
    : 0;
  const bc = beatColor(scene.beat ?? "");

  // Outer div acts as card container; inner button is the selectable body.
  // We avoid a <button> wrapping a <button> (invalid HTML / SonarLint S6848).
  return (
    <div
      className="panel scene-card"
      style={{
        "--cc": bc,
        outline: selected ? "2px solid var(--ac)" : "none",
        outlineOffset: 2,
      } as React.CSSProperties}
      data-testid="scene-planner-card"
    >
      {/* Selectable body — native button for a11y */}
      <button
        type="button"
        style={{
          display: "block", width: "100%", textAlign: "left",
          background: "none", border: "none", padding: 0, cursor: "pointer",
        }}
        aria-pressed={selected}
        onClick={onSelect}
      >
        {/* header row: scene number + beat tag */}
        <div className="row" style={{ marginBottom: 8 }}>
          <SceneTag id={scene.id} data-testid="scene-planner-scene-tag" />
          <span className="spacer" />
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
        </div>

        {/* title + purpose */}
        <div className="b" style={{ fontSize: 13.5, marginBottom: 5 }}>
          {scene.title ?? "Untitled"}
        </div>
        <div className="muted" style={{ fontSize: 11.5, marginBottom: 10, minHeight: 32 }}>
          {scene.purpose ?? ""}
        </div>

        {/* duration row */}
        <div className="drow" style={{ padding: "5px 0", border: "none" }}>
          <span className="dk" style={{ width: 70 }}>Duration</span>
          <span className="dv mono">{scene.dur}s</span>
        </div>

        {/* shots row */}
        <div className="drow" style={{ padding: "5px 0", borderTop: "1px solid var(--line)", borderBottom: "none" }}>
          <span className="dk" style={{ width: 70 }}>Shots</span>
          <span className="dv">{approved}/{sceneShots.length} approved</span>
        </div>

        {/* progress bar */}
        <ProgressBar
          value={pct}
          variant={progressVariant(pct)}
          data-testid="scene-planner-progress"
        />
      </button>

      {/* Footer row — outside the selectable button to avoid nested buttons */}
      <div className="row" style={{ marginTop: 10 }}>
        <StatusPill
          status={sceneStatusClass(scene.status ?? "planning")}
          data-testid="scene-planner-status-pill"
        />
        <span className="spacer" />
        {/* Open Shot List — safe navigation only */}
        <button
          type="button"
          className="btn ghost sm"
          onClick={onOpenShots}
          data-testid="scene-planner-safe-action"
        >
          Shots →
        </button>
      </div>
    </div>
  );
}

// ── Inspector panel ───────────────────────────────────────────────────────────

interface InspectorProps {
  readonly scene: Scene;
  readonly shots: Shot[];
  readonly onClose: () => void;
}

function InspectorPanel({ scene, shots, onClose }: InspectorProps) {
  const bc        = beatColor(scene.beat ?? "");
  const sceneShots = shots.filter((sh) => sh.scene_id === scene.id);
  const approved   = sceneShots.filter((sh) => sh.clip_id != null).length;
  const pct        = sceneShots.length > 0
    ? Math.round((approved / sceneShots.length) * 100)
    : 0;

  return (
    <div
      className="panel"
      style={{ minWidth: 260, flexShrink: 0 }}
      data-testid="scene-planner-inspector"
    >
      {/* inspector header */}
      <div className="ph" style={{ gap: 8 }}>
        <SceneTag id={scene.id} />
        <span className="b" style={{ fontSize: 13 }}>{scene.title ?? "Untitled"}</span>
        <span className="spacer" />
        <button type="button" className="btn ghost sm" onClick={onClose} aria-label="Close inspector">
          ✕
        </button>
      </div>

      <div style={{ padding: "10px 13px", display: "flex", flexDirection: "column", gap: 10 }}>
        {/* beat */}
        <div className="drow" style={{ borderBottom: "none" }}>
          <span className="dk">Beat</span>
          <span
            className="tag"
            style={{ color: bc, background: beatBg(scene.beat ?? ""), fontSize: 10.5, padding: "1.5px 7px" }}
          >
            {scene.beat}
          </span>
        </div>

        {/* duration */}
        <div className="drow" style={{ borderBottom: "none" }}>
          <span className="dk">Duration</span>
          <span className="dv mono">{scene.dur}s</span>
        </div>

        {/* status */}
        <div className="drow" style={{ borderBottom: "none" }}>
          <span className="dk">Status</span>
          <StatusPill status={sceneStatusClass(scene.status ?? "planning")} />
        </div>

        {/* purpose */}
        {scene.purpose && (
          <div>
            <div className="lab" style={{ marginBottom: 4 }}>Purpose</div>
            <div className="dim" style={{ fontSize: 11.5 }}>{scene.purpose}</div>
          </div>
        )}

        {/* progress */}
        <div>
          <div className="row" style={{ gap: 6, marginBottom: 4 }}>
            <span className="lab" style={{ margin: 0 }}>Clips</span>
            <span className="dim" style={{ fontSize: 10.5, marginLeft: "auto" }}>
              {approved}/{sceneShots.length}
            </span>
          </div>
          <ProgressBar value={pct} variant={progressVariant(pct)} />
        </div>

        {/* related shots */}
        {sceneShots.length > 0 && (
          <div>
            <div className="lab" style={{ marginBottom: 6 }}>Shots</div>
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              {sceneShots.map((sh) => (
                <div
                  key={sh.id}
                  className="panel-2"
                  style={{ padding: "6px 9px", display: "flex", alignItems: "center", gap: 8 }}
                  data-testid="scene-planner-related-shot"
                >
                  <Thumb code={sh.code} />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div className="row" style={{ gap: 6, marginBottom: 2 }}>
                      <span className="mono b" style={{ fontSize: 11, color: "var(--ac)" }}>{sh.code}</span>
                      <RouteTag route={sh.route} />
                    </div>
                    <div className="dim truncate" style={{ fontSize: 10.5 }}>
                      {sh.action ?? "—"}
                    </div>
                  </div>
                  <StatusPill status={sh.status} />
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ── Main component ────────────────────────────────────────────────────────────

export function ScenePlannerStudio() {
  const { project, scenes, shots, setActive } = useStore();
  const [query,       setQuery]       = useState("");
  const [fStatus,     setFStatus]     = useState<StatusOption>("all");
  const [selectedId,  setSelectedId]  = useState<string | null>(null);

  const totalDur   = useMemo(() => scenes.reduce((a, sc) => a + sc.dur, 0), [scenes]);
  const readyCount = useMemo(() => scenes.filter((sc) => sc.status === "ready").length, [scenes]);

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

  const selectedScene = useMemo(
    () => scenes.find((sc) => sc.id === selectedId) ?? null,
    [scenes, selectedId],
  );

  const totalShots    = shots.length;
  const approvedShots = shots.filter((sh) => sh.clip_id != null).length;

  return (
    <div className="modwrap" data-testid="scene-planner-studio">
      {/* ── header ── */}
      <div className="modhead">
        <div>
          <h1>Scene Planner</h1>
          <div className="sub">
            {scenes.length} scene{scenes.length === 1 ? "" : "s"} · {totalDur}s
            {project ? ` · target ${project.target_min}–${project.target_max}s` : ""}
          </div>
        </div>
        <div className="spacer" />
        {/* Rebuild plan disabled — calls Actions.planScenes() in prototype (paid/unsafe) */}
        <button className="btn" disabled title="Requires Gemini capability gate">
          Rebuild plan
        </button>
      </div>

      {/* ── KPI bar ── */}
      <div className="row" style={{ padding: "10px 20px", gap: 16 }} data-testid="scene-planner-kpis">
        <MiniKpi lab="Scenes"   val={scenes.length} />
        <MiniKpi lab="Total dur" val={`${totalDur}s`} />
        <MiniKpi lab="Ready"    val={readyCount} good={readyCount === scenes.length && scenes.length > 0} />
        <MiniKpi lab="Shots"    val={totalShots} />
        <MiniKpi lab="Approved" val={approvedShots} good={approvedShots === totalShots && totalShots > 0} />
      </div>

      {/* ── filter bar ── */}
      <div className="row" style={{ padding: "0 20px 12px", gap: 10 }}>
        <label htmlFor="scene-planner-search-input" className="sr-only">Search scenes</label>
        <input
          id="scene-planner-search-input"
          className="field"
          placeholder="Search scenes…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          style={{ maxWidth: 240 }}
          data-testid="scene-planner-search"
        />
        <div className="seg" data-testid="scene-planner-status-filter">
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
        <button
          className="btn ghost sm"
          onClick={() => setActive("shots")}
          data-testid="scene-planner-safe-action"
        >
          Open Shot List
        </button>
      </div>

      {/* ── main content ── */}
      <div className="scroll modpad">
        <div className="row" style={{ gap: 16, alignItems: "flex-start" }}>
          {/* scene grid */}
          <div style={{ flex: 1, minWidth: 0 }}>
            <div data-testid="scene-planner-list">
              {filtered.length === 0 ? (
                <div
                  className="panel"
                  style={{ padding: 24, textAlign: "center", color: "var(--tx-3)" }}
                  data-testid="scene-planner-empty"
                >
                  No scenes match.
                </div>
              ) : (
                <div className="three-col">
                  {filtered.map((sc) => (
                    <SceneCard
                      key={sc.id}
                      scene={sc}
                      shots={shots}
                      selected={selectedId === sc.id}
                      onSelect={() => setSelectedId(selectedId === sc.id ? null : sc.id)}
                      onOpenShots={() => setActive("shots")}
                    />
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* inspector panel — shown when a scene is selected */}
          {selectedScene && (
            <InspectorPanel
              scene={selectedScene}
              shots={shots}
              onClose={() => setSelectedId(null)}
            />
          )}
        </div>
      </div>
    </div>
  );
}
