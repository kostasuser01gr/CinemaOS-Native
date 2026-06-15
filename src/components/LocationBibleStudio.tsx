// LocationBibleStudio.tsx — port of cinemaos/mod-develop.jsx (ModLocations section)
// Three-column location card grid with thumbnail block, property rows, continuity
// rules, image prompt panel, and a click-to-open inspector showing linked shots/scenes.
// "Generate Locations" is disabled (calls paid AI generation in prototype).
// Security: no location generation, no paid AI call, no queue execution, no external editor, no auto-commit, no file deletion.

import { useState, useMemo } from "react";
import { useStore } from "@store/index";
import type { Location, Shot, Scene } from "@lib/db/types";
import { MiniKpi, RouteTag, Thumb, SceneTag, StatusPill } from "./ui/Primitives";

// ── Weather filter ────────────────────────────────────────────────────────────

const WEATHER_OPTIONS = ["all", "Rainy", "N/A"] as const;
type WeatherOption = typeof WEATHER_OPTIONS[number];

function matchesWeather(loc: Location, filter: WeatherOption): boolean {
  if (filter === "all") return true;
  if (filter === "N/A") return (loc.weather ?? "") === "N/A";
  return (loc.weather ?? "").toLowerCase().includes("rain");
}

// ── Location thumbnail ────────────────────────────────────────────────────────

interface ThumbBlockProps {
  readonly name: string;
}

function LocationThumb({ name }: ThumbBlockProps) {
  return (
    <div
      className="thumb"
      style={{
        height: 110, borderRadius: 0,
        borderLeft: "none", borderRight: "none", borderTop: "none",
        position: "relative", overflow: "hidden",
        background: "linear-gradient(160deg, var(--bg-2) 0%, var(--bg-3) 100%)",
      }}
      data-testid="location-bible-thumb"
    >
      <div className="grain" />
      <span
        className="tcode"
        style={{
          position: "absolute", bottom: 8, left: 10,
          fontSize: 11.5, fontWeight: 700, color: "rgba(255,255,255,0.85)",
          letterSpacing: "0.02em",
        }}
      >
        {name}
      </span>
      {/* Pin icon placeholder */}
      <div
        style={{
          position: "absolute", inset: 0,
          display: "flex", alignItems: "center", justifyContent: "center",
          color: "rgba(255,255,255,0.18)", fontSize: 26, userSelect: "none",
        }}
      >
        ◉
      </div>
    </div>
  );
}

// ── Location card ─────────────────────────────────────────────────────────────

interface LocationCardProps {
  readonly loc: Location;
  readonly selected: boolean;
  readonly onSelect: () => void;
  readonly onOpenShots: () => void;
}

function LocationCard({ loc, selected, onSelect, onOpenShots }: LocationCardProps) {
  const rows: [string, string | undefined][] = [
    ["Lighting", loc.lighting],
    ["Weather",  loc.weather],
    ["Props",    loc.props],
    ["Ambience", loc.ambience],
  ];

  return (
    <div
      className="panel bible-card"
      style={{
        outline: selected ? "2px solid var(--ac)" : "none",
        outlineOffset: 2,
        overflow: "hidden",
      }}
      data-testid="location-bible-card"
    >
      {/* Selectable body */}
      <button
        type="button"
        style={{
          display: "block", width: "100%", textAlign: "left",
          background: "none", border: "none", padding: 0, cursor: "pointer",
        }}
        aria-pressed={selected}
        onClick={onSelect}
      >
        <LocationThumb name={loc.name} />

        <div style={{ padding: 13 }}>
          <div className="b" style={{ fontSize: 13.5, marginBottom: 8 }}>{loc.name}</div>

          {rows.map(([k, v]) => v && (
            <div key={k} className="drow">
              <span className="dk" style={{ width: 66 }}>{k}</span>
              <span className="dv" style={{ fontSize: 11 }}>{v}</span>
            </div>
          ))}

          {loc.rules && (
            <div
              className="continuity"
              style={{ marginTop: 11, padding: "8px 10px", background: "var(--bg-3)", borderRadius: 5 }}
            >
              <div className="row" style={{ gap: 5, marginBottom: 3 }}>
                <span style={{ color: "var(--ac)", fontSize: 11 }}>⊗</span>
                <span className="b" style={{ fontSize: 11 }}>Continuity</span>
              </div>
              <div className="dim" style={{ fontSize: 10.5, lineHeight: 1.5 }}>{loc.rules}</div>
            </div>
          )}

          {loc.img_prompt && (
            <div className="panel-2" style={{ padding: 10, marginTop: 10 }}>
              <div className="row" style={{ marginBottom: 5 }}>
                <span className="lab" style={{ margin: 0, fontSize: 10.5 }}>Image prompt</span>
              </div>
              <div className="mono dim" style={{ fontSize: 10.5, lineHeight: 1.5 }}>{loc.img_prompt}</div>
            </div>
          )}
        </div>
      </button>

      {/* Footer — outside selectable button to avoid nested buttons (S6848) */}
      <div className="row" style={{ padding: "0 13px 13px" }}>
        <span className="spacer" />
        <button
          type="button"
          className="btn ghost sm"
          onClick={onOpenShots}
          data-testid="location-bible-safe-action"
        >
          Shots →
        </button>
      </div>
    </div>
  );
}

