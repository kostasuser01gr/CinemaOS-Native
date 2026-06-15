// ShotListStudio.tsx — port of cinemaos/mod-shots.jsx to typed Tauri store.
// Split layout: filterable shot table (left) + selected-shot inspector (right).
// All data from Zustand store; no localStorage, no prototype Store.update.
// Editable fields use local React state — wire to editShot command when available.
// Security: no generation calls, no paid API invocations, no auto-commit.

import { useState, useMemo } from "react";
import { useStore } from "@store/index";
import { select } from "@lib/db/index";
import type { Shot, Character, Location, Scene } from "@lib/db/types";
import {
  StatusPill, RouteTag, Stars, Thumb, SceneTag, MiniKpi,
} from "./ui/Primitives";

// ── Helpers ──────────────────────────────────────────────────────────────────

const STATUSES = ["planned", "queued", "generated", "approved", "rejected"] as const;

function charIds(shot: Shot): string[] {
  try { return JSON.parse(shot.characters ?? "[]") as string[]; }
  catch { return []; }
}

// Map route key → display label without nested ternary.
function routeLabel(k: string): string {
  const labels: Record<string, string> = { veo: "Veo", image: "Image", manual: "Manual" };
  return labels[k] ?? k;
}

// ── ShotListStudio ────────────────────────────────────────────────────────────

