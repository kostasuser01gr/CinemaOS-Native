// CommandCenter — production dashboard: readiness ring, pipeline graph,
// Google route status, quick actions, logs, KPI row, Gemini credential.
// INVARIANTS: no paid generation, no auto-commit, no Veo/image gen calls.

import { useMemo, useState } from "react";
import type { RouteStatus, QaReport, DeliveryPack } from "@commands/types";
import type { Scene, Shot, TimelineItem, Caption, RenderJob } from "@lib/db/types";
import type { ModuleKey, LogEntry } from "@store/index";
import { useStore } from "@store/index";
import { actions } from "@store/actions";
import api from "@commands/index";
import { select } from "@lib/db/index";
import { ReadinessRing, DesignPrimitivesShowcase } from "./ui/Primitives";
import { CreatorBriefStudio } from "./CreatorBriefStudio";

// ── Pipeline definition ────────────────────────────────────────────────────────

const PIPELINE_STAGES = [
  { key: "p-script",   label: "Script",    nav: "script"     as ModuleKey },
  { key: "p-scenes",   label: "Scenes",    nav: "scenes"     as ModuleKey },
  { key: "p-shots",    label: "Shot list", nav: "shots"      as ModuleKey },
  { key: "p-prompts",  label: "Prompts",   nav: "prompts"    as ModuleKey },
  { key: "p-queue",    label: "Generate",  nav: "queue"      as ModuleKey },
  { key: "p-review",   label: "Review",    nav: "review"     as ModuleKey },
  { key: "p-timeline", label: "Timeline",  nav: "timeline"   as ModuleKey },
  { key: "p-captions", label: "Captions",  nav: "captions"   as ModuleKey },
  { key: "p-audio",    label: "Audio",     nav: "audio"      as ModuleKey },
  { key: "p-render",   label: "Render",    nav: "render"     as ModuleKey },
  { key: "p-qa",       label: "QA",        nav: "qa"         as ModuleKey },
  { key: "p-deliver",  label: "Deliver",   nav: "submission" as ModuleKey },
] as const;

function pipelineDoneFlags(
  scenes: Scene[], shots: Shot[], timeline: TimelineItem[],
  captions: Caption[], renders: RenderJob[],
  qa: QaReport | null, deliveryPack: DeliveryPack | null,
): readonly boolean[] {
  const hasApproved = shots.some((s) => !!s.clip_id);
  const hasVideo    = timeline.some((ti) => ti.track_id === "tk_video");
  const hasAudio    = timeline.some((ti) => ti.track_id === "tk_voice" || ti.track_id === "tk_music");
  return [
    scenes.length > 0,
    scenes.length > 0,
    shots.length > 0,
    shots.some((s) => !!s.action),
    shots.some((s) => s.status !== "planned"),
    hasApproved,
    hasVideo,
    captions.length > 0,
    hasAudio,
    renders.some((r) => r.status === "done"),
    !!(qa && qa.score >= 90),
    !!(deliveryPack?.share_link),
  ] as const;
}

function computeReadiness(flags: readonly boolean[]): number {
  const count = flags.filter(Boolean).length;
  return Math.round((count / flags.length) * 100);
}

function deadlineDaysLeft(deadline: string | null | undefined): number | null {
  if (!deadline) return null;
  return Math.ceil((new Date(deadline).getTime() - Date.now()) / 86400000);
}

function routeTagClass(status: RouteStatus): string {
  if (status === "available") return "good";
  if (status === "limited") return "warn";
  return "muted";
}

// ── Sub-component helpers ──────────────────────────────────────────────────────

function dotLabel(done: boolean, active: boolean): string {
  if (done) return "✓";
  if (active) return "▶";
  return "·";
}

function kpiColor(warn?: boolean, good?: boolean): string {
  if (warn) return "var(--warn)";
  if (good) return "var(--good)";
  return "var(--tx-0)";
}

// ── Sub-components ─────────────────────────────────────────────────────────────

