import { useEffect, useMemo, useState } from "react";
import api from "@commands/index";
import type { QaCheck, QaReport } from "@commands/types";
import type { RenderJob, TimelineItem } from "@lib/db/types";
import { useStore } from "@store/index";
import { actions } from "@store/actions";

const TRACKS = [
  ["tk_video", "Video", "var(--ac)"],
  ["tk_voice", "Voice", "#7fd1ff"],
  ["tk_music", "Music", "var(--violet)"],
  ["tk_sfx", "SFX", "#5ec8c0"],
  ["tk_caps", "Captions", "var(--warn)"],
  ["tk_over", "Overlay", "#b6a4ff"],
] as const;

function duration(item: TimelineItem) {
  return item.dur ?? Math.max(0.25, (item.trim_out ?? 0) - item.trim_in);
}

export function TimelineModule() {
  const { project, timeline, captions } = useStore();
  const total = useMemo(
    () => timeline.reduce((max, item) => Math.max(max, item.start + duration(item)), 0),
    [timeline],
  );
  const scale = 20;

  return (
    <div className="modwrap">
      <header className="modhead">
        <div>
          <h1>Timeline Editor</h1>
          <div className="sub">{timeline.length} persisted items · {total.toFixed(1)}s · {project?.res_w}×{project?.res_h}</div>
        </div>
        <div className="spacer" />
        <button className="btn" onClick={() => actions.buildTimeline()}>Re-assemble</button>
        <button className="btn pri" onClick={() => actions.renderDraft(true)}>Render draft</button>
      </header>
      <div className="scroll modpad">
        <div className="timeline-preview panel">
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
            <p className="muted">Timeline rows are hydrated from SQLite. Approved clips keep their persisted trim, volume, fade, and transition metadata.</p>
          </div>
        </div>

        <div className="panel timeline-board">
          <div className="timeline-ruler" style={{ width: Math.max(total * scale, 700) }}>
            {Array.from({ length: Math.ceil(total / 5) + 1 }, (_, i) => (
              <span key={i} style={{ left: i * 5 * scale }}>{i * 5}s</span>
            ))}
          </div>
          {TRACKS.map(([id, label, color]) => {
            const items = timeline.filter((item) => item.track_id === id);
            return (
              <div className="timeline-track" key={id}>
                <div className="track-label"><i style={{ background: color }} />{label}</div>
                <div className="track-lane" style={{ minWidth: Math.max(total * scale, 700) }}>
                  {items.map((item) => (
                    <div
                      className="timeline-clip"
                      data-testid="timeline-item"
                      key={item.id}
                      title={`${item.ref_kind} · ${duration(item).toFixed(1)}s`}
                      style={{
                        left: item.start * scale,
                        width: Math.max(duration(item) * scale, 34),
                        borderColor: color,
                        background: `color-mix(in srgb, ${color} 20%, var(--bg-2))`,
                      }}
                    >
                      <span>{item.ref_id ?? JSON.parse(item.payload ?? "{}").text ?? item.ref_kind}</span>
                    </div>
                  ))}
                  {!items.length && <span className="empty-track">empty</span>}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

const PRESETS = ["Draft Preview", "Final Submission", "Archive Master"];

export function RenderModule() {
  const { project, renders, health, logs, loadRenderJobs } = useStore();
  const [preset, setPreset] = useState("Final Submission");
  const [commands, setCommands] = useState<string[][]>([]);
  const latest = renders[0];

  useEffect(() => {
    if (!project) return;
    api.render.previewCommand(project.id, preset).then(setCommands).catch(() => setCommands([]));
  }, [project, preset]);

  useEffect(() => {
    if (!latest || latest.status === "done" || latest.status === "failed") return;
    const timer = window.setInterval(() => loadRenderJobs(), 500);
    return () => window.clearInterval(timer);
  }, [latest, loadRenderJobs]);

  const start = () => preset === "Draft Preview" ? actions.renderDraft(true) : actions.renderFinal(true);

  return (
    <div className="modwrap">
      <header className="modhead">
        <div><h1>Render Engine</h1><div className="sub">Local FFmpeg pipeline · persisted jobs and logs</div></div>
        <div className="spacer" />
        <span className={`tag ${health?.ffmpeg.found ? "good" : "warn"}`}>
          FFmpeg {health?.ffmpeg.found ? "real" : "simulated"}
        </span>
        <button className="btn pri" onClick={start}>Render {preset}</button>
      </header>
      <div className="scroll modpad two-col">
        <div className="col" style={{ gap: 14 }}>
          <section className="panel">
            <div className="ph"><h3>Render Preset</h3></div>
            <div className="preset-grid">
              {PRESETS.map((name) => (
                <button key={name} className={`preset-card${preset === name ? " active" : ""}`} onClick={() => setPreset(name)}>
                  <b>{name}</b><small>{name === "Final Submission" ? "H.264 · CRF 18 · 1080×1920" : "Local FFmpeg pass"}</small>
                </button>
              ))}
            </div>
          </section>
          <section className="panel">
            <div className="ph"><h3>FFmpeg Command Strategy</h3></div>
            <pre className="ffcmd">{commands.map((args, i) => `${i + 1}. ffmpeg ${args.join(" ")}`).join("\n\n") || "Loading command plan…"}</pre>
          </section>
        </div>
        <div className="col" style={{ gap: 14 }}>
          <RenderJobCard job={latest} />
          <section className="panel">
            <div className="ph"><h3>Render Logs</h3></div>
            <div className="log-console render-log">
              {logs.filter((entry) => entry.source === "render" || entry.source === "chat").slice(0, 12).map((entry, i) => (
                <div className={`log-line ${entry.level}`} key={`${entry.ts}-${i}`}>
                  <span className="lt">{entry.ts}</span><span className="lv">{entry.level.toUpperCase()}</span><span className="lm">{entry.msg}</span>
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}

function RenderJobCard({ job }: { job?: RenderJob }) {
  return (
    <section className="panel" data-testid="render-job">
      <div className="ph"><h3>Active Render Job</h3><span className="spacer" /><span className={`st ${job?.status ?? "planned"}`}>{job?.status ?? "idle"}</span></div>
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

export function QaModule() {
  const { qa } = useStore();
  const report = qa ?? { checks: [], passed: 0, total: 0, score: 0 };
  return (
    <div className="modwrap" data-testid="qa-module">
      <header className="modhead">
        <div><h1>QA Engine</h1><div className="sub">Checks persisted render and project metadata</div></div>
        <div className="spacer" />
        <button className="btn pri" onClick={() => actions.runQA()}>Run QA</button>
      </header>
      <div className="scroll modpad">
        <div className="qa-layout">
          <Score report={report} />
          <section className="panel">
            <div className="ph"><h3>Readiness Checks</h3></div>
            <div className="qa-list">
              {report.checks.map((check) => <Check key={check.id} check={check} />)}
              {!report.checks.length && <div className="empty">Run QA to create the first persisted report.</div>}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}

function Score({ report }: { report: QaReport }) {
  return (
    <section className="panel qa-score" data-testid="qa-score">
      <div className="score-ring" style={{ "--score": `${report.score * 3.6}deg` } as React.CSSProperties}>
        <strong>{report.score}%</strong><small>Ready</small>
      </div>
      <b>{report.passed}/{report.total} checks passed</b>
      <span className="muted">Updates from render metadata, captions, audio, watermark, approvals, and Drive state.</span>
    </section>
  );
}

function Check({ check }: { check: QaCheck }) {
  return (
    <div className="qa-row">
      <div className={`qa-ic ${check.ok ? "ok" : "no"}`}>{check.ok ? "✓" : "!"}</div>
      <div className="grow"><b>{check.label}</b><div className="dim">{check.detail}</div></div>
      <span className={`tag ${check.ok ? "good" : "warn"}`}>{check.ok ? "pass" : "issue"}</span>
    </div>
  );
}

export function CaptionModule() {
  const { captions } = useStore();
  return (
    <div className="modwrap">
      <header className="modhead">
        <div>
          <h1>Caption Studio</h1>
          <div className="sub">{captions.length} persisted dialogue cues</div>
        </div>
        <div className="spacer" />
        <button className="btn" onClick={() => actions.generateCaptions()}>Regenerate</button>
      </header>
      <div className="scroll modpad">
        <section className="panel">
          <div className="ph"><h3>Caption Rows</h3></div>
          <div className="qa-list">
            {captions.map((caption) => (
              <div className="qa-row" data-testid="caption-row" key={caption.id}>
                <span className="mono dim">{caption.start.toFixed(1)}–{caption.end.toFixed(1)}</span>
                <div className="grow"><b>{caption.text}</b></div>
              </div>
            ))}
            {!captions.length && <div className="empty">No captions persisted.</div>}
          </div>
        </section>
      </div>
    </div>
  );
}
