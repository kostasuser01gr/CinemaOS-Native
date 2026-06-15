// Phase AL: Project Library Studio — read-only summary of all loaded project store slices.
// Artifact/module cards navigate safely via setActive(). All write/generate actions disabled.
// Security: no paid generation, no auto-commit, no queue execution, no external editor, no gate bypass.
import { useState, useMemo } from "react";
import { useStore, type ModuleKey } from "@store/index";
import type { Character, Location, Scene, Shot } from "@lib/db/types";
import { MiniKpi, ProgressBar, RouteTag, SceneTag, StatusPill, Thumb } from "./ui/Primitives";

// ── Section catalogue ─────────────────────────────────────────────────────────

const SECTION_DEFS = [
  { key: "script",      label: "Script Studio",     category: "Develop",    description: "Scene plan with beats and dialogue" },
  { key: "scenes",      label: "Scene Planner",     category: "Develop",    description: "Visual breakdown by scene and beat" },
  { key: "shots",       label: "Shot List",          category: "Production", description: "Per-shot framing, camera, action" },
  { key: "characters",  label: "Character Bible",   category: "Develop",    description: "Character profiles and continuity rules" },
  { key: "locations",   label: "Location Bible",    category: "Develop",    description: "Lighting, props, ambience, continuity" },
  { key: "prompts",     label: "Prompt Studio",     category: "Production", description: "Template library and per-shot prompts" },
  { key: "queue",       label: "Generation Queue",  category: "Production", description: "Clips pending AI generation" },
  { key: "assets",      label: "Asset Manager",     category: "Post",       description: "Clips, audio, images managed here" },
  { key: "review",      label: "Clip Review Board", category: "Post",       description: "Review and approve generated clips" },
  { key: "timeline",    label: "Timeline",           category: "Post",       description: "Assembled timeline and mixing" },
  { key: "captions",    label: "Captions",           category: "Post",       description: "Burned-in subtitle entries" },
  { key: "render",      label: "Render Engine",      category: "Post",       description: "Export jobs and render status" },
] as const;

type SectionKey = (typeof SECTION_DEFS)[number]["key"];

interface SectionData {
  readonly key: SectionKey;
  readonly label: string;
  readonly category: string;
  readonly description: string;
  readonly count: number;
  readonly approvedCount: number;
  readonly status: string;
  readonly pct: number;
}

function deriveStatus(count: number, done: number): string {
  if (count === 0) return "pending";
  if (done === count) return "approved";
  return "queued";
}

type FilterOpt = "all" | "active" | "ready";
const FILTER_OPTS: readonly FilterOpt[] = ["all", "active", "ready"];

// ── LibraryCard ───────────────────────────────────────────────────────────────

interface CardProps {
  readonly section: SectionData;
  readonly selected: boolean;
  readonly firstShotCode: string | null;
  readonly firstShotRoute: string | null;
  readonly firstSceneId: string | null;
  readonly onSelect: (key: SectionKey) => void;
  readonly onOpen: (key: SectionKey) => void;
}

function LibraryCard({ section, selected, firstShotCode, firstShotRoute, firstSceneId, onSelect, onOpen }: CardProps) {
  return (
    <div className="panel" data-testid="project-library-card">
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
          <StatusPill status={section.status} data-testid="project-library-status-pill" />
          <span className="dim">{section.approvedCount}/{section.count}</span>
        </div>
        <ProgressBar value={section.pct} data-testid="project-library-progress" />
        {section.key === "shots" && firstShotCode !== null && (
          <div className="row mt4">
            <Thumb code={firstShotCode} data-testid="project-library-thumb" />
            <RouteTag route={firstShotRoute ?? "veo"} data-testid="project-library-route-tag" />
          </div>
        )}
        {section.key === "scenes" && firstSceneId !== null && (
          <SceneTag id={firstSceneId} data-testid="project-library-scene-tag" />
        )}
      </button>
      <div className="row mt4 justify-end">
        <button
          type="button"
          className="action"
          data-testid="project-library-safe-action"
          onClick={() => onOpen(section.key)}
        >
          Open →
        </button>
      </div>
    </div>
  );
}

