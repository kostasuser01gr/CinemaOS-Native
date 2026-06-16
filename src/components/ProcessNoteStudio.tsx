// Phase AP: Process Note Studio — read-only production progress tracker derived from shots, scenes,
// renders, captions, timeline, assets. All write/sync/export actions disabled.
// Security: no paid generation, no auto-commit, no external editor, no gate bypass.
import { useState, useMemo } from "react";
import { useStore, type ModuleKey } from "@store/index";
import type { Shot } from "@lib/db/types";
import { MiniKpi, ProgressBar, RouteTag, SceneTag, StatusPill, Thumb } from "./ui/Primitives";

// ── Section catalogue ─────────────────────────────────────────────────────────

const SECTION_DEFS = [
  { key: "script-log",      label: "Script Log",      category: "Pre-Prod",   description: "Shot dialogue coverage and script notes",          navTarget: "shots"    },
  { key: "scene-status",    label: "Scene Status",    category: "Pre-Prod",   description: "Scene-level production state",                     navTarget: "scenes"   },
  { key: "generation-log",  label: "Generation Log",  category: "Production", description: "Render and generation attempts on record",         navTarget: "render"   },
  { key: "review-log",      label: "Review Log",      category: "Production", description: "Shots that have entered the review pipeline",      navTarget: "review"   },
  { key: "caption-log",     label: "Caption Log",     category: "Post",       description: "Timed caption entries added to the edit",          navTarget: "captions" },
  { key: "timeline-log",    label: "Timeline Log",    category: "Post",       description: "Audio and video items assembled on the timeline",  navTarget: "timeline" },
  { key: "asset-log",       label: "Asset Log",       category: "Archive",    description: "All assets ingested or generated for the project", navTarget: "assets"   },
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

type FilterOpt = "all" | "active" | "done";
const FILTER_OPTS: readonly FilterOpt[] = ["all", "active", "done"];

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

// ── ProcessCard ───────────────────────────────────────────────────────────────

interface CardProps {
  readonly section: SectionData;
  readonly selected: boolean;
  readonly previewShot: Shot | null;
  readonly previewSceneId: string | null;
  readonly onSelect: (key: SectionKey) => void;
  readonly onOpen: (target: ModuleKey) => void;
}

function ProcessCard({ section, selected, previewShot, previewSceneId, onSelect, onOpen }: CardProps) {
  return (
    <div className="panel" data-testid="process-note-card">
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
          <StatusPill status={section.status} data-testid="process-note-status-pill" />
          <span className="dim">{section.detail}</span>
        </div>
        <ProgressBar value={section.pct} data-testid="process-note-progress" />
        {section.key === "script-log" && previewShot !== null && (
          <div className="row mt4">
            <Thumb code={previewShot.code} data-testid="process-note-thumb" />
            <RouteTag route={previewShot.route} data-testid="process-note-route-tag" />
          </div>
        )}
        {section.key === "scene-status" && previewSceneId !== null && (
          <SceneTag id={previewSceneId} data-testid="process-note-scene-tag" />
        )}
      </button>
      <div className="row mt4 justify-end">
        <button
          type="button"
          className="action"
          data-testid="process-note-safe-action"
          onClick={() => onOpen(section.navTarget)}
        >
          Open →
        </button>
      </div>
    </div>
  );
}

// ── ProcessInspectorPanel ─────────────────────────────────────────────────────

interface InspectorProps {
  readonly section: SectionData | null;
  readonly shots: readonly Shot[];
  readonly onOpen: (target: ModuleKey) => void;
}

function ProcessInspectorPanel({ section, shots, onOpen }: InspectorProps) {
  if (section === null) {
    return (
      <div className="panel inspector" data-testid="process-note-inspector">
        <div className="dim">Select a card to inspect</div>
      </div>
    );
  }

  const reviewShots  = section.key === "review-log" ? shots.filter((sh) => sh.clip_id != null).slice(0, 4) : [];
  const scriptShots  = section.key === "script-log"  ? shots.filter((sh) => sh.dialogue != null).slice(0, 4) : [];
  const previewShots = reviewShots.length > 0 ? reviewShots : scriptShots;

  return (
    <div className="panel inspector" data-testid="process-note-inspector">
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
          data-testid="process-note-safe-action"
          onClick={() => onOpen(section.navTarget)}
        >
          Open {section.label} →
        </button>
      </div>
    </div>
  );
}

// ── ProcessNoteStudio ─────────────────────────────────────────────────────────

export function ProcessNoteStudio() {
  const [query, setQuery]       = useState("");
  const [filter, setFilter]     = useState<FilterOpt>("all");
  const [selectedKey, setSelectedKey] = useState<SectionKey | null>(null);

  const setActive  = useStore((s) => s.setActive);
  const shots      = useStore((s) => s.shots);
  const scenes     = useStore((s) => s.scenes);
  const captions   = useStore((s) => s.captions);
  const timeline   = useStore((s) => s.timeline);
  const assets     = useStore((s) => s.assets);
  const renders    = useStore((s) => s.renders);

  const scriptShots  = useMemo(() => shots.filter((sh) => sh.dialogue != null), [shots]);
  const reviewShots  = useMemo(() => shots.filter((sh) => sh.clip_id != null), [shots]);

  const firstScriptShot = scriptShots[0] ?? null;
  const firstSceneId    = scenes[0]?.id ?? null;

  const sections = useMemo<SectionData[]>(() => {
    const approvedScenes  = scenes.filter((sc) => sc.status === "approved");
    const doneRenders     = renders.filter((r) => r.status === "done");
    const approvedAssets  = assets.filter((a) => a.status === "approved");

    return [
      {
        key: "script-log",
        label: "Script Log",
        category: "Pre-Prod",
        description: "Shot dialogue coverage and script notes",
        navTarget: "shots",
        status: sectionStatus(shots.length, scriptShots.length),
        count: shots.length,
        approvedCount: scriptShots.length,
        pct: pctOf(scriptShots.length, shots.length),
        detail: itemLabel(scriptShots.length, "scripted shot", "No scripted shots"),
      },
      {
        key: "scene-status",
        label: "Scene Status",
        category: "Pre-Prod",
        description: "Scene-level production state",
        navTarget: "scenes",
        status: sectionStatus(scenes.length, approvedScenes.length),
        count: scenes.length,
        approvedCount: approvedScenes.length,
        pct: pctOf(approvedScenes.length, scenes.length),
        detail: itemLabel(scenes.length, "scene", "No scenes"),
      },
      {
        key: "generation-log",
        label: "Generation Log",
        category: "Production",
        description: "Render and generation attempts on record",
        navTarget: "render",
        status: sectionStatus(renders.length, doneRenders.length),
        count: renders.length,
        approvedCount: doneRenders.length,
        pct: pctOf(doneRenders.length, renders.length),
        detail: itemLabel(renders.length, "render logged", "No renders logged"),
      },
      {
        key: "review-log",
        label: "Review Log",
        category: "Production",
        description: "Shots that have entered the review pipeline",
        navTarget: "review",
        status: sectionStatus(shots.length, reviewShots.length),
        count: shots.length,
        approvedCount: reviewShots.length,
        pct: pctOf(reviewShots.length, shots.length),
        detail: itemLabel(reviewShots.length, "shot reviewed", "No shots reviewed"),
      },
      {
        key: "caption-log",
        label: "Caption Log",
        category: "Post",
        description: "Timed caption entries added to the edit",
        navTarget: "captions",
        status: sectionStatus(captions.length, captions.length),
        count: captions.length,
        approvedCount: captions.length,
        pct: pctOf(captions.length, captions.length),
        detail: itemLabel(captions.length, "caption logged", "No captions"),
      },
      {
        key: "timeline-log",
        label: "Timeline Log",
        category: "Post",
        description: "Audio and video items assembled on the timeline",
        navTarget: "timeline",
        status: sectionStatus(timeline.length, timeline.length),
        count: timeline.length,
        approvedCount: timeline.length,
        pct: pctOf(timeline.length, timeline.length),
        detail: itemLabel(timeline.length, "timeline item", "No timeline items"),
      },
      {
        key: "asset-log",
        label: "Asset Log",
        category: "Archive",
        description: "All assets ingested or generated for the project",
        navTarget: "assets",
        status: sectionStatus(assets.length, approvedAssets.length),
        count: assets.length,
        approvedCount: approvedAssets.length,
        pct: pctOf(approvedAssets.length, assets.length),
        detail: itemLabel(assets.length, "asset logged", "No assets"),
      },
    ];
  }, [shots, scenes, captions, timeline, assets, renders, scriptShots, reviewShots]);

  const selectedSection = sections.find((s) => s.key === selectedKey) ?? null;
  const totalScripted   = scriptShots.length;
  const totalReviewed   = reviewShots.length;
  const totalDone       = renders.filter((r) => r.status === "done").length;

  const q = query.toLowerCase();
  const filtered = sections.filter((s) => {
    const matchQuery =
      q === "" ||
      s.label.toLowerCase().includes(q) ||
      s.description.toLowerCase().includes(q) ||
      s.category.toLowerCase().includes(q);
    const matchFilter =
      filter === "all" ||
      (filter === "done"   && s.status === "approved") ||
      (filter === "active" && s.status === "queued");
    return matchQuery && matchFilter;
  });

  const isEmpty = filtered.length === 0;

  function handleOpen(target: ModuleKey) { setActive(target); }
  function handleSelect(key: SectionKey) {
    setSelectedKey((prev) => (prev === key ? null : key));
  }

  return (
    <div className="module-root" data-testid="process-note-studio">
      <div className="module-header">
        <span className="module-title">Process Notes</span>
        <div className="row gap4">
          <button type="button" disabled className="action">Add Note</button>
          <button type="button" disabled className="action">Export Log</button>
          <button type="button" disabled className="action">Sync Notes</button>
          <button type="button" disabled className="action">Clear Log</button>
          <button type="button" disabled className="action">Publish</button>
        </div>
      </div>

      <div className="kpi-row" data-testid="process-note-kpis">
        <MiniKpi lab="Scripted"  val={String(totalScripted)} good={totalScripted > 0} />
        <MiniKpi lab="Reviewed"  val={String(totalReviewed)} good={totalReviewed > 0} />
        <MiniKpi lab="Done"      val={String(totalDone)}     good={totalDone > 0} />
        <MiniKpi lab="Assets"    val={String(assets.length)} warn={assets.length === 0} />
      </div>

      <div className="controls-row">
        <label htmlFor="pn-search" className="sr-only">Search process notes</label>
        <input
          id="pn-search"
          type="search"
          placeholder="Search notes…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          data-testid="process-note-search"
          className="search-input"
        />
        <div className="seg" data-testid="process-note-filter">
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
        <div className="panel" data-testid="process-note-grid">
          {isEmpty && (
            <div className="empty-state" data-testid="process-note-empty">
              No process notes match your filter.
            </div>
          )}
          {filtered.length > 0 && (
            <div className="card-grid">
              {filtered.map((section) => (
                <ProcessCard
                  key={section.key}
                  section={section}
                  selected={selectedKey === section.key}
                  previewShot={section.key === "script-log" ? firstScriptShot : null}
                  previewSceneId={section.key === "scene-status" ? firstSceneId : null}
                  onSelect={handleSelect}
                  onOpen={handleOpen}
                />
              ))}
            </div>
          )}
        </div>
        <ProcessInspectorPanel
          section={selectedSection}
          shots={shots}
          onOpen={handleOpen}
        />
      </div>
    </div>
  );
}
