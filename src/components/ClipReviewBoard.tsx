// ClipReviewBoard.tsx — port of cinemaos/mod-generate.jsx (ModReview + ClipCard)
// to the typed Tauri store. The prototype uses s.clips; we derive clips from assets
// (type "video" with shot_id set). All mutations (rate, approve, reject) are
// UI-only local state — no safe persisted action exists for these operations.
// Security: no generation calls, no Veo/image API, no auto-commit, no gate bypass.

import { useState, useMemo } from "react";
import { useStore } from "@store/index";
import type { Shot, Asset } from "@lib/db/types";
import {
  StatusPill, RouteTag, Stars, Thumb, SceneTag, MiniKpi,
} from "./ui/Primitives";

// ── Constants ─────────────────────────────────────────────────────────────────

const REJECT_REASONS = [
  "Continuity break",
  "Warped face/hands",
  "Off-prompt",
  "Lighting mismatch",
] as const;

type RejectReason = typeof REJECT_REASONS[number];

const STATUS_OPTIONS = ["all", "generated", "approved", "rejected"] as const;
type StatusOption = typeof STATUS_OPTIONS[number];

// ── Helpers ───────────────────────────────────────────────────────────────────

// Card border color — avoids nested ternary (S3358).
function cardBorderColor(isAssigned: boolean, isRejected: boolean): string {
  if (isAssigned) return "var(--good)";
  if (isRejected)  return "rgba(255,92,107,0.3)";
  return "var(--line)";
}

// Inline chevron paths — no icon library dependency.
const CHEV_R = "M9 18l6-6-6-6";
const CHEV_D = "M6 9l6 6 6-6";

// ── ClipReviewBoard ───────────────────────────────────────────────────────────

export function ClipReviewBoard() {
  const { shots, assets, credits, setActive } = useStore();
  const [query, setQuery]       = useState("");
  const [fStatus, setFStatus]   = useState<StatusOption>("all");
  const [openShot, setOpenShot] = useState<string | null>(null);

  // Derive clips: video assets linked to a shot.
  const videoAssets = useMemo<Asset[]>(
    () => assets.filter((a) => a.type === "video" && a.shot_id != null),
    [assets],
  );

  // Shots that have at least one video asset linked.
  const shotsWithClips = useMemo<Shot[]>(
    () => shots.filter((sh) => videoAssets.some((a) => a.shot_id === sh.id)),
    [shots, videoAssets],
  );

  // KPI counts.
  const awaitingCount = useMemo(
    () => videoAssets.filter((a) => a.status === "generated").length,
    [videoAssets],
  );
  const approvedCount = useMemo(
    () => shots.filter((sh) => sh.clip_id != null).length,
    [shots],
  );

  // Filtered shot groups.
  const filtered = useMemo<Shot[]>(() => {
    const q = query.toLowerCase();
    return shotsWithClips.filter((sh) => {
      if (fStatus !== "all" && sh.status !== fStatus) return false;
      if (q && !sh.code.toLowerCase().includes(q) && !(sh.action ?? "").toLowerCase().includes(q)) return false;
      return true;
    });
  }, [shotsWithClips, fStatus, query]);

  function handleToggle(shotId: string) {
    setOpenShot((prev) => (prev === shotId ? null : shotId));
  }

  return (
    <div className="modwrap" data-testid="clip-review-board">
      {/* ── Module header ── */}
      <header className="modhead">
        <div>
          <h1>Clip Review Board</h1>
          <div className="sub">
            {awaitingCount} awaiting review · {approvedCount} approved
          </div>
        </div>
        <div className="spacer" />
        {/* Open timeline: safe navigation only — no generation triggered */}
        <button
          className="btn"
          onClick={() => setActive("timeline")}
          data-testid="clip-review-safe-action"
        >
          Open timeline
        </button>
      </header>

      {/* ── KPI row ── */}
      <div
        className="cc-grid"
        style={{ padding: "10px 16px 0" }}
        data-testid="clip-review-kpis"
      >
        <MiniKpi lab="With clips"  val={shotsWithClips.length} />
        <MiniKpi lab="Awaiting"    val={awaitingCount}  warn={awaitingCount > 0} />
        <MiniKpi lab="Approved"    val={approvedCount}  good={approvedCount > 0} />
        <MiniKpi lab="Credits"     val={credits ? credits.confirmed : "—"} />
      </div>

      {/* ── Toolbar: search + status filter ── */}
      <div
        className="row"
        style={{ gap: 8, padding: "10px 16px", borderBottom: "1px solid var(--line)" }}
      >
        <input
          id="crb-search"
          className="field"
          type="text"
          placeholder="Search shots…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          data-testid="clip-review-search"
          style={{ width: 155 }}
          aria-label="Search shots by code or action"
        />
        <select
          id="crb-status"
          className="field"
          value={fStatus}
          onChange={(e) => setFStatus(e.target.value as StatusOption)}
          data-testid="clip-review-status-filter"
          style={{ width: 140 }}
          aria-label="Filter by shot status"
        >
          {STATUS_OPTIONS.map((s) => (
            <option key={s} value={s}>{s === "all" ? "All statuses" : s}</option>
          ))}
        </select>
        <span className="dim" style={{ fontSize: 11.5, marginLeft: "auto" }}>
          {filtered.length} shot{filtered.length !== 1 ? "s" : ""}
        </span>
      </div>

      {/* ── Shot group list ── */}
      <div className="scroll modpad col" style={{ gap: 13 }}>
        {filtered.length === 0 ? (
          <div className="empty" data-testid="clip-review-empty">
            {shotsWithClips.length === 0
              ? "No clips generated yet. Add planned shots to the queue to produce clips for review."
              : "No shots match the current filter."}
          </div>
        ) : (
          filtered.map((sh) => {
            const clips = videoAssets.filter((a) => a.shot_id === sh.id);
            return (
              <ShotGroup
                key={sh.id}
                shot={sh}
                clips={clips}
                open={openShot === sh.id}
                onToggle={() => handleToggle(sh.id)}
                onTimeline={() => setActive("timeline")}
              />
            );
          })
        )}
      </div>
    </div>
  );
}

