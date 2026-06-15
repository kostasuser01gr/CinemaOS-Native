// AssetManagerStudio.tsx — port of cinemaos/mod-generate.jsx (ModAssets section)
// to the typed Tauri store. The prototype builds from s.clips + s.timeline.music/sfx
// + s.renders; we use the typed `assets` array (which covers all types) plus `renders`.
// All mutations (import, delete, relink, bulk-approve) are UI-only or disabled —
// no safe persisted action exists for these operations.
// Security: no generation calls, no deletion, no external editor, no gate bypass.

import { useState, useMemo } from "react";
import { useStore } from "@store/index";
import type { Asset, Shot, RenderJob } from "@lib/db/types";
import {
  StatusPill, RouteTag, Stars, Thumb, SceneTag, MiniKpi,
} from "./ui/Primitives";

// ── Types ─────────────────────────────────────────────────────────────────────

interface AssetRow {
  readonly id: string;
  readonly filename: string;
  readonly kind: string;
  readonly source: string;
  readonly dur: number | null;
  readonly res: string | null;
  readonly linkedCode: string | null;
  readonly linkedSceneId: string | null;
  readonly linkedRoute: string | null;
  readonly status: string;
  readonly rating: number;
  readonly isVideo: boolean;
}

// ── Constants ─────────────────────────────────────────────────────────────────

const TYPE_OPTIONS = [
  ["all",    "All"    ],
  ["video",  "Clips"  ],
  ["music",  "Music"  ],
  ["sfx",    "SFX"    ],
  ["export", "Exports"],
] as const;

type TypeFilter = "all" | "video" | "music" | "sfx" | "export";

// ── Helpers ───────────────────────────────────────────────────────────────────

// Kind tag colour — avoids nested ternary (S3358).
function kindTagColor(kind: string): string {
  if (kind === "video")  return "violet";
  if (kind === "export") return "ac";
  if (kind === "image")  return "ac";
  if (kind === "music")  return "good";
  if (kind === "sfx")    return "warn";
  return "muted";
}

function buildRows(assets: Asset[], shots: Shot[], renders: RenderJob[]): AssetRow[] {
  const shotById = new Map(shots.map((s) => [s.id, s]));

  const assetRows: AssetRow[] = assets.map((a) => {
    const sh = a.shot_id ? shotById.get(a.shot_id) : undefined;
    return {
      id: a.id,
      filename: a.filename,
      kind: a.type,
      source: a.source ?? "—",
      dur: a.duration ?? null,
      res: a.resolution ?? null,
      linkedCode: sh?.code ?? null,
      linkedSceneId: sh?.scene_id ?? null,
      linkedRoute: sh?.route ?? null,
      status: a.status,
      rating: a.rating,
      isVideo: a.type === "video",
    };
  });

  const renderRows: AssetRow[] = renders.map((r) => {
    const parts = r.out_path ? r.out_path.split("/") : [];
    const fname = parts.length > 0 ? parts[parts.length - 1] : `render_${r.id}.mp4`;
    return {
      id: r.id,
      filename: fname,
      kind: "export",
      source: r.preset,
      dur: null,
      res: null,
      linkedCode: null,
      linkedSceneId: null,
      linkedRoute: null,
      status: r.status,
      rating: 0,
      isVideo: false,
    };
  });

  return [...assetRows, ...renderRows];
}

function filterRows(rows: AssetRow[], typeFilter: string, query: string): AssetRow[] {
  const q = query.toLowerCase();
  return rows.filter((row) => {
    if (typeFilter !== "all" && row.kind !== typeFilter) return false;
    if (
      q &&
      !row.filename.toLowerCase().includes(q) &&
      !row.source.toLowerCase().includes(q) &&
      !(row.linkedCode ?? "").toLowerCase().includes(q)
    ) {
      return false;
    }
    return true;
  });
}

// ── AssetManagerStudio ────────────────────────────────────────────────────────

