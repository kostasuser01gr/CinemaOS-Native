// Phase AQ: Submission Pack Studio — read-only final delivery packaging surface derived from shots,
// renders, captions, assets, timeline. All pack/upload/submit actions disabled.
// Security: no paid generation, no upload, no auto-commit, no external editor, no gate bypass.
import { useState, useMemo } from "react";
import { useStore, type ModuleKey } from "@store/index";
import type { Shot } from "@lib/db/types";
import { MiniKpi, ProgressBar, RouteTag, SceneTag, StatusPill, Thumb } from "./ui/Primitives";

// ── Section catalogue ─────────────────────────────────────────────────────────

const SECTION_DEFS = [
  { key: "script-bundle",  label: "Script Bundle",  category: "Package",  description: "Approved shots with dialogue ready for pack",   navTarget: "shots"    },
  { key: "visual-bundle",  label: "Visual Bundle",  category: "Package",  description: "Done renders ready for delivery",               navTarget: "render"   },
  { key: "audio-bundle",   label: "Audio Bundle",   category: "Package",  description: "Audio assets prepared for submission",          navTarget: "audio"    },
  { key: "caption-bundle", label: "Caption Bundle", category: "Package",  description: "Timed caption entries for the final cut",       navTarget: "captions" },
  { key: "export-assets",  label: "Export Assets",  category: "Delivery", description: "Export-type assets staged for upload",          navTarget: "assets"   },
  { key: "timeline-cut",   label: "Timeline Cut",   category: "Delivery", description: "Assembled timeline items for the final cut",    navTarget: "timeline" },
  { key: "pack-manifest",  label: "Pack Manifest",  category: "Summary",  description: "Combined approved-item count across all tracks", navTarget: "review"   },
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

// ── SubmissionCard ────────────────────────────────────────────────────────────

interface CardProps {
  readonly section: SectionData;
  readonly selected: boolean;
  readonly previewShot: Shot | null;
  readonly previewSceneId: string | null;
  readonly onSelect: (key: SectionKey) => void;
  readonly onOpen: (target: ModuleKey) => void;
}

function SubmissionCard({ section, selected, previewShot, previewSceneId, onSelect, onOpen }: CardProps) {
  return (
    <div className="panel" data-testid="submission-pack-card">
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
          <StatusPill status={section.status} data-testid="submission-pack-status-pill" />
          <span className="dim">{section.detail}</span>
        </div>
        <ProgressBar value={section.pct} data-testid="submission-pack-progress" />
        {section.key === "script-bundle" && previewShot !== null && (
          <div className="row mt4">
            <Thumb code={previewShot.code} data-testid="submission-pack-thumb" />
            <RouteTag route={previewShot.route} data-testid="submission-pack-route-tag" />
          </div>
        )}
        {section.key === "visual-bundle" && previewSceneId !== null && (
          <SceneTag id={previewSceneId} data-testid="submission-pack-scene-tag" />
        )}
      </button>
      <div className="row mt4 justify-end">
        <button
          type="button"
          className="action"
          data-testid="submission-pack-safe-action"
          onClick={() => onOpen(section.navTarget)}
        >
          Open →
        </button>
      </div>
    </div>
  );
}

// ── SubmissionInspectorPanel ──────────────────────────────────────────────────

interface InspectorProps {
  readonly section: SectionData | null;
  readonly shots: readonly Shot[];
  readonly onOpen: (target: ModuleKey) => void;
}

function SubmissionInspectorPanel({ section, shots, onOpen }: InspectorProps) {
  if (section === null) {
    return (
      <div className="panel inspector" data-testid="submission-pack-inspector">
        <div className="dim">Select a card to inspect</div>
      </div>
    );
  }

  const approvedShots = section.key === "script-bundle"
    ? shots.filter((sh) => sh.status === "approved").slice(0, 4)
    : [];

  return (
    <div className="panel inspector" data-testid="submission-pack-inspector">
      <div className="b">{section.label}</div>
      <div className="dim">{section.description}</div>
      <div className="row mt4">
        <StatusPill status={section.status} />
        <span className="dim">{section.detail}</span>
      </div>
      <ProgressBar value={section.pct} />

      {approvedShots.map((sh) => (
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
          data-testid="submission-pack-safe-action"
          onClick={() => onOpen(section.navTarget)}
        >
          Open {section.label} →
        </button>
      </div>
    </div>
  );
}

// ── SubmissionPackStudio ──────────────────────────────────────────────────────

export function SubmissionPackStudio() {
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

  const firstApprovedShot = useMemo(
    () => shots.find((sh) => sh.status === "approved") ?? shots[0] ?? null,
    [shots]
  );
  const firstSceneId = scenes[0]?.id ?? null;

  const sections = useMemo<SectionData[]>(() => {
    const approvedShots  = shots.filter((sh) => sh.status === "approved");
    const dialogueShots  = approvedShots.filter((sh) => sh.dialogue != null);
    const doneRenders    = renders.filter((r) => r.status === "done");
    const audioAssets    = assets.filter((a) => a.type === "voice" || a.type === "music" || a.type === "sfx");
    const exportAssets   = assets.filter((a) => a.type === "export");
    const approvedAudio  = audioAssets.filter((a) => a.status === "approved").length;
    const approvedExport = exportAssets.filter((a) => a.status === "approved").length;
    const manifestTotal  = shots.length + renders.length + captions.length + timeline.length;
    const manifestDone   = approvedShots.length + doneRenders.length + captions.length + timeline.length;

    return [
      {
        key: "script-bundle",
        label: "Script Bundle",
        category: "Package",
        description: "Approved shots with dialogue ready for pack",
        navTarget: "shots",
        status: sectionStatus(approvedShots.length, dialogueShots.length),
        count: approvedShots.length,
        approvedCount: dialogueShots.length,
        pct: pctOf(dialogueShots.length, approvedShots.length),
        detail: itemLabel(dialogueShots.length, "scripted approved shot", "No scripted approved shots"),
      },
      {
        key: "visual-bundle",
        label: "Visual Bundle",
        category: "Package",
        description: "Done renders ready for delivery",
        navTarget: "render",
        status: sectionStatus(renders.length, doneRenders.length),
        count: renders.length,
        approvedCount: doneRenders.length,
        pct: pctOf(doneRenders.length, renders.length),
        detail: itemLabel(doneRenders.length, "render ready", "No renders ready"),
      },
      {
        key: "audio-bundle",
        label: "Audio Bundle",
        category: "Package",
        description: "Audio assets prepared for submission",
        navTarget: "audio",
        status: sectionStatus(audioAssets.length, approvedAudio),
        count: audioAssets.length,
        approvedCount: approvedAudio,
        pct: pctOf(approvedAudio, audioAssets.length),
        detail: itemLabel(audioAssets.length, "audio asset", "No audio assets"),
      },
      {
        key: "caption-bundle",
        label: "Caption Bundle",
        category: "Package",
        description: "Timed caption entries for the final cut",
        navTarget: "captions",
        status: sectionStatus(captions.length, captions.length),
        count: captions.length,
        approvedCount: captions.length,
        pct: pctOf(captions.length, captions.length),
        detail: itemLabel(captions.length, "caption", "No captions"),
      },
      {
        key: "export-assets",
        label: "Export Assets",
        category: "Delivery",
        description: "Export-type assets staged for upload",
        navTarget: "assets",
        status: sectionStatus(exportAssets.length, approvedExport),
        count: exportAssets.length,
        approvedCount: approvedExport,
        pct: pctOf(approvedExport, exportAssets.length),
        detail: itemLabel(exportAssets.length, "export asset", "No export assets"),
      },
      {
        key: "timeline-cut",
        label: "Timeline Cut",
        category: "Delivery",
        description: "Assembled timeline items for the final cut",
        navTarget: "timeline",
        status: sectionStatus(timeline.length, timeline.length),
        count: timeline.length,
        approvedCount: timeline.length,
        pct: pctOf(timeline.length, timeline.length),
        detail: itemLabel(timeline.length, "timeline item", "No timeline items"),
      },
      {
        key: "pack-manifest",
        label: "Pack Manifest",
        category: "Summary",
        description: "Combined approved-item count across all tracks",
        navTarget: "review",
        status: sectionStatus(manifestTotal, manifestDone),
        count: manifestTotal,
        approvedCount: manifestDone,
        pct: pctOf(manifestDone, manifestTotal),
        detail: itemLabel(manifestDone, "item approved", "No items approved"),
      },
    ];
  }, [shots, scenes, captions, timeline, assets, renders]);

  const selectedSection    = sections.find((s) => s.key === selectedKey) ?? null;
  const totalApprovedShots = shots.filter((sh) => sh.status === "approved").length;
  const totalDoneRenders   = renders.filter((r) => r.status === "done").length;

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
    <div className="module-root" data-testid="submission-pack-studio">
      <div className="module-header">
        <span className="module-title">Submission Pack</span>
        <div className="row gap4">
          <button type="button" disabled className="action">Build Pack</button>
          <button type="button" disabled className="action">Upload to Drive</button>
          <button type="button" disabled className="action">Submit</button>
          <button type="button" disabled className="action">Sync Pack</button>
          <button type="button" disabled className="action">Export Manifest</button>
          <button type="button" disabled className="action">Publish</button>
        </div>
      </div>

      <div className="kpi-row" data-testid="submission-pack-kpis">
        <MiniKpi lab="Approved Shots" val={String(totalApprovedShots)} good={totalApprovedShots > 0} />
        <MiniKpi lab="Done Renders"   val={String(totalDoneRenders)}   good={totalDoneRenders > 0} />
        <MiniKpi lab="Captions"       val={String(captions.length)}    good={captions.length > 0} />
        <MiniKpi lab="Timeline"       val={String(timeline.length)}    warn={timeline.length === 0} />
      </div>

      <div className="controls-row">
        <label htmlFor="sp-search" className="sr-only">Search submission bundles</label>
        <input
          id="sp-search"
          type="search"
          placeholder="Search bundles…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          data-testid="submission-pack-search"
          className="search-input"
        />
        <div className="seg" data-testid="submission-pack-filter">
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
        <div className="panel" data-testid="submission-pack-grid">
          {isEmpty && (
            <div className="empty-state" data-testid="submission-pack-empty">
              No submission bundles match your filter.
            </div>
          )}
          {filtered.length > 0 && (
            <div className="card-grid">
              {filtered.map((section) => (
                <SubmissionCard
                  key={section.key}
                  section={section}
                  selected={selectedKey === section.key}
                  previewShot={section.key === "script-bundle" ? firstApprovedShot : null}
                  previewSceneId={section.key === "visual-bundle" ? firstSceneId : null}
                  onSelect={handleSelect}
                  onOpen={handleOpen}
                />
              ))}
            </div>
          )}
        </div>
        <SubmissionInspectorPanel
          section={selectedSection}
          shots={shots}
          onOpen={handleOpen}
        />
      </div>
    </div>
  );
}