// ── ShotGroup ─────────────────────────────────────────────────────────────────

interface ShotGroupProps {
  readonly shot: Shot;
  readonly clips: Asset[];
  readonly open: boolean;
  readonly onToggle: () => void;
  readonly onTimeline: () => void;
}

function ShotGroup({ shot, clips, open, onToggle, onTimeline }: Readonly<ShotGroupProps>) {
  const chevPath = open ? CHEV_D : CHEV_R;
  return (
    <div
      className="panel"
      data-testid="clip-review-shot-group"
      style={{ overflow: "hidden" }}
    >
      <button
        className="ph row"
        style={{ width: "100%", cursor: "pointer" }}
        onClick={onToggle}
        aria-expanded={open}
        data-testid="clip-review-shot-toggle"
      >
        <svg
          width={14} height={14} viewBox="0 0 24 24" fill="none"
          stroke="currentColor" strokeWidth="1.75" strokeLinecap="round"
          strokeLinejoin="round" style={{ color: "var(--tx-2)", flexShrink: 0 }}
          aria-hidden="true"
        >
          <path d={chevPath} />
        </svg>
        <span className="mono b" style={{ color: "var(--ac)", fontSize: 12.5, marginLeft: 6 }}>
          {shot.code}
        </span>
        <span className="truncate" style={{ fontSize: 12, color: "var(--tx-1)", maxWidth: 340, marginLeft: 8 }}>
          {shot.action ?? ""}
        </span>
        <span className="spacer" />
        <span className="dim" style={{ fontSize: 11, marginRight: 8 }}>
          {clips.length} variant{clips.length !== 1 ? "s" : ""}
        </span>
        <RouteTag route={shot.route} data-testid="clip-review-route-tag" />
        <SceneTag id={shot.scene_id} data-testid="clip-review-scene-tag" />
        <StatusPill status={shot.status} />
      </button>

      {open && (
        <div className="row wrap" style={{ gap: 12, padding: 14 }}>
          {clips.map((clip) => (
            <ClipCard
              key={clip.id}
              clip={clip}
              isAssigned={shot.clip_id === clip.id}
              onTimeline={onTimeline}
            />
          ))}
        </div>
      )}
    </div>
  );
}

