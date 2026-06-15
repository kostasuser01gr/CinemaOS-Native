// GenerationQueueStudio.tsx — port of cinemaos/mod-generate.jsx (ModQueue section)
// to the typed Tauri store. The prototype's s.queue model does not exist in this
// app; we derive a virtual queue from shots (queued/generated/approved/rejected).
// Split layout: queue list (left) + selected-entry inspector (right).
// Security: no generation calls, no Veo/image API, no auto-commit, no gate bypass.

import { useState, useMemo } from "react";
import { useStore } from "@store/index";
import type { Shot, Scene } from "@lib/db/types";
import {
  StatusPill, RouteTag, Thumb, SceneTag, ProgressBar, MiniKpi,
} from "./ui/Primitives";

// ── Types ─────────────────────────────────────────────────────────────────────

type QueueStatus = "queued" | "done" | "failed";

interface QueueEntry {
  readonly shotId: string;
  readonly code: string;
  readonly scene_id: string;
  readonly route: string;
  readonly shotStatus: string;
  readonly queueStatus: QueueStatus;
  readonly action: string;
  readonly dur: number;
  readonly creditsEst: number;
  readonly progress: number;
}

// ── Helpers ───────────────────────────────────────────────────────────────────

// Credits estimate per route (planning only — no actual API call).
const ROUTE_CREDITS: Record<string, number> = { veo: 18, image: 8, manual: 0 };

function queueStatus(shotStatus: string): QueueStatus {
  if (shotStatus === "queued") return "queued";
  if (shotStatus === "rejected") return "failed";
  return "done"; // generated + approved
}

function queueProgress(shotStatus: string): number {
  if (shotStatus === "generated" || shotStatus === "approved") return 100;
  return 0;
}

function buildQueueEntry(sh: Shot): QueueEntry {
  return {
    shotId: sh.id,
    code: sh.code,
    scene_id: sh.scene_id,
    route: sh.route,
    shotStatus: sh.status,
    queueStatus: queueStatus(sh.status),
    action: sh.action ?? "",
    dur: sh.dur,
    creditsEst: ROUTE_CREDITS[sh.route] ?? 0,
    progress: queueProgress(sh.status),
  };
}

// Queue shows all shots that have been enqueued or completed — not "planned" ones.
const QUEUE_STATUSES = new Set(["queued", "generated", "approved", "rejected"]);
const STATUS_OPTIONS = ["all", "queued", "done", "failed"] as const;
const ROUTE_OPTIONS  = ["all", "veo", "image", "manual"] as const;

// ── GenerationQueueStudio ─────────────────────────────────────────────────────