// ── InspectorPanel ────────────────────────────────────────────────────────────

interface InspectorProps {
  readonly section: SectionData | null;
  readonly shots: readonly Shot[];
  readonly scenes: readonly Scene[];
  readonly characters: readonly Character[];
  readonly locations: readonly Location[];
  readonly onOpen: (key: SectionKey) => void;
}

function InspectorPanel({ section, shots, scenes, characters, locations, onOpen }: InspectorProps) {
  if (section === null) {
    return (
      <div className="panel inspector" data-testid="project-library-inspector">
        <div className="dim">Select a section to inspect</div>
      </div>
    );
  }

  const isShots = section.key === "shots" || section.key === "review" || section.key === "queue";
  const isScenes = section.key === "scenes" || section.key === "script";

  const shotPreviews = isShots ? shots.slice(0, 3) : [];
  const scenePreviews = isScenes ? scenes.slice(0, 4) : [];
  const charPreviews = section.key === "characters" ? characters.slice(0, 5) : [];
  const locPreviews = section.key === "locations" ? locations.slice(0, 4) : [];

  return (
    <div className="panel inspector" data-testid="project-library-inspector">
      <div className="b">{section.label}</div>
      <div className="dim">{section.description}</div>
      <div className="row mt4">
        <StatusPill status={section.status} />
        <span className="dim">{section.approvedCount}/{section.count}</span>
      </div>
      <ProgressBar value={section.pct} />
      {shotPreviews.map((sh) => (
        <div key={sh.id} className="row mt4">
          <Thumb code={sh.code} />
          <RouteTag route={sh.route} />
          <StatusPill status={sh.status} />
          <span className="tcode">{sh.code}</span>
        </div>
      ))}
      {scenePreviews.map((sc) => (
        <SceneTag key={sc.id} id={sc.id} />
      ))}
      {charPreviews.map((ch) => (
        <div key={ch.id} className="dim">{ch.name}</div>
      ))}
      {locPreviews.map((lo) => (
        <div key={lo.id} className="dim">{lo.name}</div>
      ))}
      <div className="mt4">
        <button
          type="button"
          className="action"
          data-testid="project-library-safe-action"
          onClick={() => onOpen(section.key)}
        >
          Open {section.label} →
        </button>
      </div>
    </div>
  );
}

// ── ProjectLibraryStudio ──────────────────────────────────────────────────────