// ── ClipCard ──────────────────────────────────────────────────────────────────

interface ClipCardProps {
  readonly clip: Asset;
  readonly isAssigned: boolean;
  readonly onTimeline: () => void;
}

function ClipCard({ clip, isAssigned, onTimeline }: Readonly<ClipCardProps>) {
  const [localRating,      setLocalRating]      = useState<number>(clip.rating);
  const [showReject,       setShowReject]        = useState(false);
  const [localRejectReason, setLocalRejectReason] = useState<string | null>(null);

  const isRejected  = clip.status === "rejected" || localRejectReason !== null;
  const borderColor = cardBorderColor(isAssigned, isRejected);

  function handleRejectReason(reason: RejectReason) {
    setLocalRejectReason(reason);
    setShowReject(false);
  }

  return (
    <div
      className="panel-2"
      style={{ width: 232, padding: 0, overflow: "hidden", borderColor }}
      data-testid="clip-review-clip-card"
    >
      {/* Thumbnail */}
      <div
        style={{ height: 130, position: "relative", borderBottom: "1px solid var(--line)", overflow: "hidden" }}
        data-testid="clip-review-thumb"
      >
        <Thumb code={clip.filename} dur={clip.duration ?? 0}
          style={{ width: "100%", height: "100%", borderRadius: 0, border: "none" }} />
        {isAssigned && (
          <span className="tag good" style={{ position: "absolute", top: 6, right: 6, fontSize: 9 }}>
            On timeline
          </span>
        )}
      </div>

      {/* Card body */}
      <div style={{ padding: 11 }}>
        {/* Status pill + version/resolution */}
        <div className="row" style={{ marginBottom: 7 }}>
          <StatusPill
            status={isRejected ? "rejected" : clip.status}
            data-testid="clip-review-status-pill"
          />
          <span className="spacer" />
          <span className="dim mono" style={{ fontSize: 10 }}>
            v{clip.version} · {clip.resolution ?? "—"}
          </span>
        </div>

        {/* Source / seed info */}
        <div className="dim" style={{ fontSize: 10.5, marginBottom: 8 }}>
          {clip.source ?? "—"}
          {clip.seed != null && ` · seed ${clip.seed}`}
        </div>

        {/* Rating */}
        <div className="row" style={{ marginBottom: 9 }}>
          <span className="muted" style={{ fontSize: 11, marginRight: 6 }}>Rate</span>
          <Stars value={localRating} onChange={setLocalRating} size={15}
            data-testid="clip-review-stars" />
        </div>

        {/* Local reject reason badge */}
        {localRejectReason && (
          <div className="dim" style={{ fontSize: 10.5, marginBottom: 7, color: "var(--warn)" }}>
            Rejected: {localRejectReason}
          </div>
        )}

        {/* Reject panel OR action row */}
        {showReject ? (
          <div className="col" style={{ gap: 6 }} data-testid="clip-review-reject-reason">
            {REJECT_REASONS.map((reason) => (
              <button
                key={reason}
                className="btn sm"
                style={{ justifyContent: "flex-start" }}
                onClick={() => handleRejectReason(reason)}
              >
                {reason}
              </button>
            ))}
            <button className="btn ghost sm" onClick={() => setShowReject(false)}>
              Cancel
            </button>
          </div>
        ) : (
          <div className="row" style={{ gap: 6 }}>
            <button
              className="btn sm grow"
              onClick={() => setShowReject(true)}
              disabled={isRejected}
              data-testid="clip-review-reject-toggle"
            >
              Reject
            </button>
            {isAssigned ? (
              <button className="btn sm good grow" disabled data-testid="clip-review-safe-action">
                Assigned
              </button>
            ) : (
              <button
                className="btn sm pri grow"
                onClick={onTimeline}
                data-testid="clip-review-safe-action"
              >
                Approve
              </button>
            )}
          </div>
        )}

        {/* Regenerate variant — always disabled (capability gate required) */}
        <button
          className="btn ghost sm"
          style={{ width: "100%", marginTop: 6 }}
          disabled
          title="Regenerate requires capability gate — use /queue-veo to re-queue this shot"
        >
          Regenerate variant
        </button>
      </div>
    </div>
  );
}
