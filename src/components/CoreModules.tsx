// CoreModules.tsx — Timeline, Render, QA, Caption modules with design-parity enhancements.
// INVARIANTS: no paid generation, no auto-commit, no Veo/image gen calls.

import { useEffect, useMemo, useState } from "react";
import api from "@commands/index";
import type { QaCheck, QaReport } from "@commands/types";
import type { ModuleKey } from "@store/index";
import type { RenderJob, TimelineItem } from "@lib/db/types";
import { useStore } from "@store/index";
import { actions } from "@store/actions";
import { ReadinessRing } from "./ui/Primitives";

// ─────────────────────────────────────────────────────────────────────────────
// Shared helpers
// ─────────────────────────────────────────────────────────────────────────────

const TRACKS = [
  ["tk_video", "Video",    "var(--ac)"],
  ["tk_voice", "Voice",    "#7fd1ff"],
  ["tk_music", "Music",    "var(--violet)"],
  ["tk_sfx",   "SFX",      "#5ec8c0"],
  ["tk_caps",  "Captions", "var(--warn)"],
  ["tk_over",  "Overlay",  "#b6a4ff"],
] as const;

function itemDuration(item: TimelineItem): number {
  return item.dur ?? Math.max(0.25, (item.trim_out ?? 0) - item.trim_in);
}

// ─────────────────────────────────────────────────────────────────────────────
// Caption presets
// ─────────────────────────────────────────────────────────────────────────────

interface CapPreset {
  readonly name: string;
  readonly size: number;
  readonly pos: "bottom" | "center" | "lower";
  readonly stroke: number;
  readonly box: boolean;
  readonly weight: number;
}

const CAP_PRESETS: readonly CapPreset[] = [
  { name: "Bold Bottom",   size: 64, pos: "bottom", stroke: 3, box: false, weight: 800 },
  { name: "Boxed",         size: 56, pos: "bottom", stroke: 0, box: true,  weight: 700 },
  { name: "Center Impact", size: 76, pos: "center", stroke: 4, box: false, weight: 900 },
  { name: "Lower Third",   size: 48, pos: "lower",  stroke: 2, box: true,  weight: 700 },
];

function capPosStyle(pos: CapPreset["pos"]): React.CSSProperties {
  if (pos === "center") return { top: "50%", transform: "translateY(-50%)" };
  if (pos === "lower")  return { bottom: "22%" };
  return { bottom: "10%" };
}

function capTextStyle(p: CapPreset): React.CSSProperties {
  return {
    position: "absolute",
    width: "82%",
    left: "9%",
    textAlign: "center",
    fontSize: Math.round(p.size * 0.35),
    fontWeight: p.weight,
    color: "#fff",
    lineHeight: 1.15,
    textShadow: p.stroke > 0 ? `0 0 ${p.stroke * 3}px #000, 0 0 ${p.stroke}px #000` : undefined,
    background: p.box ? "rgba(0,0,0,0.72)" : undefined,
    padding: p.box ? "3px 8px" : undefined,
    borderRadius: p.box ? 3 : undefined,
    ...capPosStyle(p.pos),
  };
}

