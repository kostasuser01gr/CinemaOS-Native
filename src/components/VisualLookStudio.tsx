// Phase AO: Visual Look Studio — read-only visual development surface derived from shots, scenes,
// characters, locations, assets, renders. All generate/style/export actions disabled.
// Security: no paid generation, no image gen, no auto-commit, no external editor, no gate bypass.
import { useState, useMemo } from "react";
import { useStore, type ModuleKey } from "@store/index";
import type { Shot } from "@lib/db/types";
import { MiniKpi, ProgressBar, RouteTag, SceneTag, StatusPill, Thumb } from "./ui/Primitives";

// ── Section catalogue ─────────────────────────────────────────────────────────

const SECTION_DEFS = [
  { key: "color-grade",         label: "Color Grade",         category: "Look",       description: "Rendered output with grade applied",        navTarget: "render"     },
  { key: "shot-framing",        label: "Shot Framing",        category: "Production", description: "Camera setups and shot routes",              navTarget: "shots"      },
  { key: "scene-palette",       label: "Scene Palette",       category: "Design",     description: "Per-scene visual and lighting palette",      navTarget: "scenes"     },
  { key: "character-design",    label: "Character Design",    category: "Design",     description: "Character visual style and approval state",  navTarget: "characters" },
  { key: "location-atmosphere", label: "Location Atmosphere", category: "Design",     description: "Location visual mood and atmosphere",        navTarget: "locations"  },
  { key: "visual-assets",       label: "Visual Assets",       category: "Assets",     description: "Reference images and video clips in store",  navTarget: "assets"     },
  { key: "export-pack",         label: "Export Pack",         category: "Post",       description: "Export-ready delivery assets",               navTarget: "assets"     },
] as const;

type SectionKey = (typeof SECTION_DEFS)[number]["key"];

interface SectionData {
  readonly key: SectionKey;
  readonly label: string;
  readonly category: string;
  readonly description: string;
  readonly navTarget: ModuleKey;
  readonly status: string;
  readonly count: number;
  readonly approvedCount: number;
  readonly pct: number;
  readonly detail: string;
}

type FilterOpt = "all" | "ready" | "pending";
const FILTER_OPTS: readonly FilterOpt[] = ["all", "ready", "pending"];

function sectionStatus(count: number, done: number): string {
  if (count === 0) return "pending";
  if (done === count) return "approved";
  return "queued";
}

function pctOf(done: number, total: number): number {
  return total > 0 ? Math.round((done / total) * 100) : 0;
}

function itemLabel(n: number, singular: string, zero: string): string {
  if (n === 0) return zero;
  return n === 1 ? `1 ${singular}` : `${n} ${singular}s`;
}

// ── VisualCard ────────────────────────────────────────────────────────────────

interface CardProps {
  readonly section: SectionData;
  readonly selected: boolean;
  readonly previewShot: Shot | null;
  readonly previewSceneId: string | null;
  readonly onSelect: (key: SectionKey) => void;
  readonly onOpen: (target: ModuleKey) => void;
}

function VisualCard({ section, selected, previewShot, previewSceneId, onSelect, onOpen }: CardProps) {
  return (
    <div className="panel" data-testid="visual-look-card">
      <button
        type="button"
        aria-pressed={selected}
        className={`lib-card-body${selected ? " sel" : ""}`}
        onClick={() => onSelect(section.key)}
      >
        <div className="row">
          <span className="b">{section.label}</span>
          <span className="tcode">{section.category}</span>
        </div>
        <div className="row mt2">
          <StatusPill status={section.status} data-testid="visual-look-status-pill" />
          <span className="dim">{section.detail}</span>
        </div>
        <ProgressBar value={section.pct} data-testid="visual-look-progress" />
        {section.key === "shot-framing" && previewShot !== null && (
          <div className="row mt4">
            <Thumb code={previewShot.code} data-testid="visual-look-thumb" />
            <RouteTag route={previewShot.route} data-testid="visual-look-route-tag" />
          </div>
        )}
        {section.key === "scene-palette" && previewSceneId !== null && (
          <SceneTag id={previewSceneId} data-testid="visual-look-scene-tag" />
        )}
      </button>
      <div className="row mt4 justify-end">
        <button
          type="button"
          className="action"
          data-testid="visual-look-safe-action"
          onClick={() => onOpen(section.navTarget)}
        >
          Open →
        </button>
      </div>
    </div>
  );
}

// ── VisualInspectorPanel ──────────────────────────────────────────────────────

interface InspectorProps {
  readonly section: SectionData | null;
  readonly shots: readonly Shot[];
  readonly onOpen: (target: ModuleKey) => void;
}