export function GenerationQueueStudio() {
  const { shots, scenes, routes, credits, setActive } = useStore();
  const [selId, setSelId]     = useState<string | null>(null);
  const [query, setQuery]     = useState("");
  const [fStatus, setFStatus] = useState<string>("all");
  const [fRoute, setFRoute]   = useState<string>("all");

  // Derive virtual queue from shots
  const allEntries = useMemo<QueueEntry[]>(
    () => shots.filter((s) => QUEUE_STATUSES.has(s.status)).map(buildQueueEntry),
    [shots],
  );

  const filtered = useMemo<QueueEntry[]>(() => {
    const q = query.toLowerCase();
    return allEntries.filter((e) => {
      if (fStatus !== "all" && e.queueStatus !== fStatus) return false;
      if (fRoute !== "all" && e.route !== fRoute) return false;
      if (q && !e.code.toLowerCase().includes(q) && !e.action.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [allEntries, fStatus, fRoute, query]);

  const waiting   = allEntries.filter((e) => e.queueStatus === "queued").length;
  const done      = allEntries.filter((e) => e.queueStatus === "done").length;
  const failed    = allEntries.filter((e) => e.queueStatus === "failed").length;
  const estCredits = allEntries
    .filter((e) => e.queueStatus === "queued")
    .reduce((a, e) => a + e.creditsEst, 0);

  const veoRoute = routes["veo_video"];
  const veoLimited = veoRoute?.status === "limited" || veoRoute?.status === "manual_fallback";

  const sel = filtered.find((e) => e.shotId === selId) ??
              allEntries.find((e) => e.shotId === selId) ??
              null;

  return (
    <div className="modwrap" data-testid="generation-queue-studio">
      {/* ── Module header ── */}
      <header className="modhead">
        <div>
          <h1>Generation Queue</h1>
          <div className="sub">
            {waiting} queued · {done} done · {failed} failed
          </div>
        </div>
        <div className="spacer" />
        {estCredits > 0 && (
          <span className="tag muted">~{estCredits} credits estimated</span>
        )}
        {/* Manual import: disabled — requires external file picker, not wired safely */}
        <button className="btn" disabled
          title="Manual import requires file picker — not yet available in this build"
          data-testid="generation-queue-safe-action">
          Manual import
        </button>
        {/* Run queue: always disabled — requires capability gate + Veo/Image availability */}
        <button className="btn pri" disabled
          title="Run queue requires capability gate — use the chat command /queue-veo"
          data-testid="generation-queue-safe-action">
          {waiting > 0 ? `Run queue (${waiting})` : "Run queue"}
        </button>
      </header>

      {/* ── KPI row ── */}
      <div className="cc-grid" style={{ padding: "10px 16px 0" }} data-testid="generation-queue-kpis">
        <MiniKpi lab="Queued"  val={waiting} />
        <MiniKpi lab="Done"    val={done}    good={done > 0} />
        <MiniKpi lab="Failed"  val={failed}  warn={failed > 0} />
        <MiniKpi lab="Credits" val={credits ? credits.confirmed : "—"}
          sub={credits?.budget ? `budget ${credits.budget}` : undefined} />
      </div>

      {/* ── Veo limited alert ── */}
      {veoLimited && (
        <div className="panel-2" style={{
          margin: "10px 16px 0", padding: "11px 14px",
          borderColor: "rgba(255,178,61,0.3)", background: "var(--warn-soft)",
        }}>
          <div className="row" style={{ gap: 9 }}>
            <div className="grow" style={{ fontSize: 12 }}>
              <b style={{ color: "var(--warn)" }}>Veo route limited on this account.</b>
              {" "}<span className="muted">Image-to-video preferred; failed Veo jobs fall back to manual import.</span>
            </div>
            <button className="btn sm" onClick={() => setActive("integration")}>
              Check routes
            </button>
          </div>
        </div>
      )}

      {/* ── Split: list + inspector ── */}
      <div className="split">
        {/* ── Left: filters + list ── */}
        <div className="grow col" style={{ minWidth: 0 }}>
          <div className="row" style={{ gap: 8, padding: "10px 16px", borderBottom: "1px solid var(--line)" }}>
            <input
              id="gqs-search"
              className="field"
              type="text"
              placeholder="Search shots…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              data-testid="generation-queue-search"
              style={{ width: 150 }}
              aria-label="Search queue by code or action"
            />
            <select
              id="gqs-status"
              className="field"
              value={fStatus}
              onChange={(e) => setFStatus(e.target.value)}
              data-testid="generation-queue-status-filter"
              style={{ width: 130 }}
              aria-label="Filter by queue status"
            >
              {STATUS_OPTIONS.map((s) => (
                <option key={s} value={s}>{s === "all" ? "All statuses" : s}</option>
              ))}
            </select>
            <select
              id="gqs-route"
              className="field"
              value={fRoute}
              onChange={(e) => setFRoute(e.target.value)}
              data-testid="generation-queue-route-filter"
              style={{ width: 120 }}
              aria-label="Filter by route"
            >
              {ROUTE_OPTIONS.map((r) => (
                <option key={r} value={r}>{r === "all" ? "All routes" : r}</option>
              ))}
            </select>
            <span className="dim" style={{ fontSize: 11.5, marginLeft: "auto" }}>
              {filtered.length} jobs
            </span>
          </div>

          {/* ── Queue body ── */}
          <div className="scroll grow" data-testid="generation-queue-table">
            {filtered.length === 0 ? (
              <div className="empty" data-testid="generation-queue-empty">
                {allEntries.length === 0
                  ? "Queue is empty. Use the chat command /queue-veo to add planned shots."
                  : "No jobs match the current filter."}
              </div>
            ) : (
              filtered.map((entry) => (
                <QueueRow
                  key={entry.shotId}
                  entry={entry}
                  selected={selId === entry.shotId}
                  onSelect={() => setSelId(entry.shotId)}
                  onReview={() => setActive("review")}
                />
              ))
            )}
          </div>
        </div>

        {/* ── Right: inspector ── */}
        {sel && (
          <QueueInspector
            key={sel.shotId}
            entry={sel}
            scenes={scenes}
            onReview={() => setActive("review")}
          />
        )}
      </div>
    </div>
  );
}

// ── QueueRow ──────────────────────────────────────────────────────────────────

interface QueueRowProps {
  readonly entry: QueueEntry;
  readonly selected: boolean;
  readonly onSelect: () => void;
  readonly onReview: () => void;
}

function QueueRow({ entry, selected, onSelect, onReview }: Readonly<QueueRowProps>) {
  return (
    <div
      className={`row${selected ? " sel" : ""}`}
      style={{ gap: 12, padding: "11px 16px", borderBottom: "1px solid var(--line)", cursor: "pointer", alignItems: "flex-start" }}
      onClick={onSelect}
      onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") onSelect(); }}
      tabIndex={0}
      role="row"
      aria-selected={selected}
      data-testid="generation-queue-row"
    >
      {/* Thumb */}
      <Thumb code={entry.code} dur={entry.dur}
        data-testid="generation-queue-thumb"
        style={{ flexShrink: 0 }} />

      {/* Main content */}
      <div className="grow" style={{ minWidth: 0 }}>
        <div className="row" style={{ gap: 7, flexWrap: "wrap" }}>
          <span className="mono b" style={{ fontSize: 12 }}>{entry.code}</span>
          <SceneTag id={entry.scene_id}  data-testid="generation-queue-scene-tag" />
          <RouteTag  route={entry.route} data-testid="generation-queue-route-tag" />
          <StatusPill status={entry.shotStatus} data-testid="generation-queue-status-pill" />
        </div>
        <div className="dim truncate" style={{ fontSize: 11, marginTop: 2 }}>
          {entry.action || "—"}
        </div>
        {/* Progress bar for queued/done entries */}
        <div style={{ marginTop: 7 }}>
          <ProgressBar
            value={entry.progress}
            variant={entry.queueStatus === "failed" ? "warn" : entry.queueStatus === "done" ? "good" : "default"}
            data-testid="generation-queue-progress"
          />
        </div>
        {entry.queueStatus === "failed" && (
          <div style={{ fontSize: 11, color: "var(--warn)", marginTop: 4 }}>
            Shot rejected — manual import required.
          </div>
        )}
      </div>

      {/* Metadata + actions */}
      <div className="col" style={{ alignItems: "flex-end", flexShrink: 0, gap: 4 }}>
        <span className="mono dim" style={{ fontSize: 11 }}>{entry.creditsEst} cr</span>
        <span className="dim" style={{ fontSize: 10 }}>{entry.dur}s</span>
        <RowActions entry={entry} onReview={onReview} />
      </div>
    </div>
  );
}

// ── RowActions ────────────────────────────────────────────────────────────────

interface RowActionsProps {
  readonly entry: QueueEntry;
  readonly onReview: () => void;
}

function RowActions({ entry, onReview }: Readonly<RowActionsProps>) {
  if (entry.queueStatus === "done") {
    return (
      <button className="btn sm" onClick={(e) => { e.stopPropagation(); onReview(); }}
        data-testid="generation-queue-safe-action">
        Review
      </button>
    );
  }
  if (entry.queueStatus === "failed") {
    return (
      <div className="row" style={{ gap: 4 }}>
        <button className="btn sm" disabled
          title="Retry requires capability gate"
          data-testid="generation-queue-safe-action">
          Retry
        </button>
        <button className="btn sm" disabled
          title="Manual import not yet available in this build"
          data-testid="generation-queue-safe-action">
          Import
        </button>
      </div>
    );
  }
  // queued
  return (
    <button className="btn sm pri" disabled
      title="Run requires capability gate — use /queue-veo chat command"
      data-testid="generation-queue-safe-action">
      Run
    </button>
  );
}

// ── QueueInspector ────────────────────────────────────────────────────────────

interface QueueInspectorProps {
  readonly entry: QueueEntry;
  readonly scenes: readonly Scene[];
  readonly onReview: () => void;
}

function QueueInspector({ entry, scenes, onReview }: Readonly<QueueInspectorProps>) {
  const scene = scenes.find((sc) => sc.id === entry.scene_id);

  return (
    <div className="inspector" data-testid="generation-queue-inspector">
      <div className="ph">
        <span className="mono b" style={{ color: "var(--ac)" }}>{entry.code}</span>
        <span className="spacer" />
        <StatusPill status={entry.shotStatus} />
      </div>

      <div className="scroll grow">
        {/* Thumb */}
        <div style={{ margin: 14 }}>
          <Thumb code={`${entry.code} · ${entry.route}`} dur={entry.dur}
            data-testid="generation-queue-thumb"
            style={{ width: "100%", height: 200, borderRadius: 10 }} />
        </div>

        {/* Progress */}
        <div style={{ padding: "0 14px 10px" }}>
          <ProgressBar
            value={entry.progress}
            variant={entry.queueStatus === "failed" ? "warn" : entry.queueStatus === "done" ? "good" : "default"}
            data-testid="generation-queue-progress"
          />
          <div className="dim" style={{ fontSize: 10.5, marginTop: 4, textAlign: "right" }}>
            {entry.progress}%
          </div>
        </div>

        {/* Scene */}
        <div className="insp-field">
          <span className="lab">Scene</span>
          <div className="row" style={{ gap: 6 }}>
            {scene && <span className="tag muted">S{scene.n}</span>}
            <span style={{ fontSize: 12.5 }}>{scene?.title ?? "—"}</span>
          </div>
        </div>

        {/* Action */}
        <div className="insp-field">
          <span className="lab">Action</span>
          <span style={{ fontSize: 12.5, color: "var(--tx-1)" }}>{entry.action || "—"}</span>
        </div>

        {/* Route */}
        <div className="insp-field">
          <span className="lab">Route</span>
          <RouteTag route={entry.route} data-testid="generation-queue-route-tag" />
        </div>

        {/* Queue status */}
        <div className="insp-field">
          <span className="lab">Queue status</span>
          <StatusPill status={entry.shotStatus} data-testid="generation-queue-status-pill" />
        </div>

        {/* Credits */}
        <div className="insp-field">
          <span className="lab">Credits estimate</span>
          <span className="mono" style={{ fontSize: 12.5 }}>{entry.creditsEst} cr</span>
        </div>

        {/* Duration */}
        <div className="insp-field">
          <span className="lab">Duration</span>
          <span className="mono dim" style={{ fontSize: 12.5 }}>{entry.dur}s</span>
        </div>

        {entry.queueStatus === "failed" && (
          <div className="insp-field">
            <span className="lab" style={{ color: "var(--warn)" }}>Note</span>
            <span style={{ fontSize: 11.5, color: "var(--warn)" }}>
              Shot rejected — manual import required once clip is ready.
            </span>
          </div>
        )}
      </div>

      {/* Footer actions */}
      <div className="row" style={{ padding: 12, borderTop: "1px solid var(--line)", gap: 8 }}>
        {entry.queueStatus === "done" ? (
          <button className="btn good grow" onClick={onReview} data-testid="generation-queue-safe-action">
            Open in Review
          </button>
        ) : (
          <>
            <button className="btn grow" disabled
              title="Retry requires capability gate"
              data-testid="generation-queue-safe-action">
              {entry.queueStatus === "failed" ? "Retry" : "Run"}
            </button>
            <button className="btn pri grow" disabled
              title="Generation requires capability gate — use /queue-veo"
              data-testid="generation-queue-safe-action">
              Generate
            </button>
          </>
        )}
      </div>
    </div>
  );
}