// ── Inspector panel ───────────────────────────────────────────────────────────

interface InspectorProps {
  readonly loc: Location;
  readonly shots: Shot[];
  readonly scenes: Scene[];
  readonly onClose: () => void;
}

function InspectorPanel({ loc, shots, scenes, onClose }: InspectorProps) {
  const linkedShots  = shots.filter((sh) => sh.location === loc.id);
  const linkedSceneIds = [...new Set(linkedShots.map((sh) => sh.scene_id))];
  const linkedScenes = scenes.filter((sc) => linkedSceneIds.includes(sc.id));

  const rows: [string, string | undefined][] = [
    ["Lighting", loc.lighting],
    ["Weather",  loc.weather],
    ["Props",    loc.props],
    ["Ambience", loc.ambience],
  ];

  return (
    <div
      className="panel"
      style={{ minWidth: 280, flexShrink: 0 }}
      data-testid="location-bible-inspector"
    >
      <div className="ph" style={{ gap: 8 }}>
        <span className="b" style={{ fontSize: 13 }}>{loc.name}</span>
        <span className="spacer" />
        <button type="button" className="btn ghost sm" onClick={onClose} aria-label="Close inspector">
          ✕
        </button>
      </div>

      <div style={{ padding: "10px 13px", display: "flex", flexDirection: "column", gap: 10 }}>
        {/* property rows */}
        <div>
          {rows.map(([k, v]) => v && (
            <div key={k} className="drow" style={{ borderBottom: "none" }}>
              <span className="dk" style={{ width: 66 }}>{k}</span>
              <span className="dv" style={{ fontSize: 11 }}>{v}</span>
            </div>
          ))}
        </div>

        {/* continuity */}
        {loc.rules && (
          <div>
            <div className="lab" style={{ marginBottom: 4 }}>Continuity</div>
            <div className="dim" style={{ fontSize: 11, lineHeight: 1.5 }}>{loc.rules}</div>
          </div>
        )}

        {/* image prompt */}
        {loc.img_prompt && (
          <div>
            <div className="lab" style={{ marginBottom: 4 }}>Image prompt</div>
            <div className="mono dim" style={{ fontSize: 10.5, lineHeight: 1.5 }}>{loc.img_prompt}</div>
          </div>
        )}

        {/* linked scenes */}
        {linkedScenes.length > 0 && (
          <div>
            <div className="lab" style={{ marginBottom: 6 }}>Scenes</div>
            <div className="row" style={{ flexWrap: "wrap", gap: 6 }}>
              {linkedScenes.map((sc) => (
                <SceneTag key={sc.id} id={sc.id} data-testid="location-bible-scene-tag" />
              ))}
            </div>
          </div>
        )}

        {/* linked shots */}
        {linkedShots.length > 0 && (
          <div>
            <div className="lab" style={{ marginBottom: 6 }}>Shots</div>
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              {linkedShots.map((sh) => (
                <div
                  key={sh.id}
                  className="panel-2"
                  style={{ padding: "6px 9px", display: "flex", alignItems: "center", gap: 8 }}
                  data-testid="location-bible-linked-shot"
                >
                  <Thumb code={sh.code} />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div className="row" style={{ gap: 6, marginBottom: 2 }}>
                      <span className="mono b" style={{ fontSize: 11, color: "var(--ac)" }}>{sh.code}</span>
                      <RouteTag route={sh.route} data-testid="location-bible-route-tag" />
                    </div>
                    <div className="dim truncate" style={{ fontSize: 10.5 }}>{sh.action ?? "—"}</div>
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

export function LocationBibleStudio() {
  const { locations, shots, scenes, setActive } = useStore();
  const [query,      setQuery]      = useState("");
  const [fWeather,   setFWeather]   = useState<WeatherOption>("all");
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = query.toLowerCase();
    return locations.filter((loc) => {
      if (!matchesWeather(loc, fWeather)) return false;
      if (q) {
        return (
          (loc.name     ?? "").toLowerCase().includes(q) ||
          (loc.lighting ?? "").toLowerCase().includes(q) ||
          (loc.ambience ?? "").toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [locations, query, fWeather]);

  const selectedLoc = useMemo(
    () => locations.find((l) => l.id === selectedId) ?? null,
    [locations, selectedId],
  );

  return (
    <div className="modwrap" data-testid="location-bible-studio">
      {/* ── header ── */}
      <div className="modhead">
        <div>
          <h1>Location Bible</h1>
          <div className="sub">
            {locations.length} location{locations.length === 1 ? "" : "s"} · lighting, ambience, continuity
          </div>
        </div>
        <div className="spacer" />
        {/* Generate Locations disabled — calls paid AI generation in prototype */}
        <button className="btn" disabled title="Requires Gemini capability gate">
          Generate Locations
        </button>
      </div>

      {/* ── KPI bar ── */}
      <div className="row" style={{ padding: "10px 20px", gap: 16 }} data-testid="location-bible-kpis">
        <MiniKpi lab="Locations" val={locations.length} />
        <MiniKpi lab="Shots"     val={shots.length} />
        <MiniKpi lab="Scenes"    val={scenes.length} />
      </div>

      {/* ── filter bar ── */}
      <div className="row" style={{ padding: "0 20px 12px", gap: 10 }}>
        <label htmlFor="location-bible-search-input" className="sr-only">Search locations</label>
        <input
          id="location-bible-search-input"
          className="field"
          placeholder="Search locations…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          style={{ maxWidth: 240 }}
          data-testid="location-bible-search"
        />
        <div className="seg" data-testid="location-bible-filter">
          {WEATHER_OPTIONS.map((w) => (
            <button
              key={w}
              className={fWeather === w ? "on" : undefined}
              onClick={() => setFWeather(w)}
              aria-pressed={fWeather === w}
            >
              {w}
            </button>
          ))}
        </div>
        <div className="spacer" />
        <button
          className="btn ghost sm"
          onClick={() => setActive("shots")}
          data-testid="location-bible-safe-action"
        >
          Open Shot List
        </button>
      </div>

      {/* ── main content ── */}
      <div className="scroll modpad">
        <div className="row" style={{ gap: 16, alignItems: "flex-start" }}>
          {/* location grid */}
          <div style={{ flex: 1, minWidth: 0 }}>
            <div data-testid="location-bible-grid">
              {filtered.length === 0 ? (
                <div
                  className="panel"
                  style={{ padding: 24, textAlign: "center", color: "var(--tx-3)" }}
                  data-testid="location-bible-empty"
                >
                  No locations match.
                </div>
              ) : (
                <div className="three-col">
                  {filtered.map((loc) => (
                    <LocationCard
                      key={loc.id}
                      loc={loc}
                      selected={selectedId === loc.id}
                      onSelect={() => setSelectedId(selectedId === loc.id ? null : loc.id)}
                      onOpenShots={() => setActive("shots")}
                    />
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* inspector panel — shown when a location is selected */}
          {selectedLoc && (
            <InspectorPanel
              loc={selectedLoc}
              shots={shots}
              scenes={scenes}
              onClose={() => setSelectedId(null)}
            />
          )}
        </div>
      </div>
    </div>
  );
}