export function AssetManagerStudio() {
  const { assets, shots, renders, setActive } = useStore();
  const [query,      setQuery]      = useState("");
  const [typeFilter, setTypeFilter] = useState<TypeFilter>("all");

  const allRows  = useMemo(() => buildRows(assets, shots, renders), [assets, shots, renders]);
  const filtered = useMemo(() => filterRows(allRows, typeFilter, query), [allRows, typeFilter, query]);

  const clipCount     = allRows.filter((r) => r.kind === "video").length;
  const exportCount   = allRows.filter((r) => r.kind === "export").length;
  const approvedCount = allRows.filter((r) => r.status === "approved").length;

  return (
    <div className="modwrap" data-testid="asset-manager-studio">
      {/* ── Module header ── */}
      <header className="modhead">
        <div>
          <h1>Asset Manager</h1>
          <div className="sub">
            {allRows.length} assets · {clipCount} clips · {exportCount} exports
          </div>
        </div>
        <div className="spacer" />
        {/* Import: disabled — requires file picker not yet wired to a safe Tauri action */}
        <button
          className="btn"
          disabled
          title="Import requires a file picker — not yet available in this build"
          data-testid="asset-manager-safe-action"
        >
          Import asset
        </button>
      </header>

      {/* ── KPI row ── */}
      <div className="cc-grid" style={{ padding: "10px 16px 0" }} data-testid="asset-manager-kpis">
        <MiniKpi lab="Total"    val={allRows.length} />
        <MiniKpi lab="Clips"    val={clipCount}     good={clipCount > 0} />
        <MiniKpi lab="Exports"  val={exportCount} />
        <MiniKpi lab="Approved" val={approvedCount} good={approvedCount > 0} />
      </div>

      {/* ── Toolbar: search + type filter ── */}
      <div
        className="row"
        style={{ gap: 8, padding: "10px 16px", borderBottom: "1px solid var(--line)", flexWrap: "wrap" }}
      >
        <input
          id="ams-search"
          className="field"
          type="text"
          placeholder="Search assets…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          data-testid="asset-manager-search"
          style={{ width: 150 }}
          aria-label="Search assets by filename or source"
        />
        <div className="row" style={{ gap: 4 }} data-testid="asset-manager-type-filter">
          {TYPE_OPTIONS.map(([k, l]) => (
            <button
              key={k}
              className={`btn sm ${typeFilter === k ? "pri" : "ghost"}`}
              onClick={() => setTypeFilter(k)}
              aria-pressed={typeFilter === k}
            >
              {l}
            </button>
          ))}
        </div>
        <span className="dim" style={{ fontSize: 11.5, marginLeft: "auto" }}>
          {filtered.length} file{filtered.length === 1 ? "" : "s"}
        </span>
      </div>

      {/* ── Asset table ── */}
      <div className="scroll grow" data-testid="asset-manager-table">
        {filtered.length === 0 ? (
          <div className="empty" data-testid="asset-manager-empty">
            {allRows.length === 0
              ? "No assets found. Generate clips or import media to populate this library."
              : "No assets match the current filter."}
          </div>
        ) : (
          <table className="tbl" style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead>
              <tr>
                <th>Filename</th>
                <th style={{ width: 76 }}>Type</th>
                <th>Source</th>
                <th style={{ width: 56 }}>Dur</th>
                <th style={{ width: 86 }}>Res</th>
                <th style={{ width: 120 }}>Linked</th>
                <th style={{ width: 96 }}>Status</th>
                <th style={{ width: 80 }}>Rating</th>
                <th style={{ width: 60 }} />
              </tr>
            </thead>
            <tbody>
              {filtered.map((row) => (
                <AssetTableRow
                  key={row.id}
                  row={row}
                  onReview={() => setActive("review")}
                />
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

// ── AssetTableRow ─────────────────────────────────────────────────────────────

interface AssetTableRowProps {
  readonly row: AssetRow;
  readonly onReview: () => void;
}

function AssetTableRow({ row, onReview }: Readonly<AssetTableRowProps>) {
  return (
    <tr data-testid="asset-manager-row">
      {/* Filename */}
      <td>
        <div className="row" style={{ gap: 7, alignItems: "center" }}>
          {row.isVideo && (
            <Thumb code={row.filename} dur={row.dur ?? 0}
              style={{ width: 34, height: 24, minWidth: 34, borderRadius: 3 }} />
          )}
          <span
            className="mono"
            style={{ fontSize: 11.5 }}
            data-testid="asset-manager-filename"
          >
            {row.filename}
          </span>
        </div>
      </td>

      {/* Type chip */}
      <td>
        <span
          className={`tag ${kindTagColor(row.kind)}`}
          style={{ fontSize: 9.5 }}
          data-testid="asset-manager-kind-tag"
        >
          {row.kind}
        </span>
      </td>

      {/* Source */}
      <td className="dim truncate" style={{ maxWidth: 200, fontSize: 11 }}>
        {row.source}
      </td>

      {/* Duration */}
      <td className="mono dim" style={{ fontSize: 11 }}>
        {row.dur == null ? "—" : `${row.dur}s`}
      </td>

      {/* Resolution */}
      <td className="mono dim" style={{ fontSize: 11 }}>
        {row.res ?? "—"}
      </td>

      {/* Linked shot */}
      <td data-testid="asset-manager-linked-shot">
        {row.linkedCode ? (
          <div className="row" style={{ gap: 4, flexWrap: "nowrap" }}>
            <SceneTag id={row.linkedSceneId ?? ""} data-testid="asset-manager-scene-tag" />
            <span className="mono dim" style={{ fontSize: 10.5 }}>{row.linkedCode}</span>
            <RouteTag route={row.linkedRoute ?? "manual"} data-testid="asset-manager-route-tag" />
          </div>
        ) : (
          <span className="mono dim">—</span>
        )}
      </td>

      {/* Status */}
      <td>
        <StatusPill status={row.status} data-testid="asset-manager-status-pill" />
      </td>

      {/* Rating */}
      <td>
        {row.isVideo ? (
          <Stars value={row.rating} size={12} data-testid="asset-manager-stars" />
        ) : (
          <span className="dim">—</span>
        )}
      </td>

      {/* Row action */}
      <td>
        {row.isVideo && (
          <button
            className="btn ghost sm"
            onClick={onReview}
            data-testid="asset-manager-safe-action"
          >
            Review
          </button>
        )}
      </td>
    </tr>
  );
}