interface PipelineNodeProps {
  readonly stageKey: string;
  readonly label: string;
  readonly done: boolean;
  readonly active: boolean;
  readonly onNav: () => void;
}
function PipelineNode({ stageKey, label, done, active, onNav }: PipelineNodeProps) {
  const cls = `pnode${done ? " done" : ""}${active ? " active" : ""}`;
  return (
    <button key={stageKey} className={cls} onClick={onNav}>
      <div className="pline" />
      <div className="pdot">{dotLabel(done, active)}</div>
      <div className="plab">{label}</div>
    </button>
  );
}

interface QuickActionBtnProps {
  readonly label: string;
  readonly desc: string;
  readonly onClick: () => void;
}
function QuickActionBtn({ label, desc, onClick }: QuickActionBtnProps) {
  return (
    <button className="quick-btn" onClick={onClick} data-testid="quick-action-btn">
      <div className="qic">▶</div>
      <div><div className="qt">{label}</div><div className="qd">{desc}</div></div>
    </button>
  );
}

interface LogLineProps {
  readonly entry: LogEntry;
}
function LogLine({ entry }: LogLineProps) {
  return (
    <div className={`log-line ${entry.level}`}>
      <span className="lt">{entry.ts}</span>
      <span className="lv">{entry.level.toUpperCase()}</span>
      <span className="lm">{entry.msg}</span>
    </div>
  );
}

interface KpiCellProps {
  readonly lab: string;
  readonly val: string | number;
  readonly sub?: string;
  readonly warn?: boolean;
  readonly good?: boolean;
}
function KpiCell({ lab, val, sub, warn, good }: KpiCellProps) {
  const col = kpiColor(warn, good);
  return (
    <div className="panel-2 kpi">
      <div className="lab">{lab}</div>
      <div className="val" style={{ color: col }}>{val}</div>
      {sub && <div className="dim" style={{ fontSize: 10.5, marginTop: 3 }}>{sub}</div>}
    </div>
  );
}

// ── Quick actions config ───────────────────────────────────────────────────────

function buildQuickActions(setActive: (m: ModuleKey) => void) {
  return [
    { key: "qa-build-tl",  label: "Build Timeline",     desc: "Assemble approved clips",  onClick: () => actions.buildTimeline() },
    { key: "qa-gen-caps",  label: "Generate Captions",  desc: "From dialogue timing",      onClick: () => actions.generateCaptions() },
    { key: "qa-run-qa",    label: "Run QA",              desc: "Checklist + score",         onClick: () => actions.runQA() },
    { key: "qa-render",    label: "Open Render",         desc: "Go to render engine",       onClick: () => setActive("render") },
    { key: "qa-review",    label: "Review Clips",        desc: "Approve generated clips",   onClick: () => setActive("review") },
    { key: "qa-timeline",  label: "Open Timeline",       desc: "View assembled clips",      onClick: () => setActive("timeline") },
  ];
}

// ── Main component ─────────────────────────────────────────────────────────────

