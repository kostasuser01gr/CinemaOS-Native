// Phase AN: Audio Studio — read-only audio control surface derived from shots, captions, timeline, assets.
// All generate/sync/export actions disabled. Safe nav via setActive() only.
// Security: no paid generation, no audio gen, no auto-commit, no external editor, no gate bypass.
import { useState, useMemo } from "react";
import { useStore, type ModuleKey } from "@store/index";
import type { Shot, Caption } from "@lib/db/types";
import { MiniKpi, ProgressBar, RouteTag, SceneTag, StatusPill, Thumb } from "./ui/Primitives";

// ── Section catalogue ─────────────────────────────────────────────────────────

const SECTION_DEFS = [
  { key: "voice",    label: "Voice & Dialogue", category: "Audio",   description: "Shot dialogue lines and caption-linked shots", navTarget: "shots"    },
  { key: "music",    label: "Music Track",       category: "Audio",   description: "Music items on the assembled timeline mix",    navTarget: "timeline" },
  { key: "sfx",      label: "SFX & Ambience",   category: "Audio",   description: "SFX and ambient audio items on the timeline",  navTarget: "timeline" },
  { key: "captions", label: "Captions Timing",   category: "Audio",   description: "Burned-in subtitle entries with timecodes",   navTarget: "captions" },
  { key: "mix",      label: "Timeline Mix",       category: "Post",    description: "All audio tracks on the assembled timeline",  navTarget: "timeline" },
  { key: "delivery", label: "Delivery Audio",     category: "Post",    description: "Audio readiness for render and delivery",     navTarget: "render"   },
  { key: "assets",   label: "Audio Assets",       category: "Assets",  description: "Voice, music, SFX assets in the asset store", navTarget: "assets"   },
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

// ── AudioCard ─────────────────────────────────────────────────────────────────

interface CardProps {
  readonly section: SectionData;
  readonly selected: boolean;
  readonly previewShot: Shot | null;
  readonly previewSceneId: string | null;
  readonly onSelect: (key: SectionKey) => void;
  readonly onOpen: (target: ModuleKey) => void;
}

function AudioCard({ section, selected, previewShot, previewSceneId, onSelect, onOpen }: CardProps) {
  return (
    <div className="panel" data-testid="audio-studio-card">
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
          <StatusPill status={section.status} data-testid="audio-studio-status-pill" />
          <span className="dim">{section.detail}</span>
        </div>
        <ProgressBar value={section.pct} data-testid="audio-studio-progress" />
        {section.key === "voice" && previewShot !== null && (
          <div className="row mt4">
            <Thumb code={previewShot.code} data-testid="audio-studio-thumb" />
            <RouteTag route={previewShot.route} data-testid="audio-studio-route-tag" />
          </div>
        )}
        {section.key === "captions" && previewSceneId !== null && (
          <SceneTag id={previewSceneId} data-testid="audio-studio-scene-tag" />
        )}
      </button>
      <div className="row mt4 justify-end">
        <button
          type="button"
          className="action"
          data-testid="audio-studio-safe-action"
          onClick={() => onOpen(section.navTarget)}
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
  readonly captions: readonly Caption[];
  readonly onOpen: (target: ModuleKey) => void;
}

function AudioInspectorPanel({ section, shots, captions, onOpen }: InspectorProps) {
  if (section === null) {
    return (
      <div className="panel inspector" data-testid="audio-studio-inspector">
        <div className="dim">Select a card to inspect</div>
      </div>
    );
  }

  const voiceShots = shots.filter((sh) =>
    captions.some((c) => c.shot_id === sh.id) || sh.dialogue != null
  );
  const captionPreviews = section.key === "captions" ? captions.slice(0, 4) : [];
  const voicePreviews = section.key === "voice" ? voiceShots.slice(0, 3) : [];

  return (
    <div className="panel inspector" data-testid="audio-studio-inspector">
      <div className="b">{section.label}</div>
      <div className="dim">{section.description}</div>
      <div className="row mt4">
        <StatusPill status={section.status} />
        <span className="dim">{section.detail}</span>
      </div>
      <ProgressBar value={section.pct} />

      {voicePreviews.map((sh) => {
        const cap = captions.find((c) => c.shot_id === sh.id);
        return (
          <div key={sh.id} className="row mt4">
            <Thumb code={sh.code} />
            <RouteTag route={sh.route} />
            <StatusPill status={sh.status} />
            <span className="tcode">{cap ? `"${cap.text}"` : sh.code}</span>
          </div>
        );
      })}

      {captionPreviews.map((cap) => {
        const sh = shots.find((s) => s.id === cap.shot_id);
        return (
          <div key={cap.id} className="mt4">
            <div className="row">
              {sh !== undefined && <SceneTag id={sh.scene_id} />}
              <span className="tcode">{cap.start.toFixed(1)}s–{cap.end.toFixed(1)}s</span>
            </div>
            <div className="dim">{cap.text}</div>
          </div>
        );
      })}

      <div className="mt4">
        <button
          type="button"
          className="action"
          data-testid="audio-studio-safe-action"
          onClick={() => onOpen(section.navTarget)}
        >
          Open {section.label} →
        </button>
      </div>
    </div>
  );
}

// ── AudioStudio ───────────────────────────────────────────────────────────────

export function AudioStudio() {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<FilterOpt>("all");
  const [selectedKey, setSelectedKey] = useState<SectionKey | null>(null);

  const setActive = useStore((s) => s.setActive);
  const shots = useStore((s) => s.shots);
  const assets = useStore((s) => s.assets);
  const captions = useStore((s) => s.captions);
  const timeline = useStore((s) => s.timeline);
  const renders = useStore((s) => s.renders);

  const firstCaption = captions[0] ?? null;
  const firstCaptionShot = firstCaption === null
    ? null
    : shots.find((sh) => sh.id === firstCaption.shot_id) ?? null;
  const firstCaptionSceneId = firstCaptionShot?.scene_id ?? null;

  const voiceShots = useMemo(
    () => shots.filter((sh) => captions.some((c) => c.shot_id === sh.id) || sh.dialogue != null),
    [shots, captions]
  );

  const sections = useMemo<SectionData[]>(() => {
    const musicItems = timeline.filter((ti) => ti.track_id === "tk_music");
    const sfxItems   = timeline.filter((ti) => ti.track_id === "tk_sfx");
    const voiceItems = timeline.filter((ti) => ti.track_id === "tk_voice");
    const musicAssets = assets.filter((a) => a.type === "music");
    const sfxAssets   = assets.filter((a) => a.type === "sfx");
    const voiceAssets = assets.filter((a) => a.type === "voice");
    const audioAssets = [...musicAssets, ...sfxAssets, ...voiceAssets];
    const unmutedItems = timeline.filter((ti) => ti.muted === 0);
    const doneRenders = renders.filter((r) => r.status === "done");
    const approvedAudio = audioAssets.filter((a) => a.status === "approved").length;
    const musicTotal = musicItems.length + musicAssets.length;
    const sfxTotal = sfxItems.length + sfxAssets.length;
    const mixDetail = timeline.length > 0 ? `${unmutedItems.length}/${timeline.length} unmuted` : "Timeline empty";

    return [
      {
        key: "voice",
        label: "Voice & Dialogue",
        category: "Audio",
        description: "Shot dialogue lines and caption-linked shots",
        navTarget: "shots",
        status: sectionStatus(voiceShots.length, voiceAssets.length + voiceItems.length),
        count: voiceShots.length,
        approvedCount: voiceAssets.length + voiceItems.length,
        pct: pctOf(voiceAssets.length + voiceItems.length, voiceShots.length),
        detail: itemLabel(voiceShots.length, "dialogue shot", "No dialogue shots"),
      },
      {
        key: "music",
        label: "Music Track",
        category: "Audio",
        description: "Music items on the assembled timeline mix",
        navTarget: "timeline",
        status: sectionStatus(musicTotal, musicAssets.length),
        count: musicTotal,
        approvedCount: musicAssets.length,
        pct: pctOf(musicAssets.length, musicTotal),
        detail: itemLabel(musicItems.length, "timeline item", "No music on timeline"),
      },
      {
        key: "sfx",
        label: "SFX & Ambience",
        category: "Audio",
        description: "SFX and ambient audio items on the timeline",
        navTarget: "timeline",
        status: sectionStatus(sfxTotal, sfxAssets.length),
        count: sfxTotal,
        approvedCount: sfxAssets.length,
        pct: pctOf(sfxAssets.length, sfxTotal),
        detail: itemLabel(sfxItems.length, "SFX item", "No SFX on timeline"),
      },
      {
        key: "captions",
        label: "Captions Timing",
        category: "Audio",
        description: "Burned-in subtitle entries with timecodes",
        navTarget: "captions",
        status: sectionStatus(captions.length, captions.length),
        count: captions.length,
        approvedCount: captions.length,
        pct: pctOf(captions.length, captions.length),
        detail: itemLabel(captions.length, "caption", "No captions"),
      },
      {
        key: "mix",
        label: "Timeline Mix",
        category: "Post",
        description: "All audio tracks on the assembled timeline",
        navTarget: "timeline",
        status: sectionStatus(timeline.length, unmutedItems.length),
        count: timeline.length,
        approvedCount: unmutedItems.length,
        pct: pctOf(unmutedItems.length, timeline.length),
        detail: mixDetail,
      },
      {
        key: "delivery",
        label: "Delivery Audio",
        category: "Post",
        description: "Audio readiness for render and delivery",
        navTarget: "render",
        status: sectionStatus(renders.length, doneRenders.length),
        count: renders.length,
        approvedCount: doneRenders.length,
        pct: pctOf(doneRenders.length, renders.length),
        detail: itemLabel(doneRenders.length, "render done", "No finalized renders"),
      },
      {
        key: "assets",
        label: "Audio Assets",
        category: "Assets",
        description: "Voice, music, SFX assets in the asset store",
        navTarget: "assets",
        status: sectionStatus(audioAssets.length, approvedAudio),
        count: audioAssets.length,
        approvedCount: approvedAudio,
        pct: pctOf(approvedAudio, audioAssets.length),
        detail: itemLabel(audioAssets.length, "audio asset", "No audio assets"),
      },
    ];
  }, [shots, captions, assets, timeline, renders, voiceShots]);

  const firstVoiceShot = voiceShots[0] ?? null;
  const selectedSection = sections.find((s) => s.key === selectedKey) ?? null;

  const totalCaptions = captions.length;
  const totalVoice = voiceShots.length;
  const totalMix = timeline.length;
  const totalAudioAssets = assets.filter((a) => a.type === "voice" || a.type === "music" || a.type === "sfx").length;

  const q = query.toLowerCase();
  const filtered = sections.filter((s) => {
    const matchQuery =
      q === "" ||
      s.label.toLowerCase().includes(q) ||
      s.description.toLowerCase().includes(q) ||
      s.category.toLowerCase().includes(q);
    const matchFilter =
      filter === "all" ||
      (filter === "ready" && s.status === "approved") ||
      (filter === "pending" && s.status === "pending");
    return matchQuery && matchFilter;
  });

  const isEmpty = filtered.length === 0;

  function handleOpen(target: ModuleKey) {
    setActive(target);
  }

  function handleSelect(key: SectionKey) {
    setSelectedKey((prev) => (prev === key ? null : key));
  }

  return (
    <div className="module-root" data-testid="audio-studio">
      <div className="module-header">
        <span className="module-title">Audio Studio</span>
        <div className="row gap4">
          <button type="button" disabled className="action">Generate Voice</button>
          <button type="button" disabled className="action">Generate Music</button>
          <button type="button" disabled className="action">Generate SFX</button>
          <button type="button" disabled className="action">Auto Mix</button>
          <button type="button" disabled className="action">Sync Audio</button>
          <button type="button" disabled className="action">Export Audio</button>
          <button type="button" disabled className="action">Send to Queue</button>
          <button type="button" disabled className="action">Publish</button>
        </div>
      </div>

      <div className="kpi-row" data-testid="audio-studio-kpis">
        <MiniKpi lab="Dialogue" val={String(totalVoice)} good={totalVoice > 0} />
        <MiniKpi lab="Captions" val={String(totalCaptions)} good={totalCaptions > 0} />
        <MiniKpi lab="Mix Items" val={String(totalMix)} good={totalMix > 0} />
        <MiniKpi lab="Audio Assets" val={String(totalAudioAssets)} warn={totalAudioAssets === 0} />
      </div>

      <div className="controls-row">
        <label htmlFor="as-search" className="sr-only">Search audio sections</label>
        <input
          id="as-search"
          type="search"
          placeholder="Search audio…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          data-testid="audio-studio-search"
          className="search-input"
        />
        <div className="seg" data-testid="audio-studio-filter">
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
        <div className="panel" data-testid="audio-studio-grid">
          {isEmpty && (
            <div className="empty-state" data-testid="audio-studio-empty">
              No audio sections match your filter.
            </div>
          )}
          {filtered.length > 0 && (
            <div className="card-grid">
              {filtered.map((section) => (
                <AudioCard
                  key={section.key}
                  section={section}
                  selected={selectedKey === section.key}
                  previewShot={section.key === "voice" ? firstVoiceShot : null}
                  previewSceneId={section.key === "captions" ? firstCaptionSceneId : null}
                  onSelect={handleSelect}
                  onOpen={handleOpen}
                />
              ))}
            </div>
          )}
        </div>
        <AudioInspectorPanel
          section={selectedSection}
          shots={shots}
          captions={captions}
          onOpen={handleOpen}
        />
      </div>
    </div>
  );
}