export function ProjectLibraryStudio() {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<FilterOpt>("all");
  const [selectedKey, setSelectedKey] = useState<SectionKey | null>(null);

  const setActive = useStore((s) => s.setActive);
  const project = useStore((s) => s.project);
  const scenes = useStore((s) => s.scenes);
  const shots = useStore((s) => s.shots);
  const characters = useStore((s) => s.characters);
  const locations = useStore((s) => s.locations);
  const assets = useStore((s) => s.assets);
  const renders = useStore((s) => s.renders);
  const timeline = useStore((s) => s.timeline);
  const captions = useStore((s) => s.captions);

  const sections = useMemo<SectionData[]>(() => {
    const readyScenes = scenes.filter((sc) => sc.status === "ready").length;
    const approvedShots = shots.filter((sh) => sh.clip_id != null).length;
    const approvedChars = characters.filter((ch) => ch.approved === 1).length;
    const approvedAssets = assets.filter((a) => a.status === "approved").length;
    const doneRenders = renders.filter((r) => r.status === "done").length;
    const queuedShots = shots.filter((sh) => sh.status === "queued").length;

    const rows: [SectionKey, number, number][] = [
      ["script",     scenes.length,     readyScenes],
      ["scenes",     scenes.length,     readyScenes],
      ["shots",      shots.length,      approvedShots],
      ["characters", characters.length, approvedChars],
      ["locations",  locations.length,  locations.length],
      ["prompts",    10,                10],
      ["queue",      queuedShots,       0],
      ["assets",     assets.length,     approvedAssets],
      ["review",     approvedShots,     approvedShots],
      ["timeline",   timeline.length,   timeline.length],
      ["captions",   captions.length,   captions.length],
      ["render",     renders.length,    doneRenders],
    ];

    return rows.map(([key, count, done]) => {
      const def = SECTION_DEFS.find((d) => d.key === key)!;
      const status = deriveStatus(count, done);
      const pct = count > 0 ? Math.round((done / count) * 100) : 0;
      return { key, label: def.label, category: def.category, description: def.description, count, approvedCount: done, status, pct };
    });
  }, [scenes, shots, characters, locations, assets, renders, timeline, captions]);

  const firstShot = shots[0] ?? null;
  const firstScene = scenes[0] ?? null;
  const selectedSection = sections.find((s) => s.key === selectedKey) ?? null;
  const totalApproved = shots.filter((sh) => sh.clip_id != null).length;

  const q = query.toLowerCase();
  const filtered = sections.filter((s) => {
    const matchQuery =
      q === "" ||
      s.label.toLowerCase().includes(q) ||
      s.description.toLowerCase().includes(q) ||
      s.category.toLowerCase().includes(q);
    const matchFilter =
      filter === "all" ||
      (filter === "active" && s.status === "queued") ||
      (filter === "ready" && s.status === "approved");
    return matchQuery && matchFilter;
  });

  const isEmpty = filtered.length === 0;

  function handleOpen(key: SectionKey) {
    setActive(key as ModuleKey);
  }

  function handleSelect(key: SectionKey) {
    setSelectedKey((prev) => (prev === key ? null : key));
  }

  return (
    <div className="module-root" data-testid="project-library-studio">
      <div className="module-header">
        <span className="module-title">Project Library</span>
        {project !== null && <span className="dim">{project.title}</span>}
        <div className="row gap4">
          <button type="button" disabled className="action">New Project</button>
          <button type="button" disabled className="action">Duplicate</button>
          <button type="button" disabled className="action">Archive</button>
          <button type="button" disabled className="action">Export</button>
          <button type="button" disabled className="action">Sync</button>
          <button type="button" disabled className="action">Import</button>
          <button type="button" disabled className="action">Publish</button>
          <button type="button" disabled className="action">Generate Pack</button>
        </div>
      </div>

      <div className="kpi-row" data-testid="project-library-kpis">
        <MiniKpi lab="Shots" val={String(shots.length)} />
        <MiniKpi lab="Approved" val={String(totalApproved)} good={totalApproved > 0} />
        <MiniKpi lab="Scenes" val={String(scenes.length)} />
        <MiniKpi lab="Characters" val={String(characters.length)} />
      </div>

      <div className="controls-row">
        <label htmlFor="lib-search" className="sr-only">Search sections</label>
        <input
          id="lib-search"
          type="search"
          placeholder="Search sections…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          data-testid="project-library-search"
          className="search-input"
        />
        <div className="seg" data-testid="project-library-filter">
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
        <div className="panel" data-testid="project-library-grid">
          {isEmpty && (
            <div className="empty-state" data-testid="project-library-empty">
              No sections match your filter.
            </div>
          )}
          {filtered.length > 0 && (
            <div className="card-grid">
              {filtered.map((section) => (
                <LibraryCard
                  key={section.key}
                  section={section}
                  selected={selectedKey === section.key}
                  firstShotCode={section.key === "shots" && firstShot !== null ? firstShot.code : null}
                  firstShotRoute={section.key === "shots" && firstShot !== null ? firstShot.route : null}
                  firstSceneId={section.key === "scenes" && firstScene !== null ? firstScene.id : null}
                  onSelect={handleSelect}
                  onOpen={handleOpen}
                />
              ))}
            </div>
          )}
        </div>
        <InspectorPanel
          section={selectedSection}
          shots={shots}
          scenes={scenes}
          characters={characters}
          locations={locations}
          onOpen={handleOpen}
        />
      </div>
    </div>
  );
}