function CapPreview({ preset, sampleText }: { readonly preset: CapPreset; readonly sampleText: string }) {
  return (
    <div
      className="cap-preview"
      style={{ position: "relative", overflow: "hidden" }}
      data-testid="cap-preview"
    >
      <div style={{ position: "relative", width: "100%", height: "100%" }}>
        <div style={capTextStyle(preset)}>{sampleText}</div>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Render presets
// ─────────────────────────────────────────────────────────────────────────────

interface RenderPreset {
  readonly name: string;
  readonly desc: string;
  readonly codec: string;
  readonly crf: number | null;
}

const RENDER_PRESETS: readonly RenderPreset[] = [
  { name: "Draft Preview",    desc: "Fast CRF 26, captions + watermark", codec: "H.264",  crf: 26   },
  { name: "Final Submission", desc: "MP4 H.264 1080×1920, CRF 18",       codec: "H.264",  crf: 18   },
  { name: "Archive Master",   desc: "ProRes 422 HQ master",               codec: "ProRes", crf: null },
  { name: "Audio-only mix",   desc: "WAV 48kHz stereo, −16 LUFS",         codec: "PCM",    crf: null },
  { name: "Captions SRT",     desc: "Export SubRip sidecar",              codec: "SRT",    crf: null },
];

function renderBtnLabel(preset: string): string {
  if (preset === "Draft Preview")    return "Render Draft";
  if (preset === "Final Submission") return "Render Final";
  return "Simulated only";
}

function isRenderActionable(preset: string): boolean {
  return preset === "Draft Preview" || preset === "Final Submission";
}

function startRender(preset: string): void {
  if (preset === "Draft Preview")    { actions.renderDraft(true); return; }
  if (preset === "Final Submission") { actions.renderFinal(true); }
}

// ─────────────────────────────────────────────────────────────────────────────
// QA helpers
// ─────────────────────────────────────────────────────────────────────────────

function qaReadinessLabel(score: number): string {
  if (score >= 90) return "Ready to submit";
  if (score >= 60) return "Almost there";
  return "Needs work";
}

function qaFix(fixKey: string | undefined, setActive: (m: ModuleKey) => void): void {
  if (!fixKey) return;
  if (fixKey === "render.final")       { setActive("render");    return; }
  if (fixKey === "shots")              { setActive("review");    return; }
  if (fixKey === "timeline")           { setActive("timeline");  return; }
  if (fixKey === "captions.generate")  { actions.generateCaptions(); return; }
  if (fixKey === "audio.mix")          { actions.mixAudio();     return; }
  if (fixKey === "drive.upload")       { setActive("submission"); }
}

const COMPLIANCE_ITEMS = [
  "No HeyGen / 3rd-party avatars",
  "No real logos on screen",
  "No graphic gore",
] as const;

// ─────────────────────────────────────────────────────────────────────────────
// Sub-components
// ─────────────────────────────────────────────────────────────────────────────

interface TrackRowProps {
  readonly id: string;
  readonly label: string;
  readonly color: string;
  readonly items: readonly TimelineItem[];
  readonly zoom: number;
  readonly total: number;
  readonly selectedId: string | null;
  readonly onSelect: (id: string | null) => void;
}

function TrackRow({ id, label, color, items, zoom, total, selectedId, onSelect }: TrackRowProps) {
  return (
    <div className="timeline-track">
      <div className="track-label"><i style={{ background: color }} />{label}</div>
      <div className="track-lane" style={{ minWidth: Math.max(total * zoom, 700) }}>
        {items.map((item) => (
          <button
            type="button"
            className={`timeline-clip${selectedId === item.id ? " selected" : ""}`}
            data-testid="timeline-item"
            key={item.id}
            title={`${item.ref_kind} · ${itemDuration(item).toFixed(1)}s`}
            style={{
              left: item.start * zoom,
              width: Math.max(itemDuration(item) * zoom, 34),
              borderColor: color,
              background: `color-mix(in srgb, ${color} 20%, var(--bg-2))`,
            }}
            onClick={() => onSelect(selectedId === item.id ? null : item.id)}
          >
            <span>{item.ref_id ?? (JSON.parse(item.payload ?? "{}") as { text?: string }).text ?? item.ref_kind}</span>
          </button>
        ))}
        {!items.length && <span className="empty-track">empty</span>}
      </div>
    </div>
  );
}

function InspectorPanel({ item }: { readonly item: TimelineItem }) {
  const dur = itemDuration(item);
  const rows: [string, string][] = [
    ["ID",       item.id],
    ["Track",    item.track_id],
    ["Start",    `${item.start.toFixed(2)}s`],
    ["Duration", `${dur.toFixed(2)}s`],
    ["Volume",   `${item.vol ?? 100}%`],
    ["Muted",    item.muted ? "yes" : "no"],
    ["Fade in",  `${item.fade_in ?? 0}s`],
    ["Fade out", `${item.fade_out ?? 0}s`],
  ];
  return (
    <aside className="inspector" data-testid="timeline-inspector">
      <div className="ph"><h3>Inspector</h3></div>
      <div style={{ padding: "10px 14px", display: "flex", flexDirection: "column", gap: 8 }}>
        {rows.map(([label, val]) => (
          <div key={label} className="row" style={{ gap: 8, fontSize: 11.5 }}>
            <span className="dim" style={{ minWidth: 72 }}>{label}</span>
            <span className="mono">{val}</span>
          </div>
        ))}
      </div>
    </aside>
  );
}

interface CheckRowActionProps {
  readonly check: QaCheck;
  readonly onFix: (fix: string | undefined) => void;
}

function CheckRowAction({ check, onFix }: CheckRowActionProps) {
  if (check.ok)  return <span className="tag good">pass</span>;
  if (check.fix) return <button className="btn sm" onClick={() => onFix(check.fix ?? undefined)}>Fix ›</button>;
  return <span className="tag warn">issue</span>;
}

function CheckRow({ check, onFix }: CheckRowActionProps) {
  return (
    <div className="qa-row">
      <div className={`qa-ic ${check.ok ? "ok" : "no"}`}>{check.ok ? "✓" : "!"}</div>
      <div className="grow"><b>{check.label}</b><div className="dim">{check.detail}</div></div>
      <CheckRowAction check={check} onFix={onFix} />
    </div>
  );
}

function ComplianceSection({ hasRender }: { readonly hasRender: boolean }) {
  return (
    <section className="panel" style={{ marginTop: 13 }} data-testid="qa-compliance">
      <div className="ph"><h3>Compliance</h3></div>
      <div style={{ padding: "6px 14px 12px" }}>
        {COMPLIANCE_ITEMS.map((label) => (
          <div key={label} className="row" style={{ gap: 9, padding: "6px 0" }}>
            <span style={{ color: "var(--good)" }}>✓</span>
            <span style={{ fontSize: 12.5 }}>{label}</span>
          </div>
        ))}
        <div className="row" style={{ gap: 9, padding: "6px 0" }}>
          <span style={{ color: hasRender ? "var(--good)" : "var(--warn)" }}>
            {hasRender ? "✓" : "⚠"}
          </span>
          <span style={{ fontSize: 12.5 }}>Watermark + process note</span>
        </div>
      </div>
    </section>
  );
}

function RenderJobCard({ job }: { readonly job?: RenderJob }) {
  return (
    <section className="panel" data-testid="render-job">
      <div className="ph">
        <h3>Active Render Job</h3>
        <span className="spacer" />
        <span className={`st ${job?.status ?? "planned"}`}>{job?.status ?? "idle"}</span>
      </div>
      <div className="render-job">
        {job ? (
          <>
            <div className="row"><b>{job.preset}</b><span className="spacer" /><span className="mono">{Math.round(job.progress)}%</span></div>
            <div><span className={`tag ${job.render_mode === "real_render" ? "good" : "warn"}`}>{job.render_mode}</span></div>
            <div className="bar"><i style={{ width: `${job.progress}%` }} /></div>
            <div className="render-stage">{job.stage ?? "Pending"}</div>
            {job.error && <div className="tag danger">{job.error}</div>}
            {job.probe_json && <pre className="probe">{job.probe_json}</pre>}
          </>
        ) : <div className="empty">No render jobs yet.</div>}
      </div>
    </section>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// TimelineModule
// ─────────────────────────────────────────────────────────────────────────────

export function TimelineModule() {
  const { project, timeline, captions } = useStore();
  const [zoom, setZoom] = useState(20);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const total = useMemo(
    () => timeline.reduce((max, item) => Math.max(max, item.start + itemDuration(item)), 0),
    [timeline],
  );
  const selected = timeline.find((item) => item.id === selectedId) ?? null;

  return (
    <div className="modwrap" data-testid="timeline-module">
      <header className="modhead">
        <div>
          <h1>Timeline Editor</h1>
          <div className="sub">{timeline.length} persisted items · {total.toFixed(1)}s · {project?.res_w}×{project?.res_h}</div>
        </div>
        <div className="spacer" />
        <label className="row" style={{ gap: 7, fontSize: 11.5, color: "var(--tx-2)" }}>
          <span>Zoom</span>
          <input type="range" min={10} max={60} value={zoom} style={{ width: 80 }}
            onChange={(e) => setZoom(Number(e.target.value))} />
          <span className="mono" style={{ width: 28 }}>{zoom}x</span>
        </label>
        <button className="btn" onClick={() => actions.buildTimeline()}>Re-assemble</button>
        <button className="btn pri" onClick={() => actions.renderDraft(true)}>Render draft</button>
      </header>
      <div className="scroll modpad">
        <div className="timeline-preview panel" style={{ marginBottom: 13 }}>
          <div className="vertical-frame">
            <div className="safe-frame" />
            <div className="preview-code">LAST FARE</div>
            <div className="preview-caption">{captions[0]?.text ?? "Caption preview"}</div>
            <div className="preview-watermark">CinemaOS</div>
          </div>
          <div className="grow">
            <div className="row transport">
              <button className="btn icon">◀</button>
              <button className="btn pri play">▶</button>
              <button className="btn icon">▶</button>
              <strong className="mono">00:00:00 / 00:00:{String(Math.round(total)).padStart(2, "0")}</strong>
            </div>
            <p className="muted">Approved clips keep persisted trim, volume, fade, and transition metadata.</p>
          </div>
        </div>

        <div className="row" style={{ gap: 13, alignItems: "flex-start" }}>
          <div className="panel timeline-board grow" style={{ overflow: "auto" }}>
            <div className="timeline-ruler" style={{ width: Math.max(total * zoom, 700) }}>
              {Array.from({ length: Math.ceil(total / 5) + 1 }, (_, i) => {
                const t = i * 5;
                return <span key={t} style={{ left: t * zoom }}>{t}s</span>;
              })}
            </div>
            {TRACKS.map(([id, label, color]) => (
              <TrackRow
                key={id}
                id={id}
                label={label}
                color={color}
                items={timeline.filter((item) => item.track_id === id)}
                zoom={zoom}
                total={total}
                selectedId={selectedId}
                onSelect={setSelectedId}
              />
            ))}
          </div>
          {selected && <InspectorPanel item={selected} />}
        </div>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// RenderModule
// ─────────────────────────────────────────────────────────────────────────────

export function RenderModule() {
  const { project, renders, health, logs, loadRenderJobs } = useStore();
  const [preset, setPreset] = useState("Final Submission");
  const [commands, setCommands] = useState<string[][]>([]);
  const latest = renders[0];
  const canRender = isRenderActionable(preset);

  useEffect(() => {
    if (!project) return;
    api.render.previewCommand(project.id, preset).then(setCommands).catch(() => setCommands([]));
  }, [project, preset]);

  useEffect(() => {
    if (!latest || latest.status === "done" || latest.status === "failed") return;
    const timer = globalThis.setInterval(() => loadRenderJobs(), 500);
    return () => globalThis.clearInterval(timer);
  }, [latest, loadRenderJobs]);

  return (
    <div className="modwrap" data-testid="render-module">
      <header className="modhead">
        <div><h1>Render Engine</h1><div className="sub">Local FFmpeg pipeline · persisted jobs and logs</div></div>
        <div className="spacer" />
        <span className={`tag ${health?.ffmpeg.found ? "good" : "warn"}`}>
          FFmpeg {health?.ffmpeg.found ? "real" : "simulated"}
        </span>
        <button className="btn pri" disabled={!canRender} onClick={() => startRender(preset)}>
          {renderBtnLabel(preset)}
        </button>
      </header>
      <div className="scroll modpad two-col">
        <div className="col" style={{ gap: 14 }}>
          <section className="panel">
            <div className="ph"><h3>Render Preset</h3></div>
            <div className="preset-grid">
              {RENDER_PRESETS.map((p) => (
                <button
                  key={p.name}
                  className={`preset-card${preset === p.name ? " active" : ""}`}
                  onClick={() => setPreset(p.name)}
                >
                  <b>{p.name}</b>
                  <small>{p.desc}</small>
                  <span className="dim" style={{ fontSize: 10 }}>
                    {p.codec}{p.crf === null ? "" : ` · CRF ${p.crf}`}
                  </span>
                </button>
              ))}
            </div>
          </section>
          <section className="panel">
            <div className="ph"><h3>FFmpeg Command Strategy</h3></div>
            <pre className="ffcmd">
              {commands.map((args, i) => `${i + 1}. ffmpeg ${args.join(" ")}`).join("\n\n") || "Loading command plan…"}
            </pre>
          </section>
        </div>
        <div className="col" style={{ gap: 14 }}>
          <RenderJobCard job={latest} />
          <section className="panel">
            <div className="ph"><h3>Render Logs</h3></div>
            <div className="log-console render-log">
              {logs
                .filter((entry) => entry.source === "render" || entry.source === "chat")
                .slice(0, 12)
                .map((entry) => (
                  <div className={`log-line ${entry.level}`} key={`${entry.ts}-${entry.msg.slice(0, 16)}`}>
                    <span className="lt">{entry.ts}</span>
                    <span className="lv">{entry.level.toUpperCase()}</span>
                    <span className="lm">{entry.msg}</span>
                  </div>
                ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// QaModule
// ─────────────────────────────────────────────────────────────────────────────

export function QaModule() {
  const { qa, renders, setActive } = useStore();
  const report: QaReport = qa ?? { checks: [], passed: 0, total: 0, score: 0 };
  const hasRender = renders.some((r) => r.status === "done");

  return (
    <div className="modwrap" data-testid="qa-module">
      <header className="modhead">
        <div><h1>QA Engine</h1><div className="sub">Checks persisted render and project metadata</div></div>
        <div className="spacer" />
        <button className="btn pri" onClick={() => actions.runQA()}>Run QA</button>
      </header>
      <div className="scroll modpad">
        <div className="qa-layout">
          <div>
            <section className="panel qa-score" data-testid="qa-score">
              <div className="qa-big">
                <ReadinessRing value={report.score} size={100} />
                <div>
                  <b style={{ fontSize: 15 }}>{qaReadinessLabel(report.score)}</b>
                  <div className="muted" style={{ fontSize: 12, marginTop: 4 }}>
                    {report.score}% · {report.passed} of {report.total} checks passing.
                  </div>
                </div>
              </div>
            </section>
            <ComplianceSection hasRender={hasRender} />
          </div>
          <section className="panel">
            <div className="ph"><h3>Readiness Checks</h3></div>
            <div className="qa-list">
              {report.checks.map((check) => (
                <CheckRow
                  key={check.id}
                  check={check}
                  onFix={(fix) => qaFix(fix, setActive)}
                />
              ))}
              {!report.checks.length && <div className="empty">Run QA to create the first persisted report.</div>}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// CaptionModule
// ─────────────────────────────────────────────────────────────────────────────

export function CaptionModule() {
  const { captions } = useStore();
  const [activePreset, setActivePreset] = useState<CapPreset>(CAP_PRESETS[0]);
  const sampleText = captions[0]?.text ?? "Sample caption text";

  return (
    <div className="modwrap" data-testid="caption-module">
      <header className="modhead">
        <div>
          <h1>Caption Studio</h1>
          <div className="sub">{captions.length} persisted dialogue cues</div>
        </div>
        <div className="spacer" />
        <button className="btn" onClick={() => actions.generateCaptions()}>Regenerate</button>
      </header>
      <div className="scroll modpad">
        <div className="two-col">
          <div className="col" style={{ gap: 13 }}>
            <section className="panel">
              <div className="ph"><h3>Style Presets</h3></div>
              <div style={{ padding: "8px 12px", display: "flex", flexWrap: "wrap", gap: 7 }}>
                {CAP_PRESETS.map((p) => (
                  <button
                    key={p.name}
                    className={`preset-chip${activePreset.name === p.name ? " on" : ""}`}
                    onClick={() => setActivePreset(p)}
                    data-testid="cap-preset-chip"
                  >
                    {p.name}
                  </button>
                ))}
              </div>
              <div style={{ padding: "0 14px 12px", display: "flex", flexDirection: "column", gap: 6 }}>
                {[
                  ["Font size", `${activePreset.size}px`],
                  ["Stroke",    `${activePreset.stroke}px`],
                  ["Position",  activePreset.pos],
                  ["Box",       activePreset.box ? "yes" : "no"],
                ].map(([label, val]) => (
                  <div key={label} className="row" style={{ gap: 8, fontSize: 11.5 }}>
                    <span className="dim" style={{ minWidth: 72 }}>{label}</span>
                    <span className="mono">{val}</span>
                  </div>
                ))}
              </div>
            </section>
            <section className="panel">
              <div className="ph"><h3>Caption Track</h3></div>
              <div className="qa-list">
                {captions.map((caption) => (
                  <div className="qa-row" data-testid="caption-row" key={caption.id}>
                    <span className="mono dim" style={{ width: 80, flexShrink: 0 }}>
                      {caption.start.toFixed(1)}–{caption.end.toFixed(1)}
                    </span>
                    <div className="grow"><b>{caption.text}</b></div>
                    <span className="dim mono" style={{ fontSize: 10 }}>#{caption.ord}</span>
                  </div>
                ))}
                {!captions.length && <div className="empty">No captions persisted.</div>}
              </div>
            </section>
          </div>
          <div className="col">
            <CapPreview preset={activePreset} sampleText={sampleText} />
          </div>
        </div>
      </div>
    </div>
  );
}