export function ShotListStudio() {
  const { project, shots, scenes, characters, locations } = useStore();
  const [selId, setSelId] = useState<string | null>(shots[0]?.id ?? null);
  const [query, setQuery]     = useState("");
  const [fScene, setFScene]   = useState("all");
  const [fStatus, setFStatus] = useState("all");

  const filtered = useMemo(() => {
    const q = query.toLowerCase();
    return shots.filter((sh) => {
      if (fScene !== "all" && sh.scene_id !== fScene) return false;
      if (fStatus !== "all" && sh.status !== fStatus) return false;
      if (q && !sh.code.toLowerCase().includes(q) && !(sh.action ?? "").toLowerCase().includes(q)) return false;
      return true;
    });
  }, [shots, fScene, fStatus, query]);

  const approved = select.approvedShots(shots).length;
  const totalDur = shots.reduce((a, s) => a + s.dur, 0);
  const planned  = shots.filter((s) => s.status === "planned").length;
  const sel      = shots.find((s) => s.id === selId) ?? null;

  return (
    <div className="modwrap" data-testid="shot-list-studio">
      {/* ── Module header ── */}
      <header className="modhead">
        <div>
          <h1>Shot List Studio</h1>
          <div className="sub">
            {shots.length} shots · {approved} approved · {totalDur}s total
          </div>
        </div>
        <div className="spacer" />

        {/* Status filter buttons in header (buttons, not spans, for a11y) */}
        {STATUSES.map((st) => {
          const n = shots.filter((s) => s.status === st).length;
          return (
            <button
              key={st}
              className={`st ${st}`}
              style={{ cursor: "pointer", opacity: fStatus === st ? 1 : 0.7, border: "none", background: "none" }}
              onClick={() => setFStatus(fStatus === st ? "all" : st)}
              aria-pressed={fStatus === st}
            >
              {n} {st}
            </button>
          );
        })}

        {/* Queue planned: disabled — requires capability gate, not safe to trigger */}
        <button
          className="btn"
          disabled
          title="Capability gate required — use the Generation Queue module"
          data-testid="shot-list-safe-action"
        >
          Queue planned
        </button>
      </header>

      {/* ── KPI row ── */}
      <div className="cc-grid" style={{ padding: "10px 16px 0" }} data-testid="shot-list-kpis">
        <MiniKpi lab="Total"    val={shots.length} />
        <MiniKpi lab="Approved" val={approved} good={approved > 0} />
        <MiniKpi lab="Planned"  val={planned}  warn={planned > 0} />
        <MiniKpi lab="Duration" val={`${totalDur}s`}
          sub={project ? `target ${project.target_min ?? "?"}–${project.target_max ?? "?"}s` : undefined} />
      </div>

      {/* ── Split: table + inspector ── */}
      <div className="split">
        {/* ── Left: filter bar + table ── */}
        <div className="grow col" style={{ minWidth: 0 }}>
          <div className="row" style={{ gap: 8, padding: "10px 16px", borderBottom: "1px solid var(--line)" }}>
            <input
              id="sls-search"
              className="field"
              type="text"
              placeholder="Search shots…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              data-testid="shot-list-search"
              style={{ width: 160 }}
              aria-label="Search shots by code or action"
            />
            <select
              id="sls-status"
              className="field"
              value={fStatus}
              onChange={(e) => setFStatus(e.target.value)}
              data-testid="shot-list-status-filter"
              style={{ width: 140 }}
              aria-label="Filter by status"
            >
              <option value="all">All statuses</option>
              {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
            <select
              id="sls-scene"
              className="field"
              value={fScene}
              onChange={(e) => setFScene(e.target.value)}
              style={{ width: 160 }}
              aria-label="Filter by scene"
            >
              <option value="all">All scenes</option>
              {scenes.map((sc) => (
                <option key={sc.id} value={sc.id}>S{sc.n} · {sc.title}</option>
              ))}
            </select>
            <span className="dim" style={{ fontSize: 11.5, marginLeft: "auto" }}>
              {filtered.length} shown
            </span>
          </div>

          <div className="scroll grow">
            {filtered.length === 0 ? (
              <div className="empty" data-testid="shot-list-empty">
                No shots match the current filter.
              </div>
            ) : (
              <table className="tbl" data-testid="shot-list-table">
                <thead>
                  <tr>
                    <th style={{ width: 64 }}>Shot</th>
                    <th>Action</th>
                    <th style={{ width: 70 }}>Dur</th>
                    <th style={{ width: 90 }}>Route</th>
                    <th style={{ width: 96 }}>Status</th>
                    <th style={{ width: 86 }}>Rating</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((sh) => (
                    <ShotRow
                      key={sh.id}
                      sh={sh}
                      selected={selId === sh.id}
                      onSelect={() => setSelId(sh.id)}
                    />
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>

        {/* ── Right: inspector ── */}
        {sel && (
          <ShotInspector
            key={sel.id}
            sh={sel}
            scenes={scenes}
            characters={characters}
            locations={locations}
          />
        )}
      </div>
    </div>
  );
}

// ── ShotRow ───────────────────────────────────────────────────────────────────

interface ShotRowProps {
  readonly sh: Shot;
  readonly selected: boolean;
  readonly onSelect: () => void;
}

function ShotRow({ sh, selected, onSelect }: Readonly<ShotRowProps>) {
  return (
    <tr
      className={selected ? "sel" : ""}
      onClick={onSelect}
      onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") onSelect(); }}
      tabIndex={0}
      role="row"
      aria-selected={selected}
      style={{ cursor: "pointer" }}
      data-testid="shot-list-row"
    >
      <td>
        <div className="row" style={{ gap: 5 }}>
          <SceneTag id={sh.scene_id} data-testid="shot-list-scene-tag" />
          <span className="mono b" style={{ fontSize: 11.5 }}>{sh.code}</span>
        </div>
      </td>
      <td>
        <div className="truncate" style={{ maxWidth: 320 }}>{sh.action ?? "—"}</div>
        <div className="dim" style={{ fontSize: 10.5 }}>
          {[sh.framing, sh.location].filter(Boolean).join(" · ")}
        </div>
      </td>
      <td className="mono dim">{sh.dur}s</td>
      <td><RouteTag route={sh.route} data-testid="shot-list-route-tag" /></td>
      <td>
        <StatusPill status={sh.status} data-testid="shot-list-status-pill" />
        {sh.regen_count > 0 && (
          <span className="dim" style={{ fontSize: 10, marginLeft: 4 }}>↻{sh.regen_count}</span>
        )}
      </td>
      <td><Stars value={sh.rating} data-testid="shot-list-stars" /></td>
    </tr>
  );
}

// ── ShotInspector ─────────────────────────────────────────────────────────────
// Editable fields use local React state — mutations are NOT persisted to the
// store or database. Wire to editShot(id, patch) Rust command when available.

interface ShotInspectorProps {
  readonly sh: Shot;
  readonly scenes: readonly Scene[];
  readonly characters: readonly Character[];
  readonly locations: readonly Location[];
}

type FieldPatch = {
  readonly action:   string;
  readonly framing:  string;
  readonly camera:   string;
  readonly lighting: string;
  readonly dialogue: string;
  readonly sound:    string;
  readonly notes:    string;
  readonly route:    string;
};

function ShotInspector({ sh, scenes, characters, locations }: Readonly<ShotInspectorProps>) {
  const [patch, setPatch] = useState<FieldPatch>({
    action:   sh.action   ?? "",
    framing:  sh.framing  ?? "",
    camera:   sh.camera   ?? "",
    lighting: sh.lighting ?? "",
    dialogue: sh.dialogue ?? "",
    sound:    sh.sound    ?? "",
    notes:    sh.notes    ?? "",
    route:    sh.route,
  });

  const scene    = scenes.find((sc) => sc.id === sh.scene_id);
  const locObj   = locations.find((l) => l.id === sh.location);
  const charList = charIds(sh).map((cid) => characters.find((c) => c.id === cid)).filter(Boolean);

  // Stable field ID prefix avoids collisions when inspector re-mounts on selection change.
  const fid = `insp-${sh.id}`;

  const set = (field: keyof Omit<FieldPatch, "route">) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      setPatch((p) => ({ ...p, [field]: e.target.value }));

  return (
    <div className="inspector" data-testid="shot-list-inspector">
      <div className="ph">
        <span className="mono b" style={{ color: "var(--ac)" }}>{sh.code}</span>
        <span className="spacer" />
        <StatusPill status={sh.status} />
      </div>

      <div className="scroll grow">
        {/* Thumbnail */}
        <div style={{ margin: 14 }}>
          <Thumb code={`${sh.code} · ${sh.route}`} dur={sh.dur}
            data-testid="shot-list-thumb"
            style={{ width: "100%", height: 200, borderRadius: 10 }} />
        </div>

        {/* Scene — display only, no form control */}
        <div className="insp-field">
          <span className="lab">Scene</span>
          <div className="row" style={{ gap: 6 }}>
            {scene && <span className="tag muted">S{scene.n}</span>}
            <span style={{ fontSize: 12.5 }}>{scene?.title ?? "—"}</span>
          </div>
        </div>

        {/* Action */}
        <div className="insp-field">
          <label className="lab" htmlFor={`${fid}-action`}>Action</label>
          <textarea id={`${fid}-action`} className="field" rows={2}
            value={patch.action} onChange={set("action")}
            style={{ width: "100%", fontSize: 12.5, resize: "vertical" }} />
        </div>

        {/* Framing + Camera */}
        <div className="row" style={{ gap: 0 }}>
          <div className="insp-field grow">
            <label className="lab" htmlFor={`${fid}-framing`}>Framing</label>
            <input id={`${fid}-framing`} className="field" value={patch.framing}
              onChange={set("framing")} style={{ width: "100%" }} />
          </div>
          <div className="insp-field grow" style={{ borderLeft: "1px solid var(--line)" }}>
            <label className="lab" htmlFor={`${fid}-camera`}>Camera</label>
            <input id={`${fid}-camera`} className="field" value={patch.camera}
              onChange={set("camera")} style={{ width: "100%" }} />
          </div>
        </div>

        {/* Lighting */}
        <div className="insp-field">
          <label className="lab" htmlFor={`${fid}-lighting`}>Lighting</label>
          <input id={`${fid}-lighting`} className="field" value={patch.lighting}
            onChange={set("lighting")} style={{ width: "100%" }} />
        </div>

        {/* Characters — display only */}
        <div className="insp-field">
          <span className="lab">Characters</span>
          <div className="row wrap" style={{ gap: 5 }}>
            {charList.length > 0
              ? charList.map((c) => (
                  <span key={c!.id} className="tag" style={{ fontSize: 10.5 }}>{c!.name}</span>
                ))
              : <span className="dim">—</span>}
          </div>
        </div>

        {/* Location — display only */}
        <div className="insp-field">
          <span className="lab">Location</span>
          <span style={{ fontSize: 12.5 }}>{locObj?.name ?? sh.location ?? "—"}</span>
        </div>

        {/* Dialogue */}
        <div className="insp-field">
          <label className="lab" htmlFor={`${fid}-dialogue`}>Dialogue</label>
          <textarea id={`${fid}-dialogue`} className="field" rows={2}
            value={patch.dialogue} onChange={set("dialogue")} placeholder="No dialogue"
            style={{ width: "100%", fontSize: 12.5, resize: "vertical" }} />
        </div>

        {/* Sound */}
        <div className="insp-field">
          <label className="lab" htmlFor={`${fid}-sound`}>Sound</label>
          <input id={`${fid}-sound`} className="field" value={patch.sound}
            onChange={set("sound")} style={{ width: "100%" }} />
        </div>

        {/* Generation route — display only label, buttons not a labelled control */}
        <div className="insp-field">
          <span className="lab">Generation route</span>
          <div className="mode-pill" style={{ background: "var(--bg-2)" }}>
            {(["veo", "image", "manual"] as const).map((k) => (
              <button
                key={k}
                className={patch.route === k ? "on" : ""}
                onClick={() => setPatch((p) => ({ ...p, route: k }))}
              >
                {routeLabel(k)}
              </button>
            ))}
          </div>
        </div>

        {/* Notes */}
        <div className="insp-field">
          <label className="lab" htmlFor={`${fid}-notes`}>Notes</label>
          <textarea id={`${fid}-notes`} className="field" rows={2}
            value={patch.notes} onChange={set("notes")} placeholder="Add a note…"
            style={{ width: "100%", fontSize: 12.5, resize: "vertical" }} />
        </div>

        {/* Regen count — display only */}
        {sh.regen_count > 0 && (
          <div className="insp-field">
            <span className="lab">Regenerations</span>
            <span className="mono dim" style={{ fontSize: 11.5 }}>↻ {sh.regen_count}</span>
          </div>
        )}
      </div>

      {/* Inspector footer — safe actions only; no generation triggered */}
      <div className="row" style={{ padding: 12, borderTop: "1px solid var(--line)", gap: 8 }}>
        {/* Regenerate: disabled — requires capability gate + Veo availability */}
        <button className="btn grow" disabled
          title="Requires capability gate — use Generation Queue"
          data-testid="shot-list-safe-action">
          Regenerate
        </button>

        {sh.status === "approved" ? (
          <button className="btn good grow" disabled data-testid="shot-list-safe-action">
            Approved
          </button>
        ) : (
          <button className="btn pri grow" disabled={!sh.clip_id}
            title={sh.clip_id ? "Assign clip to shot" : "No clip — generate or import first"}
            data-testid="shot-list-safe-action">
            Approve
          </button>
        )}
      </div>
    </div>
  );
}