function VisualInspectorPanel({ section, shots, onOpen }: InspectorProps) {
  if (section === null) {
    return (
      <div className="panel inspector" data-testid="visual-look-inspector">
        <div className="dim">Select a card to inspect</div>
      </div>
    );
  }

  const previewShots = section.key === "shot-framing" ? shots.slice(0, 4) : [];

  return (
    <div className="panel inspector" data-testid="visual-look-inspector">
      <div className="b">{section.label}</div>
      <div className="dim">{section.description}</div>
      <div className="row mt4">
        <StatusPill status={section.status} />
        <span className="dim">{section.detail}</span>
      </div>
      <ProgressBar value={section.pct} />

      {previewShots.map((sh) => (
        <div key={sh.id} className="row mt4">
          <Thumb code={sh.code} />
          <RouteTag route={sh.route} />
          <StatusPill status={sh.status} />
          <SceneTag id={sh.scene_id} />
        </div>
      ))}

      <div className="mt4">
        <button
          type="button"
          className="action"
          data-testid="visual-look-safe-action"
          onClick={() => onOpen(section.navTarget)}
        >
          Open {section.label} →
        </button>
      </div>
    </div>
  );
}

// ── VisualLookStudio ──────────────────────────────────────────────────────────

export function VisualLookStudio() {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<FilterOpt>("all");
  const [selectedKey, setSelectedKey] = useState<SectionKey | null>(null);

  const setActive = useStore((s) => s.setActive);
  const shots    = useStore((s) => s.shots);
  const scenes   = useStore((s) => s.scenes);
  const characters = useStore((s) => s.characters);
  const locations  = useStore((s) => s.locations);
  const assets   = useStore((s) => s.assets);
  const renders  = useStore((s) => s.renders);

  const firstShot    = shots[0] ?? null;
  const firstSceneId = scenes[0]?.id ?? null;

  const sections = useMemo<SectionData[]>(() => {
    const doneRenders   = renders.filter((r) => r.status === "done");
    const approvedShots = shots.filter((sh) => sh.status === "approved");
    const approvedScenes = scenes.filter((sc) => sc.status === "approved");
    const approvedChars  = characters.filter((c) => c.approved === 1);
    // Location has no approval field — all ingested locations are considered complete
    const approvedLocs   = locations;
    const visualAssets   = assets.filter((a) => a.type === "image" || a.type === "video");
    const exportAssets   = assets.filter((a) => a.type === "export");
    const approvedVisual = visualAssets.filter((a) => a.status === "approved").length;
    const approvedExport = exportAssets.filter((a) => a.status === "approved").length;

    return [
      {
        key: "color-grade",
        label: "Color Grade",
        category: "Look",
        description: "Rendered output with grade applied",
        navTarget: "render",
        status: sectionStatus(renders.length, doneRenders.length),
        count: renders.length,
        approvedCount: doneRenders.length,
        pct: pctOf(doneRenders.length, renders.length),
        detail: itemLabel(doneRenders.length, "render graded", "No graded renders"),
      },
      {
        key: "shot-framing",
        label: "Shot Framing",
        category: "Production",
        description: "Camera setups and shot routes",
        navTarget: "shots",
        status: sectionStatus(shots.length, approvedShots.length),
        count: shots.length,
        approvedCount: approvedShots.length,
        pct: pctOf(approvedShots.length, shots.length),
        detail: itemLabel(shots.length, "shot", "No shots"),
      },
      {
        key: "scene-palette",
        label: "Scene Palette",
        category: "Design",
        description: "Per-scene visual and lighting palette",
        navTarget: "scenes",
        status: sectionStatus(scenes.length, approvedScenes.length),
        count: scenes.length,
        approvedCount: approvedScenes.length,
        pct: pctOf(approvedScenes.length, scenes.length),
        detail: itemLabel(scenes.length, "scene", "No scenes"),
      },
      {
        key: "character-design",
        label: "Character Design",
        category: "Design",
        description: "Character visual style and approval state",
        navTarget: "characters",
        status: sectionStatus(characters.length, approvedChars.length),
        count: characters.length,
        approvedCount: approvedChars.length,
        pct: pctOf(approvedChars.length, characters.length),
        detail: itemLabel(characters.length, "character", "No characters"),
      },
      {
        key: "location-atmosphere",
        label: "Location Atmosphere",
        category: "Design",
        description: "Location visual mood and atmosphere",
        navTarget: "locations",
        status: sectionStatus(locations.length, approvedLocs.length),
        count: locations.length,
        approvedCount: approvedLocs.length,
        pct: pctOf(approvedLocs.length, locations.length),
        detail: itemLabel(locations.length, "location", "No locations"),
      },
      {
        key: "visual-assets",
        label: "Visual Assets",
        category: "Assets",
        description: "Reference images and video clips in store",
        navTarget: "assets",
        status: sectionStatus(visualAssets.length, approvedVisual),
        count: visualAssets.length,
        approvedCount: approvedVisual,
        pct: pctOf(approvedVisual, visualAssets.length),
        detail: itemLabel(visualAssets.length, "visual asset", "No visual assets"),
      },
      {
        key: "export-pack",
        label: "Export Pack",
        category: "Post",
        description: "Export-ready delivery assets",
        navTarget: "assets",
        status: sectionStatus(exportAssets.length, approvedExport),
        count: exportAssets.length,
        approvedCount: approvedExport,
        pct: pctOf(approvedExport, exportAssets.length),
        detail: itemLabel(exportAssets.length, "export asset", "No export assets"),
      },
    ];
  }, [shots, scenes, characters, locations, assets, renders]);

  const selectedSection    = sections.find((s) => s.key === selectedKey) ?? null;
  const totalApprovedShots = shots.filter((sh) => sh.status === "approved").length;
  const totalDoneRenders   = renders.filter((r) => r.status === "done").length;
  const totalVisualAssets  = assets.filter((a) => a.type === "image" || a.type === "video").length;

  const q = query.toLowerCase();
  const filtered = sections.filter((s) => {
    const matchQuery =
      q === "" ||
      s.label.toLowerCase().includes(q) ||
      s.description.toLowerCase().includes(q) ||
      s.category.toLowerCase().includes(q);
    const matchFilter =
      filter === "all" ||
      (filter === "ready"   && s.status === "approved") ||
      (filter === "pending" && s.status === "pending");
    return matchQuery && matchFilter;
  });

  const isEmpty = filtered.length === 0;

  function handleOpen(target: ModuleKey) { setActive(target); }
  function handleSelect(key: SectionKey) {
    setSelectedKey((prev) => (prev === key ? null : key));
  }

  return (
    <div className="module-root" data-testid="visual-look-studio">
      <div className="module-header">
        <span className="module-title">Visual Look</span>
        <div className="row gap4">
          <button type="button" disabled className="action">Generate Stills</button>
          <button type="button" disabled className="action">Apply Grade</button>
          <button type="button" disabled className="action">Generate Style</button>
          <button type="button" disabled className="action">Sync Look</button>
          <button type="button" disabled className="action">Export Pack</button>
          <button type="button" disabled className="action">Publish</button>
        </div>
      </div>

      <div className="kpi-row" data-testid="visual-look-kpis">
        <MiniKpi lab="Shots"         val={String(shots.length)}        good={shots.length > 0} />
        <MiniKpi lab="Approved"      val={String(totalApprovedShots)}  good={totalApprovedShots > 0} />
        <MiniKpi lab="Graded"        val={String(totalDoneRenders)}    good={totalDoneRenders > 0} />
        <MiniKpi lab="Visual Assets" val={String(totalVisualAssets)}   warn={totalVisualAssets === 0} />
      </div>

      <div className="controls-row">
        <label htmlFor="vl-search" className="sr-only">Search visual sections</label>
        <input
          id="vl-search"
          type="search"
          placeholder="Search visual…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          data-testid="visual-look-search"
          className="search-input"
        />
        <div className="seg" data-testid="visual-look-filter">
          {FILTER_OPTS.map((opt) => (
            <button
              key={opt}
              type="button"
              aria-pressed={filter === opt}
              className={`seg-btn${filter === opt ? " active" : ""}`}
              onClick={() => setFilter(opt)}
            >
              {opt.charAt(0).toUpperCase() + opt.slice(1)}
            </button>
          ))}
        </div>
      </div>

      <div className="two-col">
        <div className="panel" data-testid="visual-look-grid">
          {isEmpty && (
            <div className="empty-state" data-testid="visual-look-empty">
              No visual sections match your filter.
            </div>
          )}
          {filtered.length > 0 && (
            <div className="card-grid">
              {filtered.map((section) => (
                <VisualCard
                  key={section.key}
                  section={section}
                  selected={selectedKey === section.key}
                  previewShot={section.key === "shot-framing" ? firstShot : null}
                  previewSceneId={section.key === "scene-palette" ? firstSceneId : null}
                  onSelect={handleSelect}
                  onOpen={handleOpen}
                />
              ))}
            </div>
          )}
        </div>
        <VisualInspectorPanel
          section={selectedSection}
          shots={shots}
          onOpen={handleOpen}
        />
      </div>
    </div>
  );
}