export function CommandCenter() {
  const {
    project, shots, scenes, timeline, captions, renders, qa, deliveryPack,
    routes, credits, logs, gemini, refreshGemini, refreshRoutes, setActive,
  } = useStore();
  const [key, setKey] = useState("");
  const [keyMessage, setKeyMessage] = useState("");

  const approved  = select.approvedShots(shots).length;
  const duration  = select.timelineDuration(shots);
  const doneFlags = useMemo(
    () => pipelineDoneFlags(scenes, shots, timeline, captions, renders, qa, deliveryPack),
    [scenes, shots, timeline, captions, renders, qa, deliveryPack],
  );
  const readiness = computeReadiness(doneFlags);
  const activeIdx = doneFlags.findIndex((f) => !f);
  const dleft     = deadlineDaysLeft(project?.deadline);
  const issues    = shots.filter((s) => s.status === "rejected").length;
  const quickActions = buildQuickActions(setActive);

  const deadlineVal  = dleft === null ? "—" : `${dleft}d`;
  const deadlineWarn = dleft !== null && dleft <= 7;

  const kpis: KpiCellProps[] = [
    { lab: "Phase",          val: project?.phase ?? "—" },
    { lab: "Runtime",        val: `${duration.toFixed(0)}s`,
      sub: project ? `target ${project.target_min}–${project.target_max}s` : undefined,
      warn: !!project && (duration < (project.target_min ?? 0) || duration > (project.target_max ?? 999)) },
    { lab: "Shots approved", val: `${approved}/${shots.length}` },
    { lab: "Credits",        val: credits ? `${credits.confirmed}` : "—",
      sub: credits?.budget ? `budget ${credits.budget}` : "no cap" },
    { lab: "Issues",         val: issues, sub: issues ? "needs attention" : "all clear",
      warn: issues > 0, good: issues === 0 },
    { lab: "Deadline",       val: deadlineVal,
      sub: project?.deadline ?? undefined, warn: deadlineWarn },
  ];

  if (!project) return <div className="empty">Loading project…</div>;

  return (
    <div className="modwrap" data-testid="command-center">
      <header className="modhead">
        <div><h1>Command Center</h1><div className="sub">{project.logline}</div></div>
        <div className="spacer" />
        <button className="btn" onClick={() => actions.runQA()}>Run QA</button>
        <button className="btn pri" onClick={() => actions.renderDraft(true)}>Render Draft</button>
      </header>

      <div className="scroll modpad">

        {/* ── Hero: ring + project summary ── */}
        <div className="cc-hero" style={{ marginBottom: 13 }} data-testid="cc-hero">
          <div className="panel" style={{ padding: 18 }}>
            <div className="ring-wrap">
              <ReadinessRing value={readiness} />
              <div className="grow">
                <div className="row" style={{ gap: 8, marginBottom: 10 }}>
                  <span className="tag ac">{project.phase}</span>
                  {dleft !== null && (
                    <span className={`tag ${dleft <= 7 ? "warn" : "muted"}`}>{dleft}d to deadline</span>
                  )}
                  <span className="tag muted">{approved}/{shots.length} shots approved</span>
                </div>
                <div className="dim" style={{ fontSize: 12, lineHeight: 1.7 }}>
                  <span>{duration.toFixed(0)}s runtime</span>
                  {issues > 0 && <span style={{ color: "var(--warn)", marginLeft: 10 }}>{issues} issues</span>}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* ── Pipeline graph ── */}
        <div className="panel" style={{ padding: "14px 16px", marginBottom: 13 }} data-testid="cc-pipeline">
          <div className="row" style={{ marginBottom: 8 }}>
            <h3 style={{ fontSize: 12.5, fontWeight: 700 }}>Production Pipeline</h3>
            <span className="spacer" />
            <small className="muted">{activeIdx < 0 ? "Complete" : `Current: ${PIPELINE_STAGES[activeIdx].label}`}</small>
          </div>
          <div className="pipeline">
            {PIPELINE_STAGES.map(({ key: stageKey, label, nav }, idx) => (
              <PipelineNode
                key={stageKey}
                stageKey={stageKey}
                label={label}
                done={doneFlags[idx]}
                active={idx === activeIdx}
                onNav={() => setActive(nav)}
              />
            ))}
          </div>
        </div>

        {/* ── Quick actions + logs ── */}
        <div className="card-grid" style={{ gridTemplateColumns: "1fr 1fr", gap: 13, marginBottom: 13 }}>
          <div className="panel" data-testid="cc-quick-actions">
            <div className="ph"><h3>Quick Actions</h3></div>
            <div style={{ padding: 12 }}>
              <div className="quick-grid">
                {quickActions.map((qa) => (
                  <QuickActionBtn key={qa.key} label={qa.label} desc={qa.desc} onClick={qa.onClick} />
                ))}
              </div>
            </div>
          </div>
          <div className="panel" style={{ display: "flex", flexDirection: "column" }} data-testid="cc-logs">
            <div className="ph"><h3>Activity Log</h3><span className="spacer" /></div>
            <div className="log-console" style={{ margin: 12, flex: 1, maxHeight: 220 }}>
              {logs.length > 0
                ? logs.slice(0, 12).map((entry, i) => <LogLine key={`${entry.ts}-${i}`} entry={entry} />)
                : <div className="empty" style={{ padding: 20 }}>No activity yet</div>}
            </div>
          </div>
        </div>

        {/* ── KPI row ── */}
        <section className="cc-grid" style={{ gridTemplateColumns: "repeat(6,1fr)", marginBottom: 13 }}>
          {kpis.map((k) => <KpiCell key={k.lab} {...k} />)}
        </section>

        {/* ── Gemini credential ── */}
        <section className="panel" style={{ marginTop: 14 }}>
          <div className="ph"><h3>Gemini Credential</h3></div>
          <div style={{ padding: "4px 14px 12px" }} data-testid="gemini-key-panel">
            <div className="row" style={{ gap: 8, padding: "9px 0" }}>
              <span className="grow">
                <b data-testid="gemini-key-status">{gemini?.key_exists ? gemini.status : "missing"}</b>
                <span className="dim"> · {gemini?.available_models.length ?? 0} models</span>
              </span>
              <input
                data-testid="gemini-key-input"
                type="password"
                value={key}
                autoComplete="off"
                placeholder={gemini?.key_exists ? "New key to rotate" : "Gemini API key"}
                onChange={(e) => setKey(e.target.value)}
              />
              <button className="btn sm" data-testid="save-gemini-key" onClick={async () => {
                if (!key.trim()) return;
                if (gemini?.key_exists) await api.creds.rotateGeminiKey(key);
                else await api.creds.saveGeminiKey(key);
                setKey(""); setKeyMessage("Saved securely in macOS Keychain");
                await refreshGemini();
              }}>{gemini?.key_exists ? "Rotate" : "Save"}</button>
              <button className="btn sm" data-testid="test-gemini-key" disabled={!gemini?.key_exists} onClick={async () => {
                const result = await api.creds.testGeminiKey();
                setKeyMessage(result.message); await refreshGemini(); await refreshRoutes();
              }}>Test</button>
              <button className="btn sm" data-testid="delete-gemini-key" disabled={!gemini?.key_exists} onClick={async () => {
                await api.creds.deleteGeminiKey();
                setKey(""); setKeyMessage("Gemini key deleted");
                await refreshGemini(); await refreshRoutes();
              }}>Delete</button>
              <button className="btn sm" data-testid="live-gemini-smoke" disabled={!gemini?.key_exists} onClick={async () => {
                if (!globalThis.confirm("Run two tiny, billable live Gemini smoke requests?")) return;
                const text = await api.creds.generateTextLiveSmoke(project.id, true);
                const structured = text.ok
                  ? await api.creds.generateStructuredJsonLiveSmoke(project.id, true)
                  : text;
                setKeyMessage(structured.message);
                await refreshGemini(); await refreshRoutes();
              }}>Live smoke</button>
            </div>
            {keyMessage && <div className="dim" data-testid="gemini-key-message">{keyMessage}</div>}
            {gemini?.last_tested && <div className="dim">Last tested: {gemini.last_tested}</div>}
          </div>
        </section>

        {/* ── Google Routes ── */}
        <section className="panel" style={{ marginTop: 14 }}>
          <div className="ph"><h3>Google Routes</h3></div>
          <div style={{ padding: "4px 14px 12px" }}>
            {["gemini_text", "gemini_structured_json", "gemini_image", "veo_video"].map((r) => {
              const info = routes[r];
              const status = info?.status ?? "unknown";
              const tagClass = routeTagClass(status as RouteStatus);
              return (
                <div key={r} className="row" style={{ padding: "9px 0", borderBottom: "1px solid var(--line)" }}>
                  <span className="grow" style={{ fontWeight: 600 }}>{r.replaceAll("_", " ")}</span>
                  <span className={`tag ${tagClass}`}>{status}</span>
                </div>
              );
            })}
          </div>
        </section>

        <DesignPrimitivesShowcase />

        {/* Phase BJ: Creator Brief — movie builder mode, always rendered below dashboard */}
        <CreatorBriefStudio />
      </div>
    </div>
  );
}
